// Plain-language summaries for the planner view. Pure functions, no React.

export type Trend = 'Rising' | 'Stable' | 'Falling'

/** Same illustrative stable band the notebook uses (Part 6), in percentage points. */
export const STABLE_BAND_PP = 0.25

/** Share of ER visits, one decimal: 3.2233 → "3.2%". */
export const pct1 = (value: number) => `${value.toFixed(1)}%`

/** "next week" for 1, "in 3 weeks" otherwise. */
export const inWeeks = (weeks: number) => weeks === 1 ? 'next week' : `in ${weeks} weeks`

/**
 * Rising / Stable / Falling. Prefers the exported rule-based trend label;
 * falls back to the same ±0.25 pp rule if the label is missing.
 */
export function trendStatus(exported: string | undefined, median: number | null | undefined,
  observed: number | null | undefined): Trend | null {
  if (exported === 'Increasing') return 'Rising'
  if (exported === 'Decreasing') return 'Falling'
  if (exported === 'Relatively stable') return 'Stable'
  if (median == null || observed == null) return null
  const change = median - observed
  return change > STABLE_BAND_PP ? 'Rising' : change < -STABLE_BAND_PP ? 'Falling' : 'Stable'
}

const trendLead: Record<Trend, string> = {
  Rising: 'Flu ER visits are rising.',
  Stable: 'Flu ER visits are steady.',
  Falling: 'Flu ER visits are falling.',
}

/** "Flu ER visits are rising. In 2 weeks, about 3.2% of ER visits are likely to be for flu. It could be as high as 7.4%." */
export function headline(trend: Trend | null, weeks: number, median: number, high: number) {
  const lead = trend ? `${trendLead[trend]} ` : ''
  const when = weeks === 1 ? 'Next week' : `In ${weeks} weeks`
  return `${lead}${when}, about ${pct1(median)} of ER visits are likely to be for flu. It could be as high as ${pct1(high)}.`
}

/**
 * Push chart labels apart so none are closer than `gap` pixels, keeping them
 * inside [min, max]. Input order is preserved in the output.
 */
export function spreadLabels(ys: number[], gap: number, min: number, max: number) {
  const order = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y)
  for (let k = 0; k < order.length; k++) {
    order[k].y = Math.max(order[k].y, min, k ? order[k - 1].y + gap : -Infinity)
  }
  for (let k = order.length - 1; k >= 0; k--) {
    order[k].y = Math.min(order[k].y, max, k < order.length - 1 ? order[k + 1].y - gap : Infinity)
  }
  const out = new Array<number>(ys.length)
  for (const { y, i } of order) out[i] = y
  return out
}

/** Round a chart maximum up to a readable axis top and step. */
export function niceAxis(max: number, ticks = 4) {
  const raw = Math.max(max, 0.5) / ticks
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map(m => m * magnitude).find(s => s >= raw)!
  return { step, top: Number((step * Math.ceil(Math.max(max, 0.5) / step)).toFixed(10)) }
}

export type Agreement = { text: string; tone: 'agree' | 'some' | 'warn' | 'unknown' }

/** Map the exported, validation-calibrated agreement class to a plain label. */
export function agreementLabel(exported: string | undefined): Agreement {
  if (exported === 'Low disagreement') return { text: 'Models agree', tone: 'agree' }
  if (exported === 'Typical disagreement') return { text: 'Some disagreement', tone: 'some' }
  if (exported === 'High disagreement') return { text: 'Models disagree: plan for the high case', tone: 'warn' }
  return { text: 'Not enough history to judge agreement', tone: 'unknown' }
}

type ReliabilityRow = Record<string, string | number | boolean | null>

/** Average miss when models disagreed ÷ average miss when they agreed, for one horizon. */
export function disagreementRatio(rows: ReliabilityRow[] | null | undefined, horizon: number) {
  const mae = (agreement: string) => rows?.find(r => r.horizon === horizon && r.agreement === agreement)?.mae
  const high = mae('High disagreement'), low = mae('Low disagreement')
  return typeof high === 'number' && typeof low === 'number' && low > 0 ? high / low : null
}

/** "22x". Ratios under 10 keep one decimal. */
export const times = (ratio: number) => `${ratio < 10 ? Number(ratio.toFixed(1)) : Math.round(ratio)}x`

/**
 * Last forecast target week in the held-out test seasons. Track-record numbers
 * use outcomes up to here, so they are hidden when replaying an earlier week.
 */
export function testPeriodEnd(forecasts: { targetSeason: string; targetEndDate: string }[], lastTestSeason = '2025-26') {
  return forecasts.reduce((end, row) => row.targetSeason === lastTestSeason && row.targetEndDate > end ? row.targetEndDate : end, '')
}

export function whyAgreementMatters(tone: Agreement['tone'], ratio: number | null) {
  const measured = ratio == null ? '' : ` In past seasons, forecasts were off by about ${times(ratio).replace('x', ' times')} as much when this happened.`
  if (tone === 'warn') return `The 3 models disagree more than usual this week.${measured} Use the high case for planning.`
  if (tone === 'some') return 'The models disagree a little. The middle case is a fair guide, but check the high case too.'
  if (tone === 'agree') return 'The models agree this week. Past forecasts were most accurate when this happened.'
  return 'There is not enough past data at this date to judge how far the models agree.'
}

import { planningActions, planningLevel, type EDScenario } from './scenario.ts'

/** Display name for a scenario row: the median is called "Middle" on screen. */
export const caseName = (name: string) => name === 'Median' ? 'Middle' : name

/** First week (1-based) in which each case reaches the threshold, or null. */
export function firstCrossings(byWeek: EDScenario[][]) {
  const names = byWeek[0]?.map(r => r.name) ?? []
  return names.map(name => {
    const index = byWeek.findIndex(rows => rows.find(r => r.name === name)?.reached)
    return { name, week: index < 0 ? null : index + 1 }
  })
}

const join = (items: string[]) => items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`

/** One line: does any case cross the threshold in the next weeks? */
export function thresholdLine(byWeek: EDScenario[][], threshold: number) {
  const crossings = firstCrossings(byWeek)
  const over = crossings.filter(c => c.week != null).sort((a, b) => a.week! - b.week!)
  const below = crossings.filter(c => c.week == null).map(c => caseName(c.name).toLowerCase())
  const visits = `${threshold.toLocaleString('en-US')} flu visits`
  if (!over.length) return `No case reaches ${visits} in the next ${byWeek.length} weeks.`
  const weeks = [...new Set(over.map(c => c.week!))]
  const groups = weeks.map(week => {
    const names = over.filter(c => c.week === week).map(c => caseName(c.name).toLowerCase())
    return { names: join(names), plural: names.length > 1, week }
  })
  const [first, ...more] = groups
  const lead = `The ${first.names} ${first.plural ? 'cases reach' : 'case reaches'} ${visits} in week ${first.week}`
  const tail = more.map(g => `the ${g.names} ${g.plural ? 'cases' : 'case'} in week ${g.week}`)
  const sentence = tail.length ? `${lead}, and ${join(tail)}.` : `${lead}.`
  const rest = below.length ? ` The ${join(below)} ${below.length === 1 ? 'case stays' : 'cases stay'} below.` : ''
  return `${sentence}${rest}`
}

/**
 * Recommendation from the existing rule (planningLevel): the most central case
 * that crosses in any week, with the earliest week it does so.
 */
export function erRecommendation(byWeek: EDScenario[][]) {
  for (const level of ['Median', 'High', 'Stress'] as const) {
    const week = byWeek.findIndex(rows => planningLevel(rows) === level)
    if (week >= 0) return { level, week: week + 1,
      text: `The ${caseName(level).toLowerCase()} case crosses your threshold in week ${week + 1}. ${planningActions[level]}` }
  }
  return { level: null, week: null, text: `No case crosses your threshold in the next ${byWeek.length} weeks. ${planningActions.none}` }
}

type Row = Record<string, unknown>
const CONSENSUS_ID = 'Ensemble (average of top 3)'
const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v) ? v : null

/** Our consensus vs the CDC FluSight ensemble on matched Pennsylvania tasks, 2025–26. */
export function cdcComparison(rows: Row[] | null | undefined) {
  const pa = (rows ?? []).filter(r => r.scope === 'PA' && r.season === '2025-26')
  const ours = pa.find(r => r.model === `Project: ${CONSENSUS_ID}`), cdc = pa.find(r => r.model === 'FluSight-ensemble')
  const a = num(ours?.WIS), b = num(cdc?.WIS), n = num(ours?.n)
  if (a == null || b == null || !b || n == null) return null
  const ratio = a / b
  const verdict = ratio <= 0.9 ? 'more accurate than' : ratio >= 1.1 ? 'less accurate than' : 'about as accurate as'
  return { ratio, n, text: `Over the same ${n} forecasts in the 2025–26 season, FluCue was ${verdict} the CDC’s combined forecast.` }
}

/** Consensus error vs a "same as this week" guess, and how often the range held the real value. */
export function trackRecordFacts(overall: Row[] | null | undefined, surge: Row[] | null | undefined) {
  const facts: string[] = []
  const c = (overall ?? []).find(r => r.model === CONSENSUS_ID)
  const rel = num(c?.['rel WIS']), cov = num(c?.cov95)
  if (rel != null) {
    const change = Math.round(Math.abs(1 - rel) * 100)
    facts.push(`Its errors were ${change}% ${rel <= 1 ? 'smaller' : 'larger'} than a simple guess that next week will match this week.`)
  }
  if (cov != null) facts.push(`The likely range included what actually happened in ${Math.round(cov * 100)} of every 100 forecasts.`)
  const s = (surge ?? []).find(r => r.scope === 'PA' && r.model === CONSENSUS_ID && r.subset === 'Surge')
  const sc = num(s?.cov95), sn = num(s?.n)
  if (sc != null && sn) facts.push(`It was less reliable when flu rose fast. Then the range included the actual value in ${Math.round(sc * sn)} of ${sn} forecasts.`)
  return facts
}

export type Decision = { answer: string; tone: 'yes' | 'maybe' | 'contingency' | 'no'; reason: string }

/**
 * Direct answer to "Should we move the staffing and bed review up?", mapped one-to-one
 * from the existing planning levels (planningLevel / planningActions in scenario.ts).
 */
export function decision(byWeek: EDScenario[][], threshold: number, weekEnding: (week: number) => string): Decision {
  const rec = erRecommendation(byWeek)
  const visits = `${threshold.toLocaleString('en-US')} flu visits`
  const when = rec.week ? `in week ${rec.week} (week ending ${weekEnding(rec.week)})` : ''
  if (rec.level === 'Median') return { answer: 'Yes, move it up', tone: 'yes',
    reason: `Even the middle case reaches your threshold of ${visits} ${when}.` }
  if (rec.level === 'High') return { answer: 'Consider moving it up', tone: 'maybe',
    reason: `The high case reaches your threshold of ${visits} ${when}. The middle case stays below it.` }
  if (rec.level === 'Stress') return { answer: 'Not yet. Check your backup plans', tone: 'contingency',
    reason: `Only the stress case reaches your threshold of ${visits} ${when}.` }
  return { answer: 'No, keep the usual schedule', tone: 'no',
    reason: `No case reaches your threshold of ${visits} in the next ${byWeek.length} weeks.` }
}
