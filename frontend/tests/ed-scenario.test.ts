import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { calculateEDScenarios, exceedance, planningInsight } from '../src/scenario.ts'
import type { EDDataset } from '../src/data.ts'
const dataset: EDDataset = JSON.parse(readFileSync(new URL('../public/data/pennsylvania-ed.json', import.meta.url), 'utf8'))
const model = 'Ensemble (average of top 3)'
const forecast = dataset.forecasts.find(r=>r.modelId===model && r.referenceDate==='2026-11-21' && r.horizon===2)!
const inputs={weeklyED:1500,currentFluVisits:35,admissionRate:15,reviewThreshold:100}
test('actual exported scenarios agree with forecast quantiles and convert percentages correctly',()=>{
 const exported=dataset.scenarios!.filter(r=>r.origin_week_end===forecast.referenceDate&&r.horizon===forecast.horizon)
 const rows=calculateEDScenarios(forecast,inputs,exported)
 assert.deepEqual(rows,calculateEDScenarios(forecast,inputs))
 assert.deepEqual(rows.map(r=>Math.round(r.visits)),[31,48,78,111])
 assert.equal(Math.round(rows[1].admissions),7)
 assert.match(planningInsight(rows),/stress scenario/i)
})
test('invalid inputs and threshold changes',()=>{
 assert.throws(()=>calculateEDScenarios(forecast,{...inputs,weeklyED:0}))
 assert.throws(()=>calculateEDScenarios(forecast,{...inputs,admissionRate:101}))
 assert.throws(()=>calculateEDScenarios(forecast,{...inputs,currentFluVisits:1501}))
 assert.match(planningInsight(calculateEDScenarios(forecast,{...inputs,reviewThreshold:40})),/Median demand/)
})
test('quantile interpolation and tail bounds',()=>{
 assert.equal(exceedance(forecast,forecast.q50),'≈50.0%')
 assert.equal(exceedance(forecast,100),'0%')
 assert.equal(exceedance(forecast,forecast.quantiles['q0.99']+0.01),'≤1.0%')
})
test('PA benchmark selects common 2025-26 tasks without duplicate Both rows',()=>{
 const rows=dataset.benchmarkCommon!.filter(r=>r.scope==='PA'&&r.season==='2025-26')
 assert.equal(rows.length,9)
 assert.ok(rows.every(r=>r.n===102))
 assert.equal(new Set(rows.map(r=>r.model)).size,rows.length)
})
