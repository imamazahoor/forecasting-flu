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
    'Flu ER visits are rising. Expect about 3.2% of visits in 2 weeks, possibly up to 7.4%.')
  assert.equal(headline('Stable', 1, 0.5, 0.9),
    'Flu ER visits are holding steady. Expect about 0.5% of visits next week, possibly up to 0.9%.')
  assert.equal(headline(null, 2, 1, 2), 'Expect about 1.0% of visits in 2 weeks, possibly up to 2.0%.')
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
