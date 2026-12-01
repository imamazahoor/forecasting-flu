import { useState, type FormEvent } from 'react'
import type { Dataset, Horizon } from './data'
import type { OccupancyInputs, ScenarioResult } from './scenario'
import { displayDate, horizonLabel, numeric, SectionHeading } from './ui'

const occupancyFields: { key: keyof OccupancyInputs; label: string; step: string }[] = [
  { key: 'staffedBeds', label: 'Staffed beds', step: '1' },
  { key: 'occupiedBeds', label: 'Current occupied beds', step: '1' },
  { key: 'averageStayDays', label: 'Average length of stay (days)', step: 'any' },
  { key: 'expectedDischarges', label: 'Expected discharges', step: '1' },
  { key: 'otherAdmissions', label: 'Other admissions', step: '1' },
  { key: 'minimumFreeBeds', label: 'Minimum free-bed buffer', step: '1' },
]
const occupancyDefaults = { staffedBeds: '250', occupiedBeds: '185', averageStayDays: '4',
  expectedDischarges: '30', otherAdmissions: '25', minimumFreeBeds: '15' }
const quantileByBound = { low: 'q10', central: 'q50', high: 'q90' } as const

export function HospitalScenario({ dataset, reference }: { dataset: Dataset; reference: string }) {
  const defaultModel = dataset.models.includes('FluSight-ensemble') ? 'FluSight-ensemble' : dataset.models[0]
  const [model, setModel] = useState(defaultModel)
  const [horizon, setHorizon] = useState<Horizon>(1)
  const [bound, setBound] = useState<ScenarioResult['bound']>('central')
  const [share, setShare] = useState('5')
  const [inputs, setInputs] = useState(occupancyDefaults)
  const [result, setResult] = useState<ScenarioResult | null>(null)
  const [error, setError] = useState('')

  function clearResult() { setResult(null); setError('') }
  function reset() {
    setModel(defaultModel); setHorizon(1); setBound('central'); setShare('5')
    setInputs(occupancyDefaults); clearResult()
  }
  function run(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    clearResult()
    const sharePercent = Number(share)
    if (!share.trim() || !Number.isFinite(sharePercent) || sharePercent < 0 || sharePercent > 100) {
      setError('Enter a hospital share from 0% to 100%.')
      return
    }
    if (occupancyFields.some(({ key, step }) => {
      const value = Number(inputs[key])
      return !inputs[key].trim() || !Number.isFinite(value) || value < 0 || (step === '1' && !Number.isInteger(value))
    })) {
      setError('Enter nonnegative values for all hospital inputs. Bed and patient counts must be whole numbers.')
      return
    }
    const forecast = dataset.forecasts.find(row => row.modelId === model && row.referenceDate === reference && row.horizon === horizon)
    const regionalAdmissions = forecast?.[quantileByBound[bound]]
    if (!forecast || regionalAdmissions == null) {
      setError('The selected model, target week, or quantile is unavailable.')
      return
    }
    setResult({ modelId: model, referenceDate: reference, targetEndDate: forecast.targetEndDate, bound,
      regionalAdmissions, sharePercent, weeklyFluAdmissions: regionalAdmissions * sharePercent / 100,
      occupancy: { status: 'pending' } })
  }
  const current = result?.referenceDate === reference ? result : null

  return <section id="scenario" className="module">
    <SectionHeading icon="hospital" title="Hospital Scenario">Estimate a simulated hospital’s share of regional flu admissions.</SectionHeading>
    <div className="scenario-grid">
      <form className="panel scenario-form" onSubmit={run} noValidate>
        <div className="panel-head"><h3>Simulated hospital scenario</h3><span className="subtle-tag">{displayDate(reference)} forecast</span></div>
        <div className="form-grid">
          <label className="field">Forecast model<select value={model} onChange={e => { setModel(e.target.value); clearResult() }}>
            {dataset.models.map(item => <option key={item}>{item}</option>)}</select></label>
          <label className="field">Future horizon<select value={horizon} onChange={e => { setHorizon(Number(e.target.value) as Horizon); clearResult() }}>
            {([1, 2, 3] as const).map(value => <option key={value} value={value}>{horizonLabel(value)}</option>)}</select></label>
          <label className="field">Forecast scenario<select value={bound} onChange={e => { setBound(e.target.value as typeof bound); clearResult() }}>
            <option value="low">Low · q0.10</option><option value="central">Central · q0.50</option><option value="high">High · q0.90</option></select></label>
          <label className="field">Hospital share of regional flu admissions (%)<input type="number" min="0" max="100" step="any" required value={share}
            onChange={e => { setShare(e.target.value); clearResult() }} /></label>
        </div>
        <fieldset><legend>Inputs reserved for occupancy</legend>
          <p>These inputs are saved only in this view and do not enter the weekly admissions estimate.</p>
          <div className="form-grid">{occupancyFields.map(({ key, label, step }) => <label className="field" key={key}>{label}
            <input type="number" min="0" required step={step} value={inputs[key]} onChange={e => {
              setInputs(previous => ({ ...previous, [key]: e.target.value })); setError('')
            }} /></label>)}</div>
        </fieldset>
        {error && <p role="alert" className="error">{error}</p>}
        <div className="actions"><button type="submit" className="primary">Run scenario</button><button type="button" className="secondary" onClick={reset}>Reset</button></div>
      </form>
      <div className="panel scenario-output" aria-live="polite">
        <h3>Weekly flu admissions estimate</h3>
        {current ? <>
          <p>{current.modelId} · {current.bound} scenario · week ending {displayDate(current.targetEndDate)}</p>
          <div className="estimate">{numeric(current.weeklyFluAdmissions)} <span>expected admissions</span></div>
          <div className="formula">{numeric(current.regionalAdmissions)} regional admissions × {numeric(current.sharePercent)}% hospital share = {numeric(current.weeklyFluAdmissions)}</div>
        </> : <p>Run the scenario to estimate new flu admissions for a target week.</p>}
        <p>This estimates new admissions over the week. Simultaneous occupied beds require a separate calculation.</p>
        <div className="occupancy-status"><strong>Bed occupancy</strong><p>Occupancy calculation pending validated hospital assumptions</p></div>
      </div>
    </div>
  </section>
}
