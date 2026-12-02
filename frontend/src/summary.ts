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
  Stable: 'Flu ER visits are holding steady.',
  Falling: 'Flu ER visits are falling.',
}

/** "Flu ER visits are rising. Expect about 3.2% of visits in 2 weeks, possibly up to 7.4%." */
export function headline(trend: Trend | null, weeks: number, median: number, high: number) {
  const lead = trend ? `${trendLead[trend]} ` : ''
  return `${lead}Expect about ${pct1(median)} of visits ${inWeeks(weeks)}, possibly up to ${pct1(high)}.`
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
  const measured = ratio == null ? '' : `When the models disagreed in past seasons, misses were about ${times(ratio)} bigger than when they agreed. `
  if (tone === 'warn') return `${measured}Plan for the high case, not only the expected one.`
  if (tone === 'some') return `${measured}The expected value is a reasonable guide, but check the high case.`
  if (tone === 'agree') return `${measured}The expected value is a reasonable guide this week.`
  return 'There were too few past forecasts at this point to judge how much to trust agreement.'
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
  const visits = `${threshold.toLocaleString('en-US')} visits`
  if (!over.length) return `No case reaches your threshold of ${visits} in the next ${byWeek.length} weeks.`
  const list = join(over.map(c => `${caseName(c.name).toLowerCase()} case in week ${c.week}`))
  const rest = below.length ? ` The ${join(below)} ${below.length === 1 ? 'case stays' : 'cases stay'} below.` : ''
  return `Reaches your threshold of ${visits}: ${list}.${rest}`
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
