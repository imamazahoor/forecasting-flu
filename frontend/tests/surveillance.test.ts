import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import type { Dataset } from '../src/data.ts'
import { reportsAsOf, surveillanceAsOf, type PublicHealthUpdate } from '../src/surveillance.ts'

const reports: PublicHealthUpdate[] = JSON.parse(readFileSync(new URL('../public/data/public-health-updates.json', import.meta.url), 'utf8'))
const dataset: Dataset = JSON.parse(readFileSync(new URL('../public/data/pennsylvania.json', import.meta.url), 'utf8'))
const observed = (date: string, admissions: number | null) => ({ date, admissions, weeklyRate: null })

test('reports use publication dates, including same-day releases and excluding later releases', () => {
  assert.equal(reportsAsOf(reports, '2025-11-05').length, 0)
  assert.equal(reportsAsOf(reports, '2025-11-06').length, 1)
  const thanksgiving = reportsAsOf(reports, '2025-11-29')
  assert.equal(thanksgiving[0].published_date, '2025-11-21')
  assert.ok(!thanksgiving.some(row => row.reporting_week_end === '2025-11-22'))
  assert.deepEqual(reportsAsOf(reports, '2026-05-30').slice(0, 3).map(row => row.published_date),
    ['2026-05-29', '2026-05-22', '2026-05-15'])
  assert.equal(new Set(reports.map(row => row.id)).size, 30)
  for (const reference of dataset.referenceDates) {
    const eligible = reportsAsOf(reports, reference)
    assert.ok(eligible.length >= 3)
    assert.ok(eligible.every(row => row.published_date <= reference))
  }
})

test('observed metrics use exactly the selected and preceding weeks and exclude future data', () => {
  const result = surveillanceAsOf(dataset.actuals, '2026-05-30')
  assert.deepEqual([result.current, result.previous, result.delta], [139, 185, -46])
  assert.ok(Math.abs(result.percent! - (-46 / 185 * 100)) < 1e-12)
  assert.equal(result.trend.length, 8)
  assert.equal(result.trend[0].date, '2026-04-11')
  assert.equal(result.trend.at(-1)?.date, '2026-05-30')
  const early = surveillanceAsOf(dataset.actuals, '2025-11-22')
  assert.deepEqual([early.current, early.previous, early.delta, early.percent, early.trend.length],
    [221, null, null, null, 1])
})

test('zero stays zero and absent weeks remain gaps', () => {
  const zero = surveillanceAsOf([observed('2026-01-03', 0), observed('2026-01-10', 12)], '2026-01-10')
  assert.deepEqual([zero.previous, zero.delta, zero.percent], [0, 12, null])
  const absent = surveillanceAsOf([observed('2025-12-27', 4), observed('2026-01-10', 0),
    observed('2026-01-17', 19)], '2026-01-10')
  assert.deepEqual([absent.current, absent.previous, absent.delta, absent.percent], [0, null, null, null])
  assert.deepEqual(absent.trend.map(row => row.admissions), [4, null, 0])
  assert.equal(surveillanceAsOf([observed('2026-01-10', null)], '2026-01-10').current, null)
})
