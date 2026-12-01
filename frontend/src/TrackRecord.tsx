import { useMemo, useState } from 'react'
import { targetWeek, type Dataset, type Horizon } from './data'
import { scoreForecasts } from './scores'
import { displayDate, horizonLabel, numeric, SectionHeading, signed } from './ui'

export function TrackRecord({ dataset }: { dataset: Dataset }) {
  const [horizon, setHorizon] = useState<Horizon>(1)
  const [sortBy, setSortBy] = useState<'mae' | 'rmse' | 'bias' | 'model'>('mae')
  const [mode, setMode] = useState<'scores' | 'case'>('scores')
  const [caseDate, setCaseDate] = useState(dataset.referenceDates.at(-1)!)
  const scores = useMemo(() => scoreForecasts(dataset.forecasts, dataset.actuals, dataset.models,
    dataset.referenceDates, dataset.horizons), [dataset])
  const rows = scores.filter(row => row.horizon === horizon).sort((a, b) => {
    if (sortBy === 'model') return a.modelId.localeCompare(b.modelId)
    const error = (row: typeof a) => row[sortBy] == null ? Infinity : Math.abs(row[sortBy]!)
    return error(a) - error(b) || a.modelId.localeCompare(b.modelId)
  })
  const first = dataset.referenceDates[0], last = dataset.referenceDates.at(-1)!
  const target = targetWeek(caseDate, horizon)
  const actual = dataset.actuals.find(row => row.date === target)?.admissions
  const caseForecasts = new Map(dataset.forecasts.filter(row => row.referenceDate === caseDate && row.horizon === horizon)
    .map(row => [row.modelId, row]))

  return <section id="track-record" className="module">
    <SectionHeading icon="table" title="Model Track Record">Evaluate forecasts on matching historical weeks across all models.</SectionHeading>
    <div className="panel evaluation">
      <div className="evaluation-top">
        <div className="segmented" role="group" aria-label="Evaluation view">
          <button aria-pressed={mode === 'scores'} onClick={() => setMode('scores')}>Historical scores</button>
          <button aria-pressed={mode === 'case'} onClick={() => setMode('case')}>Historical case</button>
        </div>
        <div className="inline-fields">
          {mode === 'case' && <label className="field">Case reference date<select value={caseDate} onChange={e => setCaseDate(e.target.value)}>
            {[...dataset.referenceDates].reverse().map(date => <option key={date} value={date}>{displayDate(date)}</option>)}
          </select></label>}
          <label className="field">Evaluation horizon<select value={horizon} onChange={e => setHorizon(Number(e.target.value) as Horizon)}>
            {dataset.horizons.map(value => <option key={value} value={value}>{horizonLabel(value)}</option>)}
          </select></label>
          {mode === 'scores' && <label className="field">Sort by<select value={sortBy} onChange={e => setSortBy(e.target.value as typeof sortBy)}>
            <option value="mae">MAE (lowest first)</option><option value="rmse">RMSE (lowest first)</option>
            <option value="bias">Absolute bias (lowest first)</option><option value="model">Model name</option>
          </select></label>}
        </div>
      </div>
      {mode === 'scores' ? <>
        <div className="evaluation-scope"><strong>{dataset.locationName}</strong>
          <span>Reference dates · {displayDate(first)} – {displayDate(last)}</span>
          <span>Target weeks · {displayDate(targetWeek(first, horizon))} – {displayDate(targetWeek(last, horizon))}</span>
          <span>{rows[0]?.n ?? 0} common evaluable forecasts per model</span>
        </div>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Historical scores table">
          <table><thead><tr><th scope="col">Model</th><th scope="col" title="Mean absolute error">MAE</th>
            <th scope="col" title="Root mean squared error">RMSE</th><th scope="col">Mean bias</th>
            <th scope="col">80% interval coverage</th><th scope="col">Mean interval width</th><th scope="col">N</th></tr></thead>
            <tbody>{rows.map(row => <tr key={row.modelId}><th scope="row">{row.modelId}</th>
              <td>{numeric(row.mae)}</td><td>{numeric(row.rmse)}</td><td>{signed(row.bias)}</td>
              <td>{row.coverage == null ? '—' : `${numeric(row.coverage * 100)}%`}</td>
              <td>{numeric(row.meanWidth)}</td><td>{row.n}</td></tr>)}</tbody>
          </table>
        </div>
        <div className="evaluation-notes">
          <p>Scores use the full historical period, independent of the forecast date selected above. They reflect outcomes observed after issuance.</p>
          <p>Bias is forecast minus actual. Positive values indicate overestimation and negative values indicate underestimation. Error and interval width are in patients.</p>
          <p>Coverage has a nominal target of 80%. Read it alongside interval width when comparing models.</p>
        </div>
      </> : <>
        <div className="evaluation-scope"><strong>{dataset.locationName}</strong>
          <span>Target week ending {displayDate(target)}</span><span>Observed admissions · {numeric(actual)}</span></div>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Historical case table">
          <table><thead><tr><th scope="col">Model</th><th scope="col">Median</th><th scope="col">80% prediction interval</th>
            <th scope="col">Actual</th><th scope="col">Error (forecast − actual)</th></tr></thead>
            <tbody>{dataset.models.map(model => {
              const row = caseForecasts.get(model)
              return <tr key={model}><th scope="row">{model}</th><td>{numeric(row?.q50)}</td>
                <td>{row?.q10 != null && row.q90 != null ? `${numeric(row.q10)} – ${numeric(row.q90)}` : '—'}</td>
                <td>{numeric(actual)}</td><td>{signed(row?.q50 != null && actual != null ? row.q50 - actual : null)}</td></tr>
            })}</tbody>
          </table>
        </div>
      </>}
    </div>
  </section>
}
