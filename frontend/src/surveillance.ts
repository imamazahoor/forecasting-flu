import type { Actual } from './data'

export type PublicHealthUpdate = {
  id: string
  title: string
  published_date: string
  reporting_week_end: string
  geography: string
  source_name: string
  source_url: string
  summary: string
  retrieved_at: string
}

export function reportsAsOf(updates: PublicHealthUpdate[], reference: string) {
  return updates.filter(update => update.published_date <= reference)
    .sort((a, b) => b.published_date.localeCompare(a.published_date) ||
      b.reporting_week_end.localeCompare(a.reporting_week_end))
}

export function surveillanceAsOf(actuals: Actual[], reference: string) {
  const counts = new Map(actuals.filter(row => row.date <= reference).map(row => [row.date, row.admissions]))
  const week = (weeksAgo: number) => {
    const date = new Date(`${reference}T00:00:00Z`)
    date.setUTCDate(date.getUTCDate() - 7 * weeksAgo)
    return date.toISOString().slice(0, 10)
  }
  const previousWeek = week(1)
  const current = counts.get(reference) ?? null
  const previous = counts.get(previousWeek) ?? null
  const delta = current == null || previous == null ? null : current - previous
  const percent = delta == null || !previous ? null : delta / previous * 100
  const earliest = [...counts.keys()].sort()[0]
  const trend = Array.from({ length: 8 }, (_, index) => {
    const date = week(7 - index)
    return { date, admissions: counts.get(date) ?? null }
  }).filter(row => earliest && row.date >= earliest)
  return { current, previous, previousWeek, delta, percent, trend }
}

// ED percentages and hospital admissions are separate indicators.
// Exclude imputed admission counts from observed surveillance.
export function edSurveillanceAsOf(actuals: import('./data').EDActual[], reference: string) {
  const eligible = actuals.filter(row => row.date <= reference)
  const admissions = surveillanceAsOf(eligible.map(row => ({
    ...row, admissions: row.admissionsImputed ? null : row.admissions,
  })), reference)
  const shares = new Map(eligible.map(row => [row.date, row.fluPct]))
  const current = shares.get(reference) ?? null
  const previous = shares.get(admissions.previousWeek) ?? null
  const delta = current == null || previous == null ? null : current - previous
  const trend = admissions.trend.map(row => ({ date: row.date, fluPct: shares.get(row.date) ?? null }))
  return { current, previous, delta, previousWeek: admissions.previousWeek, trend, admissions,
    imputedAtReference: eligible.some(row => row.date === reference && row.admissionsImputed) }
}
