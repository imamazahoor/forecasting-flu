export type Horizon = 0 | 1 | 2 | 3
export type Forecast = {
  modelId: string
  referenceDate: string
  targetEndDate: string
  horizon: Horizon
  q10: number | null
  q50: number | null
  q90: number | null
}
export type Actual = { date: string; admissions: number | null; weeklyRate: number | null }
export type Dataset = {
  schemaVersion: 1
  location: string
  locationName: string
  season: string
  target: string
  models: string[]
  referenceDates: string[]
  horizons: Horizon[]
  actuals: Actual[]
  forecasts: Forecast[]
  source: {
    hub: string
    forecastCsv: string
    actualCsv: string
    upstreamForecast: string
    upstreamActual: string
    actualSnapshotAsOf: string | null
    latestObservedTargetWeek: string | null
  }
}

export async function loadData(signal: AbortSignal): Promise<Dataset> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/pennsylvania.json`, { signal })
  if (!response.ok) throw new Error(`Data request returned HTTP ${response.status}.`)
  const data: Dataset = await response.json()
  if (data.schemaVersion !== 1 || data.location !== '42' ||
      !data.models?.length || !data.referenceDates?.length || !data.forecasts?.length ||
      !Array.isArray(data.actuals) || !data.source) {
    throw new Error('The Pennsylvania dataset is missing or uses an unsupported format.')
  }
  return data
}

export function targetWeek(reference: string, horizon: Horizon | EDHorizon) {
  const date = new Date(`${reference}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + 7 * horizon)
  return date.toISOString().slice(0, 10)
}

// ED forecasts are a distinct contract: shares are percentages (0–100).
// Keep the original Dataset/Forecast types for the admissions demo.
export type EDHorizon = 1 | 2 | 3 | 4
export const CONSENSUS = 'Ensemble (average of top 3)'
export type EDForecast = {
  modelId: string; referenceDate: string; targetEndDate: string;
  targetSeason: string; horizon: EDHorizon;
  q025: number; q10: number; q25: number; q50: number;
  q75: number; q90: number; q975: number;
  quantiles: Record<string, number>
}
export type EDActual = Actual & { fluPct: number | null; admissionsImputed: boolean }
export type ProductRow = Record<string, string | number | boolean | null>
export type BacktestScore = {
  model: string; n: number; MAE: number; RMSE: number; WIS: number;
  'rel WIS': number | null; bias: number; cov50: number; cov95: number; width95: number
}
export type ForecastKey = {
  location: string; origin_week_end: string; target_week_end: string; horizon: EDHorizon
}
export type Disagreement = ForecastKey & {
  spread_pp: number; spread_p25: number | null; spread_p75: number | null;
  width95_pp: number; width_p75: number | null; calibration_n: number | null;
  agreement: string; wide_interval: boolean
}
export type ProductInsight = ForecastKey & {
  trend: string; agreement: string; wide_interval: boolean; insight: string
}
export type ProductScenario = ForecastKey & {
  quantile: string; flu_share_pct: number; scenario: string
}
export type EDDataset = {
  schemaVersion: 2; location: string; locationName: string; season: string;
  target: string; models: string[]; referenceDates: string[]; horizons: EDHorizon[];
  forecasts: EDForecast[]; actuals: EDActual[]; source: Dataset['source'];
  scores: (BacktestScore & { horizon: EDHorizon })[] | null;
  overallScores: BacktestScore[] | null;
  seasonalScores: (BacktestScore & { target_season: string })[] | null;
  peakSummary: ProductRow[] | null; peakErrors: ProductRow[] | null;
  peakPhase: ProductRow[] | null; turningPoints: ProductRow[] | null;
  surgeScores: ProductRow[] | null; disagreementScores: ProductRow[] | null;
  benchmark: ProductRow[] | null; benchmarkCoverage: ProductRow[] | null;
  benchmarkCommon: ProductRow[] | null; benchmarkByHorizon: ProductRow[] | null;
  benchmarkProvenance: Record<string, unknown> | null;
  productForecasts: ProductRow[] | null; productHistory: ProductRow[] | null;
  disagreement: Disagreement[] | null; scenarios: ProductScenario[] | null;
  insights: ProductInsight[] | null; analogs: ProductRow[] | null;
  cases: ProductRow[] | null; outcomes: ProductRow[] | null;
  reliability: ProductRow[] | null; economics: ProductRow[] | null;
}

export function validateEDData(data: EDDataset): EDDataset {
  if (!data || data.schemaVersion !== 2 || data.location !== '42' ||
      data.target !== 'flu ED visit share (%)' || !data.source ||
      !data.models?.includes(CONSENSUS) || !data.referenceDates?.length ||
      !Array.isArray(data.actuals) || !data.forecasts?.length ||
      !Array.isArray(data.horizons) || data.horizons.join(',') !== '1,2,3,4') {
    throw new Error('The Pennsylvania ED dataset is missing or uses an unsupported format.')
  }
  const keys = new Set<string>()
  for (const row of data.forecasts) {
    const q = [row.q025, row.q10, row.q25, row.q50, row.q75, row.q90, row.q975]
    const key = `${row.modelId}/${row.referenceDate}/${row.horizon}`
    if (!data.models.includes(row.modelId) || !data.referenceDates.includes(row.referenceDate) ||
        !data.horizons.includes(row.horizon) || targetWeek(row.referenceDate, row.horizon) !== row.targetEndDate ||
        keys.has(key) || q.some((v, i) => !Number.isFinite(v) || v < 0 || v > 100 || (i > 0 && v < q[i - 1]))) {
      throw new Error(`Invalid ED forecast: ${key}`)
    }
    keys.add(key)
  }
  return data
}

export async function loadEDData(signal: AbortSignal): Promise<EDDataset> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/pennsylvania-ed.json`, { signal })
  if (!response.ok) throw new Error(`ED data request returned HTTP ${response.status}.`)
  return validateEDData(await response.json())
}
