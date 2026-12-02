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
