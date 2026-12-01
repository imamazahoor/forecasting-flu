import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import type { EDActual, EDDataset } from '../src/data.ts'
import { edSurveillanceAsOf } from '../src/surveillance.ts'

const dataset: EDDataset = JSON.parse(readFileSync(new URL('../public/data/pennsylvania-ed.json', import.meta.url), 'utf8'))
test('ED surveillance uses selected week and exact previous week', () => {
  const r = edSurveillanceAsOf(dataset.actuals, '2026-11-21')
  assert.equal(r.current, 2.17)
  assert.equal(r.previous, 1.73)
  assert.ok(Math.abs(r.delta! - 0.44) < 1e-10)
  assert.equal(r.admissions.current, 942)
  assert.equal(r.admissions.previous, 764)
  assert.equal(r.trend.length, 8)
  assert.equal(r.trend.at(-1)?.date, '2026-11-21')
})
test('imputed counts are excluded; missing weeks and future rows do not leak', () => {
  const row = (date: string, fluPct: number, admissions: number, admissionsImputed = false): EDActual => ({date, fluPct, admissions, admissionsImputed, weeklyRate: null})
  const r = edSurveillanceAsOf([row('2026-01-03', 0, 0), row('2026-01-17', 3, 100, true), row('2026-01-24', 9, 999)], '2026-01-17')
  assert.equal(r.current, 3)
  assert.equal(r.previous, null)
  assert.equal(r.delta, null)
  assert.equal(r.admissions.current, null)
  assert.equal(r.imputedAtReference, true)
  assert.deepEqual(r.trend.map(x => x.fluPct), [0, null, 3])
  assert.deepEqual(r.admissions.trend.map(x => x.admissions), [0, null, null])
})
