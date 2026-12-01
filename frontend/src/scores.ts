import type { Actual, Forecast, Horizon } from './data.ts'

export type Score = {
  modelId: string
  horizon: Horizon
  n: number
  mae: number | null
  rmse: number | null
  bias: number | null
  coverage: number | null
  meanWidth: number | null
}

export function scoreForecasts(
  forecasts: Forecast[], actuals: Actual[], models: string[], dates: string[], horizons: Horizon[],
) {
  const observed = new Map(actuals.map(row => [row.date, row.admissions]))
  const lookup = new Map(forecasts.map(row => [JSON.stringify([row.modelId, row.referenceDate, row.horizon]), row]))
  return horizons.flatMap(horizon => {
    // Keep the same dates for every model and every metric within a horizon.
    const common = dates.flatMap(reference => {
      const entries = models.map(model => lookup.get(JSON.stringify([model, reference, horizon])))
      const week = entries[0]?.targetEndDate
      const actual = week ? observed.get(week) : null
      if (actual == null || !entries.every(row => row?.targetEndDate === week &&
        row?.q10 != null && row.q50 != null && row.q90 != null)) return []
      return [{ actual, entries }]
    })
    return models.map((modelId, index): Score => {
      const n = common.length
      const sums = { absolute: 0, squared: 0, bias: 0, covered: 0, width: 0 }
      for (const { actual, entries } of common) {
        const row = entries[index]
        if (!row || row.q10 == null || row.q50 == null || row.q90 == null) continue
        const error = row.q50 - actual
        sums.absolute += Math.abs(error)
        sums.squared += error ** 2
        sums.bias += error
        sums.covered += Number(row.q10 <= actual && actual <= row.q90)
        sums.width += row.q90 - row.q10
      }
      return { modelId, horizon, n, mae: n ? sums.absolute / n : null,
        rmse: n ? Math.sqrt(sums.squared / n) : null, bias: n ? sums.bias / n : null,
        coverage: n ? sums.covered / n : null, meanWidth: n ? sums.width / n : null }
    })
  })
}
