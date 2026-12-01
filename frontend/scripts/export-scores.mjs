import { readFileSync, writeFileSync } from 'node:fs'
import { scoreForecasts } from '../src/scores.ts'

const data = JSON.parse(readFileSync(new URL('../public/data/pennsylvania.json', import.meta.url), 'utf8'))
const scores = scoreForecasts(data.forecasts, data.actuals, data.models, data.referenceDates, data.horizons)
const fields = ['modelId', 'horizon', 'n', 'mae', 'rmse', 'bias', 'coverage', 'meanWidth']
const rows = scores.map(row => fields.map(field => JSON.stringify(row[field] ?? '')).join(','))
writeFileSync(new URL('../processed-data/pa-flusight-model-scores.csv', import.meta.url),
  [fields.join(','), ...rows].join('\n') + '\n')
console.log(`Exported ${rows.length} model × horizon scores.`)
