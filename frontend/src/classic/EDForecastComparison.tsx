// Original Forecast Comparison panel (from main), kept for the Original dashboard view.
import { useState } from 'react'
import type { EDDataset, EDForecast, EDHorizon } from '../data'
import { CONSENSUS, targetWeek } from '../data'
import { displayDate, horizonLabel, Icon, percentage, percentagePoints, SectionHeading, shortHorizon } from '../ui'

const modelPalette = ['#005aa8', '#65778e', '#087f72', '#963b70', '#b25723', '#6141ad',
  '#335e24', '#ac332a', '#007588', '#783d17', '#344aa2', '#9a3163', '#6d6415',
  '#1b6390', '#815094', '#8c572d', '#375e62', '#a7374b', '#506549', '#7254b7',
  '#8f6710', '#14815a', '#48668d']
const fixedColors: Record<string, string> = { [CONSENSUS]: '#333333', Ridge: '#257de0', LightGBM: '#f47230', 'ARIMA(1,1,0)': '#00b894' }
const defaults = Object.keys(fixedColors)
const dashes = ['', '7 5', '2 4', '12 4 2 4']
const styleFor = (model: string, all: string[]) => {
  const index = all.filter(item => !defaults.includes(item)).indexOf(model)
  return { color: fixedColors[model] ?? modelPalette[3 + index % (modelPalette.length - 3)],
    dash: index < 0 ? '' : dashes[index % dashes.length] }
}

type Point = { id: string; model: string; index: number; value: number; forecast?: EDForecast }

function Plot({ dataset, reference, models, includeReference, intervals, showOutcomes }: {
  dataset: EDDataset; reference: string; models: string[]; includeReference: boolean; intervals: boolean; showOutcomes: boolean
}) {
  const [active, setActive] = useState<string | null>(null)
  const horizons: (0 | EDHorizon)[] = includeReference ? [0, 1, 2, 3, 4] : [1, 2, 3, 4]
  const weeks = horizons.map(horizon => targetWeek(reference, horizon))
  const actuals = weeks.map(week => (week <= reference || showOutcomes) ? dataset.actuals.find(row => row.date === week)?.fluPct ?? null : null)
  const selected = dataset.forecasts.filter(row => row.referenceDate === reference && models.includes(row.modelId))
  const allRows = models.map(model => horizons.map(horizon => selected.find(row => row.modelId === model && row.horizon === horizon)))
  const values = [...actuals, ...allRows.flat().flatMap(row => intervals ? [row?.q025, row?.q50, row?.q975] : [row?.q50])]
  const max = Math.max(1, ...values.filter((value): value is number => value != null))
  const magnitude = 10 ** Math.floor(Math.log10(max / 4))
  const step = [1, 2, 2.5, 5, 10].map(value => value * magnitude).find(value => value >= max / 4) ?? max / 4
  const width = 820, height = 330, left = 63, right = 24, top = 18, bottom = 264
  const x = (i: number) => left + 49 + i * (width - left - right - 98) / (weeks.length - 1)
  const y = (value: number) => bottom - value / (step * 4) * (bottom - top)
  const points: Point[] = allRows.flatMap((rows, m) => rows.flatMap((forecast, index) =>
    forecast?.q50 == null ? [] : [{ id: `${m}-${index}`, model: models[m], index, value: forecast.q50, forecast }]))
  actuals.forEach((value, index) => {
    if (value != null) points.push({ id: `actual-${index}`, model: 'Observed ED share', index, value })
  })
  const focused = points.find(point => point.id === active)
  const missing = allRows.flatMap(rows => rows.filter((row, i) => horizons[i] !== 0 && (row?.q50 == null || (intervals && (row.q025 == null || row.q975 == null))))).length

  return <>
    {models.length === 0 && <p className="notice" role="status">No models selected. Select a model to compare forecasts. Observations remain visible.</p>}
    {(missing > 0 || actuals.some((value, i) => value == null && (weeks[i] <= reference || showOutcomes))) && <p className="notice" role="status">Some forecasts or observations are unavailable for this view. Missing values appear as gaps.</p>}
    <div className="plot-wrap">
      <svg viewBox={`0 0 ${width} ${height}`} className="plot" role="group" aria-label="Forecast medians and observed influenza ED visit share by target week">
        {Array.from({ length: 5 }, (_, i) => <g key={i}>
          <line x1={left} x2={width - right} y1={y(step * i)} y2={y(step * i)} className="grid-line" />
          <text x={left - 12} y={y(step * i) + 5} textAnchor="end">{percentage(step * i)}</text>
        </g>)}
        {weeks.map((week, i) => <g key={week}>
          <text x={x(i)} y={bottom + 25} textAnchor="middle" className="axis-date">{displayDate(week)}</text>
          <text x={x(i)} y={bottom + 46} textAnchor="middle">{shortHorizon(horizons[i])}</text>
        </g>)}
        {allRows.map((rows, m) => {
          const { color, dash } = styleFor(models[m], dataset.models)
          return <g key={models[m]}>
            {intervals && rows.map((row, i) => {
              const next = rows[i + 1]
              if (row?.q025 == null || row.q975 == null) return null
              return <g key={i}>
                {next?.q025 != null && next.q975 != null && <polygon
                  points={`${x(i)},${y(row.q025)} ${x(i + 1)},${y(next.q025)} ${x(i + 1)},${y(next.q975)} ${x(i)},${y(row.q975)}`}
                  fill={color} fillOpacity={models.length > 8 ? '.045' : '.10'} />}
                <line x1={x(i)} x2={x(i)} y1={y(row.q025)} y2={y(row.q975)} stroke={color} strokeOpacity=".35" strokeWidth="2" />
              </g>
            })}
            {rows.map((row, i) => {
              const next = rows[i + 1]
              return row?.q50 == null || next?.q50 == null ? null : <line key={i}
                x1={x(i)} y1={y(row.q50)} x2={x(i + 1)} y2={y(next.q50)}
                strokeWidth="2.6" stroke={color} strokeDasharray={dash} />
            })}
          </g>
        })}
        {points.map(point => {
          const f = point.forecast
          const label = `${point.model}. Forecast origin ${reference}. Target week ${weeks[point.index]}. Horizon ${horizons[point.index]}. ${f ? `Median ${percentage(f.q50)}, 95% interval ${percentage(f.q025)} to ${percentage(f.q975)}. ` : ''}Actual ${percentage(actuals[point.index])}.`
          const color = f ? styleFor(point.model, dataset.models).color : '#161d27'
          return <g key={point.id} tabIndex={0} role="img" aria-label={label} className="chart-point"
            onFocus={() => setActive(point.id)} onBlur={() => setActive(null)}
            onPointerEnter={() => setActive(point.id)} onPointerLeave={() => setActive(null)}
            onClick={() => setActive(point.id)} onKeyDown={event => { if (event.key === 'Escape') setActive(null) }}>
            <circle cx={x(point.index)} cy={y(point.value)} r="11" fill="transparent" />
            <circle cx={x(point.index)} cy={y(point.value)} r={focused?.id === point.id ? 7 : f ? 4.5 : 5.5}
              fill={color} stroke="white" strokeWidth="1.5" pointerEvents="none" />
          </g>
        })}
      </svg>
      {focused && <div role="tooltip" className="chart-tooltip" style={{
        top: `${Math.min(68, y(focused.value) / height * 100)}%`,
        [focused.index >= weeks.length / 2 ? 'right' : 'left']: `${(focused.index >= weeks.length / 2 ?
          1 - x(focused.index) / width : x(focused.index) / width) * 100}%`,
      }}>
        <strong>{focused.model}</strong>
        <span>Forecast origin · {displayDate(reference)}</span>
        <span>Target week · {displayDate(weeks[focused.index])}</span>
        <span>Horizon · {horizonLabel(horizons[focused.index])}</span>
        {focused.forecast && <><span>Median · {percentage(focused.forecast.q50)}</span>
          <span>95% interval · {percentage(focused.forecast.q025)} to {percentage(focused.forecast.q975)}</span></>}
        <span>Observed (revised data) · {percentage(actuals[focused.index])}</span>
      </div>}
    </div>
    <div className="axis-caption">Target week ending (Saturday)</div>
    <div className="legend" aria-label="Chart legend"><span><i className="actual-dot" />Observed (revised data)</span>
      {models.map(model => {
        const style = styleFor(model, dataset.models)
        return <span key={model}><i className="legend-line" style={{ borderColor: style.color, borderTopStyle: style.dash ? 'dashed' : 'solid' }} />{model}</span>
      })}
    </div>
  </>
}

export function EDForecastComparison({ dataset, reference, onReference }: {
  dataset: EDDataset; reference: string; onReference: (date: string) => void
}) {
  const [selected, setSelected] = useState(() => defaults.filter(model => dataset.models.includes(model)))
  const [query, setQuery] = useState('')
  const [intervals, setIntervals] = useState(true)
  const [showReference, setShowReference] = useState(true)
  const [revealedOrigin, setRevealedOrigin] = useState<string | null>(null)
  const showOutcomes = revealedOrigin === reference
  const disagreement = dataset.disagreement?.filter(row => row.origin_week_end === reference) ?? []
  const insights = dataset.insights?.filter(row => row.origin_week_end === reference) ?? []
  const ordered = [...defaults.filter(model => dataset.models.includes(model)), ...dataset.models.filter(model => !defaults.includes(model))]
  const visible = ordered.filter(model => model.toLowerCase().includes(query.trim().toLowerCase()))
  const chosen = ordered.filter(model => selected.includes(model))
  return <section id="forecast" className="module">
    <SectionHeading icon="chart" title="Forecast Comparison">Compare model forecasts with observed Pennsylvania influenza ED visit share.</SectionHeading>
    <div className="comparison-grid">
      <div className="panel chart-panel">
        <div className="panel-head"><div><h3>Influenza ED visit share</h3><p>Pennsylvania · Percent of ED visits attributed to influenza</p></div>
          <span className="subtle-tag">Forecast from {displayDate(reference)}</span>
        </div>
        <Plot key={reference} dataset={dataset} reference={reference} models={chosen} includeReference={showReference} intervals={intervals} showOutcomes={showOutcomes} />
        <div className="chart-note"><Icon name="info" /><span>Differences between model medians show model disagreement. A shaded 95% interval shows uncertainty within an individual model.</span></div>
        <h3 style={{ marginTop: 18 }}>Model disagreement</h3>
        {disagreement.length ? <div className="ed-agreement-grid">{disagreement.map(row => <div key={row.horizon}><small>{shortHorizon(row.horizon)}</small><strong>{percentagePoints(row.spread_pp)}</strong><span>{row.agreement}</span>{row.wide_interval && <small>Wide interval</small>}</div>)}</div> : <p className="notice">Model agreement analysis unavailable.</p>}
        {insights.map(row => <p className="notice" key={row.horizon}><strong>{shortHorizon(row.horizon)}:</strong> {row.insight}</p>)}
      </div>
      <aside className="panel controls">
        <h3>Forecast settings</h3>
        <label className="field">Forecast origin<select value={reference} onChange={event => { setRevealedOrigin(null); onReference(event.target.value) }}>
          {[...dataset.referenceDates].reverse().map(date => <option key={date} value={date}>{displayDate(date)}</option>)}
        </select></label>
        <div className="toggle-group">
          <label><input type="checkbox" role="switch" checked={intervals} onChange={event => setIntervals(event.target.checked)} />95% prediction intervals</label>
          <label><input type="checkbox" role="switch" checked={showReference} onChange={event => setShowReference(event.target.checked)} />Include observed origin week (not a forecast)</label>
          <label><input type="checkbox" role="switch" checked={showOutcomes} onChange={event => setRevealedOrigin(event.target.checked ? reference : null)} />Reveal observed outcomes after origin</label>
        </div>
        <div className="model-toolbar"><strong>Models <span className="selection-count">{selected.length}/{dataset.models.length}</span></strong>
          <div><button type="button" className="text-button" onClick={() => setSelected([...dataset.models])}>Select all</button>
            <button type="button" className="text-button" onClick={() => setSelected([])}>Clear</button></div>
        </div>
        <label className="search-box"><Icon name="search" /><input type="search" aria-label="Search models" value={query} placeholder="Search models" onChange={event => setQuery(event.target.value)} /></label>
        <div className="model-list" role="group" aria-label="Forecast models">
          {visible.length ? visible.map(model => <label key={model} title={model}>
            <input type="checkbox" checked={selected.includes(model)} onChange={event => setSelected(previous =>
              event.target.checked ? [...previous, model] : previous.filter(item => item !== model))} />
            <i style={{ backgroundColor: styleFor(model, dataset.models).color }} />{model}
          </label>) : <p role="status">No matching models.</p>}
        </div>
      </aside>
    </div>
  </section>
}
