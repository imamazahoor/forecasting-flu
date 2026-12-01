import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { scoreForecasts } from '../src/scores.ts'
import type { Dataset, Forecast } from '../src/data.ts'

const dates = ['2026-01-03', '2026-01-10']
const actuals = dates.map(date => ({ date, admissions: 10, weeklyRate: null }))
const forecasts: Forecast[] = [
  { modelId: 'A', referenceDate: dates[0], targetEndDate: dates[0], horizon: 0, q10: 10, q50: 12, q90: 16 },
  { modelId: 'A', referenceDate: dates[1], targetEndDate: dates[1], horizon: 0, q10: 4, q50: 6, q90: 8 },
]

test('hand-calculated MAE, RMSE, signed bias, inclusive coverage and width', () => {
  const [score] = scoreForecasts(forecasts, actuals, ['A'], dates, [0])
  assert.deepEqual(score, { modelId: 'A', horizon: 0, n: 2, mae: 3, rmse: Math.sqrt(10),
    bias: -1, coverage: 0.5, meanWidth: 5 })
})

test('all models use the common sample and unavailable metrics remain null', () => {
  const b = { ...forecasts[0], modelId: 'B' }
  const scores = scoreForecasts([...forecasts, b], actuals, ['A', 'B'], dates, [0, 1])
  assert.deepEqual(scores.map(row => row.n), [1, 1, 0, 0])
  assert.equal(scores[0].bias, 2)
  assert.equal(scores[2].coverage, null)
})

test('audited data contains the expected common historical panel', () => {
  const data: Dataset = JSON.parse(readFileSync(new URL('../public/data/pennsylvania.json', import.meta.url), 'utf8'))
  assert.deepEqual([data.models.length, data.referenceDates.length, data.actuals.length, data.forecasts.length], [23, 28, 31, 2576])
  assert.equal(new Set(data.forecasts.map(row => [row.modelId, row.referenceDate, row.horizon].join('|'))).size, 2576)
  const scores = scoreForecasts(data.forecasts, data.actuals, data.models, data.referenceDates, data.horizons)
  assert.equal(scores.length, 92)
  assert.ok(scores.every(row => row.n === 28))
})
