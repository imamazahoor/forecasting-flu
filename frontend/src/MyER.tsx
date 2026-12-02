import { CONSENSUS, type EDDataset, type EDHorizon } from './data'
import { calculateEDScenarios, type EDScenario } from './scenario'
import { caseName, erRecommendation, pct1, thresholdLine } from './summary'

export type ERInputs = { weeklyED: string; reviewThreshold: string; admissionRate: string }
export const exampleInputs: ERInputs = { weeklyED: '1500', reviewThreshold: '100', admissionRate: '15' }
const fields = [
  { key: 'weeklyED', label: 'Weekly ER visits (all causes)', step: '1' },
  { key: 'reviewThreshold', label: 'Review threshold (flu visits)', step: '1' },
  { key: 'admissionRate', label: 'Flu patients admitted (%)', step: 'any' },
] as const
const shortDate = (iso: string) => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`))

/** Scenario rows for weeks 1–4 using the existing calculateEDScenarios. */
export function erScenarios(dataset: EDDataset, reference: string, inputs: ERInputs): { byWeek: EDScenario[][]; error: string } {
  try {
    if (Object.values(inputs).some(v => !v.trim())) throw new Error()
    const byWeek = dataset.horizons.map(h => {
      const forecast = dataset.forecasts.find(r => r.modelId === CONSENSUS && r.referenceDate === reference && r.horizon === h)
      if (!forecast) throw new Error()
      const exported = (dataset.scenarios ?? []).filter(r => r.origin_week_end === reference && r.horizon === h && r.location === dataset.location)
      // Current flu visits only feed a "change vs current" figure that this view does not show.
      return calculateEDScenarios(forecast, { weeklyED: Number(inputs.weeklyED), currentFluVisits: 0,
        admissionRate: Number(inputs.admissionRate), reviewThreshold: Number(inputs.reviewThreshold) }, exported)
    })
    return { byWeek, error: '' }
  } catch {
    return { byWeek: [], error: 'Enter whole numbers above zero for ER visits and threshold, and an admission rate from 0 to 100.' }
  }
}

export function MyER({ dataset, reference, horizon, onHorizon, inputs, onInputs }: {
  dataset: EDDataset; reference: string; horizon: EDHorizon; onHorizon: (h: EDHorizon) => void
  inputs: ERInputs; onInputs: (value: ERInputs) => void
}) {
  const threshold = Number(inputs.reviewThreshold)
  const { byWeek, error } = erScenarios(dataset, reference, inputs)
  const rows = byWeek[horizon - 1] ?? []
  const recommendation = byWeek.length ? erRecommendation(byWeek) : null
  const scale = Math.max(threshold, ...rows.map(r => r.visits)) * 1.12
  const changed = Object.entries(exampleInputs).some(([k, v]) => inputs[k as keyof ERInputs] !== v)
  return <section className="q" id="q3" aria-labelledby="q3-title">
    <div className="q-head"><span className="q-num" aria-hidden="true">3</span><h2 id="q3-title" tabIndex={-1}>What does it mean for my ER?</h2></div>
    <div className="q-body">
      <div className="inputs">{fields.map(f => <label key={f.key}>{f.label}
        <input type="number" min="0" step={f.step} inputMode="decimal" value={inputs[f.key]}
          onChange={e => onInputs({ ...inputs, [f.key]: e.target.value })} /></label>)}</div>
      {changed && <button type="button" className="btn btn--plain" style={{ justifySelf: 'start', paddingLeft: 0 }}
        onClick={() => onInputs(exampleInputs)}>Reset to example values</button>}
      {error ? <p role="alert" className="warning-text"><span className="warning-icon" aria-hidden="true">!</span><strong>{error}</strong></p> : <>
        <div role="group" aria-label="Week shown in the cards" className="weeks">{dataset.horizons.map(h => {
          const end = dataset.forecasts.find(r => r.referenceDate === reference && r.horizon === h)?.targetEndDate
          return <button key={h} type="button" aria-pressed={h === horizon} onClick={() => onHorizon(h)}>
            <span className="weeks-n"><span className="weeks-word">Week </span>{h}</span>{end && <span className="weeks-date">{shortDate(end)}</span>}</button>
        })}</div>
        <div className="cases" aria-live="polite">
          {rows.map(r => <div key={r.name} className={r.reached ? 'case case--over' : 'case'}>
            <span className="case-name">{caseName(r.name)}</span>
            <span className="case-value">{Math.round(r.visits).toLocaleString('en-US')}</span>
            <span className="case-unit">flu visits</span>
            <span className="case-unit">About {Math.round(r.admissions).toLocaleString('en-US')} admitted</span>
            <span className="meter" aria-hidden="true">
              <span className="meter-fill" style={{ width: `${Math.min(100, r.visits / scale * 100)}%` }} />
              <span className="meter-mark" style={{ left: `${threshold / scale * 100}%` }} />
            </span>
            <strong className={r.reached ? 'tag tag--red' : 'tag tag--grey'}>{r.reached ? 'Over threshold' : 'Below threshold'}</strong>
          </div>)}
        </div>
        <p className="meter-key" aria-hidden="true"><span className="meter-mark-key" /> Your threshold: {threshold.toLocaleString('en-US')} flu visits</p>
        <p>{thresholdLine(byWeek, threshold)}</p>
        {recommendation && (recommendation.level
          ? <p className="warning-text" role="status"><span className="warning-icon" aria-hidden="true">!</span><strong>{recommendation.text}</strong></p>
          : <p className="ok-text" role="status"><span className="ok-icon" aria-hidden="true">✓</span><strong>{recommendation.text}</strong></p>)}
      </>}
      <p className="footnote">Based on the statewide Pennsylvania flu share. It is not a forecast for your hospital.</p>
      <details><summary>How we work these out</summary>
        <div className="prose">
          <p>Flu visits = your weekly ER visits × the statewide share of ER visits that are for flu ({rows.map(r => `${caseName(r.name).toLowerCase()} ${pct1(r.share)}`).join(', ')}).</p>
          <p>Admitted = flu visits × the admission rate you enter. This is not a forecast of bed occupancy.</p>
          <p>The low, middle, high and stress cases use the 10th, 50th, 90th and 97.5th percentiles of the forecast. The example values (1,500 visits, 100 threshold, 15%) are made up.</p>
        </div>
      </details>
    </div>
  </section>
}
