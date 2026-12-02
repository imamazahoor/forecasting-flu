import test from 'node:test'
import assert from 'node:assert/strict'
import { headline, inWeeks, niceAxis, pct1, spreadLabels, trendStatus } from '../src/summary.ts'

test('pct1 and week phrasing', () => {
  assert.equal(pct1(3.2233), '3.2%')
  assert.equal(pct1(7.4284), '7.4%')
  assert.equal(pct1(0), '0.0%')
  assert.equal(inWeeks(1), 'next week')
  assert.equal(inWeeks(2), 'in 2 weeks')
})

test('trend uses the exported label first, then the ±0.25 pp rule', () => {
  assert.equal(trendStatus('Increasing', 1, 5), 'Rising')
  assert.equal(trendStatus('Decreasing', 5, 1), 'Falling')
  assert.equal(trendStatus('Relatively stable', 9, 1), 'Stable')
  assert.equal(trendStatus(undefined, 2.5, 2.17), 'Rising')
  assert.equal(trendStatus(undefined, 2.3, 2.17), 'Stable')
  assert.equal(trendStatus(undefined, 1.8, 2.17), 'Falling')
  assert.equal(trendStatus(undefined, null, 2.17), null)
})

test('headline matches the latest Pennsylvania forecast', () => {
  assert.equal(headline('Rising', 2, 3.2233, 7.4284),
    'Flu ER visits are rising. In 2 weeks, about 3.2% of ER visits are likely to be for flu. It could be as high as 7.4%.')
  assert.equal(headline('Stable', 1, 0.5, 0.9),
    'Flu ER visits are steady. Next week, about 0.5% of ER visits are likely to be for flu. It could be as high as 0.9%.')
  assert.equal(headline(null, 2, 1, 2), 'In 2 weeks, about 1.0% of ER visits are likely to be for flu. It could be as high as 2.0%.')
})

test('spreadLabels keeps order, minimum gap and bounds', () => {
  assert.deepEqual(spreadLabels([50, 52, 200], 16, 0, 300), [50, 66, 200])
  assert.deepEqual(spreadLabels([295, 298], 16, 0, 300), [284, 300])
  assert.deepEqual(spreadLabels([100, 10], 16, 0, 300), [100, 10])
})

test('niceAxis rounds up to readable steps', () => {
  assert.deepEqual(niceAxis(7.43), { step: 2, top: 8 })
  assert.deepEqual(niceAxis(13.47), { step: 5, top: 15 })
  assert.deepEqual(niceAxis(0.1), { step: 0.2, top: 0.6 })
})

import { agreementLabel, disagreementRatio, testPeriodEnd, times, whyAgreementMatters } from '../src/summary.ts'
import { readFileSync } from 'node:fs'
import type { EDDataset } from '../src/data.ts'
const dataset: EDDataset = JSON.parse(readFileSync(new URL('../public/data/pennsylvania-ed.json', import.meta.url), 'utf8'))

test('agreement labels', () => {
  assert.equal(agreementLabel('Low disagreement').text, 'Models agree')
  assert.equal(agreementLabel('Typical disagreement').text, 'Some disagreement')
  assert.deepEqual(agreementLabel('High disagreement'), { text: 'Models disagree: plan for the high case', tone: 'warn' })
  assert.equal(agreementLabel('Calibration period').tone, 'unknown')
  assert.equal(agreementLabel(undefined).tone, 'unknown')
})

test('disagreement ratio for 2-week forecasts is about 22x', () => {
  const ratio = disagreementRatio(dataset.reliability, 2)!
  assert.equal(times(ratio), '22x')
  assert.equal(times(4.04), '4x')
  assert.equal(times(4.56), '4.6x')
  assert.equal(disagreementRatio([], 2), null)
  assert.equal(whyAgreementMatters('warn', ratio),
    'The 3 models disagree more than usual this week. In past seasons, forecasts were off by about 22 times as much when this happened. Use the high case for planning.')
  assert.doesNotMatch(whyAgreementMatters('warn', null), /22x/)
})

test('test period ends with the 2025-26 season', () => {
  assert.equal(testPeriodEnd(dataset.forecasts), '2026-10-03')
})

import { calculateEDScenarios, planningInsight } from '../src/scenario.ts'
import { caseName, erRecommendation, firstCrossings, thresholdLine } from '../src/summary.ts'

const er = (threshold: number, weeklyED = 1500, origin = '2026-11-21') => [1, 2, 3, 4].map(h => {
  const f = dataset.forecasts.find(r => r.modelId === 'Ensemble (average of top 3)' && r.referenceDate === origin && r.horizon === h)!
  return calculateEDScenarios(f, { weeklyED, currentFluVisits: 0, admissionRate: 15, reviewThreshold: threshold })
})

test('first crossings and threshold line for the example hospital', () => {
  const byWeek = er(100)
  assert.deepEqual(firstCrossings(byWeek), [
    { name: 'Low', week: null }, { name: 'Median', week: null }, { name: 'High', week: 4 }, { name: 'Stress', week: 2 }])
  assert.equal(thresholdLine(byWeek, 100),
    'The stress case reaches 100 flu visits in week 2, and the high case in week 4. The low and middle cases stay below.')
  assert.equal(thresholdLine(er(1000), 1000), 'No case reaches 1,000 flu visits in the next 4 weeks.')
  assert.equal(caseName('Median'), 'Middle')
  assert.equal(thresholdLine(er(100, 1500, '2025-01-25'), 100),
    'The high and stress cases reach 100 flu visits in week 1. The low and middle cases stay below.')
})

test('recommendation reuses the rule-based planning levels', () => {
  assert.deepEqual(erRecommendation(er(100)), { level: 'High', week: 4,
    text: 'The high case crosses your threshold in week 4. Consider an earlier capacity review.' })
  assert.equal(erRecommendation(er(40)).text, 'The middle case crosses your threshold in week 1. Prioritize an operational review.')
  assert.equal(erRecommendation(er(1000)).text, 'No case crosses your threshold in the next 4 weeks. Continue routine monitoring.')
  // existing sentence logic unchanged
  assert.match(planningInsight(er(100)[1]), /^The stress scenario reaches your planning threshold\. Review contingency planning options\.$/)
})

import { cdcComparison, trackRecordFacts } from '../src/summary.ts'

test('track record in plain words', () => {
  const cdc = cdcComparison(dataset.benchmarkCommon)!
  assert.equal(cdc.text, 'Over the same 102 forecasts in the 2025–26 season, FluCue was about as accurate as the CDC’s combined forecast.')
  assert.ok(cdc.ratio > 0.9 && cdc.ratio < 1)
  const better = cdcComparison([{ scope: 'PA', season: '2025-26', model: 'Project: Ensemble (average of top 3)', WIS: 0.5, n: 10 }, { scope: 'PA', season: '2025-26', model: 'FluSight-ensemble', WIS: 1, n: 10 }])!
  assert.match(better.text, /more accurate than/)
  assert.equal(cdcComparison([]), null)
  assert.deepEqual(trackRecordFacts(dataset.overallScores, dataset.surgeScores), [
    'Its errors were 38% smaller than a simple guess that next week will match this week.',
    'The likely range included what actually happened in 98 of every 100 forecasts.',
    'It was less reliable when flu rose fast. Then the range included the actual value in 26 of 28 forecasts.',
  ])
})

import { decision } from '../src/summary.ts'
test('direct answer to the review question follows the planning levels', () => {
  const end = (w: number) => ['Nov 28', 'Dec 5', 'Dec 12', 'Dec 19'][w - 1]
  assert.deepEqual(decision(er(100), 100, end), { answer: 'Consider moving it up', tone: 'maybe',
    reason: 'The high case reaches your threshold of 100 flu visits in week 4 (week ending Dec 19). The middle case stays below it.' })
  assert.equal(decision(er(40), 40, end).answer, 'Yes, move it up')
  assert.equal(decision(er(120), 120, end).tone, 'contingency')
  assert.deepEqual(decision(er(1000), 1000, end), { answer: 'No, keep the usual schedule', tone: 'no',
    reason: 'No case reaches your threshold of 1,000 flu visits in the next 4 weeks.' })
})
