import { useEffect, useRef, useState } from 'react'
import { CONSENSUS, targetWeek, type EDDataset, type EDForecast } from './data'
import { headline, niceAxis, pct1, spreadLabels, trendStatus, type Trend } from './summary'
import { displayDate } from './ui'

const OBSERVED_WEEKS = 12
export const modelName = (id: string) => id === CONSENSUS ? 'Consensus' : id.replace(/\(.*\)/, '')
const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const short = (iso: string) => shortDate.format(new Date(`${iso}T00:00:00Z`))
const modelStyles = [
  { stroke: '#5f6670', dash: '2 4' },
  { stroke: '#0b2e5c', dash: '9 4 2 4' },
  { stroke: '#8a929c', dash: '12 5' },
]

function useWidth<T extends HTMLElement>(fallback: number) {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(fallback)
  useEffect(() => {
    if (!ref.current) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)))
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}

export type Outlook = {
  weeks: string[]                 // 12 observed + 4 forecast week-ending dates
  observed: (number | null)[]     // shown values only; future outcomes are null unless revealed
  consensus: EDForecast[]         // horizons 1–4
  models: { id: string; rows: (EDForecast | undefined)[] }[]
}

export function buildOutlook(dataset: EDDataset, reference: string, revealed: boolean): Outlook {
  const past = Array.from({ length: OBSERVED_WEEKS }, (_, i) => {
    const date = new Date(`${reference}T00:00:00Z`)
    date.setUTCDate(date.getUTCDate() - 7 * (OBSERVED_WEEKS - 1 - i))
    return date.toISOString().slice(0, 10)
  })
  const ahead = dataset.horizons.map(h => targetWeek(reference, h))
  const weeks = [...past, ...ahead]
  const actual = new Map(dataset.actuals.map(row => [row.date, row.fluPct]))
  const observed = weeks.map(week => week <= reference || revealed ? actual.get(week) ?? null : null)
  const rows = dataset.forecasts.filter(row => row.referenceDate === reference)
  const consensus = dataset.horizons.map(h => rows.find(row => row.modelId === CONSENSUS && row.horizon === h)!)
  const models = dataset.models.filter(id => id !== CONSENSUS).map(id => ({
    id, rows: dataset.horizons.map(h => rows.find(row => row.modelId === id && row.horizon === h)),
  }))
  return { weeks, observed, consensus, models }
}

function OutlookChart({ outlook, showModels, revealed, focus }: { outlook: Outlook; showModels: boolean; revealed: boolean; focus: number }) {
  const [ref, width] = useWidth<HTMLDivElement>(760)
  const narrow = width < 560
  const height = narrow ? 260 : 300
  const m = { left: 44, right: narrow ? 70 : 130, top: 26, bottom: 40 }
  const { weeks, observed, consensus, models } = outlook
  const nowIndex = OBSERVED_WEEKS - 1
  const values = [...observed, ...consensus.flatMap(r => [r.q025, r.q975]),
    ...(showModels ? models.flatMap(model => model.rows.map(r => r?.q50 ?? null)) : [])]
    .filter((v): v is number => v != null)
  const axis = niceAxis(Math.max(...values))
  const x = (i: number) => m.left + i * (width - m.left - m.right) / (weeks.length - 1)
  const y = (v: number) => height - m.bottom - v / axis.top * (height - m.top - m.bottom)
  const nowValue = observed[nowIndex]
  const path = (points: [number, number | null | undefined][]) => points
    .filter((p): p is [number, number] => p[1] != null)
    .map(([i, v], k) => `${k ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
  const ahead = consensus.map((_, k) => nowIndex + 1 + k)
  const anchor: [number, number | null][] = [[nowIndex, nowValue]]
  const band = nowValue == null ? '' :
    `M${x(nowIndex)},${y(nowValue)} ` + ahead.map((i, k) => `L${x(i)},${y(consensus[k].q975)}`).join(' ') +
    ' ' + [...ahead].reverse().map(i => `L${x(i)},${y(consensus[i - nowIndex - 1].q025)}`).join(' ') + ' Z'
  const labelStep = narrow ? 4 : 2
  const last = consensus.at(-1)!
  const fi = nowIndex + focus, f = consensus[focus - 1]
  const endLabels = [
    { text: 'high end', y: y(last.q975), strong: false },
    { text: 'most likely', y: y(last.q50), strong: true },
    ...(showModels ? models.map(model => ({ text: modelName(model.id), y: y(model.rows.at(-1)?.q50 ?? 0), strong: false })) : []),
  ]
  const placed = spreadLabels(endLabels.map(l => l.y), 17, m.top, height - m.bottom)
  const summary = `Line chart of the share of ER visits due to flu. Last ${OBSERVED_WEEKS} weeks observed, ` +
    `${nowValue == null ? '' : `ending at ${pct1(nowValue)} on ${displayDate(weeks[nowIndex])}. `}` +
    `Forecast for the next 4 weeks: ${consensus.map(r => `${short(r.targetEndDate)} about ${pct1(r.q50)} (range ${pct1(r.q025)} to ${pct1(r.q975)})`).join('; ')}.`
  return <div ref={ref}>
    <svg className="chart" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={summary}>
      {Array.from({ length: Math.round(axis.top / axis.step) + 1 }, (_, k) => k * axis.step).map(v => <g key={v}>
        <line className="tick" x1={m.left} x2={width - m.right} y1={y(v)} y2={y(v)} />
        <text className="num" x={m.left - 8} y={y(v) + 5} textAnchor="end">{`${Number(v.toFixed(2))}%`}</text>
      </g>)}
      <rect x={x(nowIndex)} y={m.top} width={x(weeks.length - 1) - x(nowIndex)} height={height - m.top - m.bottom} fill="#f5f7fa" />
      <line className="axis" x1={x(nowIndex)} x2={x(nowIndex)} y1={m.top - 14} y2={height - m.bottom} />
      <text x={x(nowIndex) + 6} y={m.top - 4}>Forecast</text>
      <text x={x(nowIndex) - 6} y={m.top - 4} textAnchor="end">Observed</text>
      <path d={band} fill="#cfe1f7" />
      {showModels && models.map((model, k) => <path key={model.id} d={path([...anchor, ...model.rows.map((r, j) => [ahead[j], r?.q50] as [number, number | undefined])])}
        fill="none" stroke={modelStyles[k % 3].stroke} strokeWidth="1.8" strokeDasharray={modelStyles[k % 3].dash} />)}
      <path d={path([...anchor, ...consensus.map((r, j) => [ahead[j], r.q50] as [number, number])])} fill="none" stroke="#1d5fb4" strokeWidth="3" strokeDasharray="7 4" />
      <path d={path(observed.slice(0, nowIndex + 1).map((v, i) => [i, v]))} fill="none" stroke="#0b2e5c" strokeWidth="3" />
      {observed.slice(0, nowIndex + 1).map((v, i) => v == null ? null : <circle key={i} cx={x(i)} cy={y(v)} r="3" fill="#0b2e5c" />)}
      {revealed && <>
        <path d={path(observed.map((v, i) => [i, i >= nowIndex ? v : null]))} fill="none" stroke="#0b2e5c" strokeWidth="1.5" />
        {observed.map((v, i) => i <= nowIndex || v == null ? null : <circle key={i} cx={x(i)} cy={y(v)} r="5" fill="#fff" stroke="#0b2e5c" strokeWidth="2.5" />)}
      </>}
      <line x1={x(fi)} x2={x(fi)} y1={y(f.q975)} y2={height - m.bottom} stroke="#4a86d0" strokeDasharray="2 3" />
      <circle cx={x(fi)} cy={y(f.q50)} r="5" fill="#1f4f86" stroke="#fff" strokeWidth="1.5" />
      <circle cx={x(fi)} cy={y(f.q975)} r="4" fill="#fff" stroke="#1f4f86" strokeWidth="2" />
      <text className="label-strong" x={x(fi) - 8} y={y(f.q975) + 5} textAnchor="end">{`as high as ${pct1(f.q975)}`}</text>
      <text className="label-strong" x={x(fi) + 2} y={y(f.q50) + 22} textAnchor="middle">{pct1(f.q50)}</text>
      {nowValue != null && <text className="label-strong" x={x(nowIndex) - 8} y={y(nowValue) - 10} textAnchor="end">{pct1(nowValue)}</text>}
      {endLabels.map((label, k) => <text key={k} className={label.strong ? 'label-strong' : undefined}
        x={x(weeks.length - 1) + 8} y={placed[k] + 5}>{label.text}</text>)}
      {weeks.map((week, i) => (nowIndex - i) % labelStep === 0 || !narrow && (i === fi || i === weeks.length - 1)
        ? <text key={week} x={x(i)} y={height - m.bottom + 22} textAnchor="middle" className={i === nowIndex || i === fi ? 'label-strong' : undefined}>{short(week)}</text> : null)}
    </svg>
    <p className="legend-line" aria-hidden="true">
      <span className="legend-item"><svg width="28" height="10"><line x1="0" x2="28" y1="5" y2="5" stroke="#0b2e5c" strokeWidth="3" /></svg>Observed</span>
      <span className="legend-item"><svg width="28" height="10"><line x1="0" x2="28" y1="5" y2="5" stroke="#1d5fb4" strokeWidth="3" strokeDasharray="7 4" /></svg>Most likely</span>
      <span className="legend-item"><svg width="20" height="12"><rect width="20" height="12" fill="#cfe1f7" /></svg>Likely range</span>
      {revealed && <span className="legend-item"><svg width="14" height="14"><circle cx="7" cy="7" r="5" fill="#fff" stroke="#0b2e5c" strokeWidth="2.5" /></svg>What happened</span>}
    </p>
  </div>
}

function OutlookTable({ outlook }: { outlook: Outlook }) {
  const { weeks, observed, consensus } = outlook
  return <div className="table-scroll"><table>
    <caption>Share of ER visits due to flu, by week ending</caption>
    <thead><tr><th scope="col">Week ending</th><th scope="col">Observed</th><th scope="col">Most likely</th><th scope="col">Likely range</th></tr></thead>
    <tbody>{weeks.map((week, i) => {
      const f = i >= OBSERVED_WEEKS ? consensus[i - OBSERVED_WEEKS] : undefined
      return <tr key={week}><th scope="row">{displayDate(week)}</th>
        <td>{observed[i] == null ? '—' : pct1(observed[i]!)}</td>
        <td>{f ? pct1(f.q50) : ''}</td><td>{f ? `${pct1(f.q025)} to ${pct1(f.q975)}` : ''}</td></tr>
    })}</tbody>
  </table></div>
}

export const trendGlyph: Record<Trend, string> = { Rising: '↑', Stable: '→', Falling: '↓' }

/** Headline sentence and trend for the forecast date. */
export function outlookSummary(dataset: EDDataset, reference: string, weeks = 2) {
  const consensus = dataset.forecasts.find(r => r.modelId === CONSENSUS && r.referenceDate === reference && r.horizon === weeks)!
  const observed = dataset.actuals.find(r => r.date === reference)?.fluPct ?? null
  const insight = dataset.insights?.find(row => row.origin_week_end === reference && row.horizon === weeks)
  const trend = trendStatus(insight?.trend, consensus.q50, observed)
  return { trend, sentence: headline(trend, weeks, consensus.q50, consensus.q975) }
}

export function WhatsComing({ dataset, reference, revealed, weeks = 2 }: {
  dataset: EDDataset; reference: string; revealed: boolean; weeks?: number
}) {
  const [showModels, setShowModels] = useState(false)
  const outlook = buildOutlook(dataset, reference, revealed)
  const { trend, sentence } = outlookSummary(dataset, reference, weeks)
  return <section className="q" id="q1" aria-labelledby="q1-title">
    <div className="q-head"><span className="q-num" aria-hidden="true">1</span><h2 id="q1-title" tabIndex={-1}>What’s coming?</h2></div>
    <div className="q-body">
      <p className="lead-sentence">{trend && <strong className="tag tag--blue"><span aria-hidden="true">{trendGlyph[trend]}</span> {trend}</strong>} {sentence}</p>
      <h3 className="chart-title">Share of ER visits that are for flu, Pennsylvania</h3>
      <OutlookChart outlook={outlook} showModels={showModels} revealed={revealed} focus={weeks} />
      <label className="check"><input type="checkbox" checked={showModels} onChange={e => setShowModels(e.target.checked)} />Show the 3 models separately</label>
      <details><summary>Show chart data as a table</summary><OutlookTable outlook={outlook} /></details>
      <p className="footnote">“Most likely” is the middle of the 3 models’ combined forecast. The shaded range should include the real value 95 times out of 100. Statewide Pennsylvania data.</p>
    </div>
  </section>
}
