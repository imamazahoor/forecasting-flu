import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { EDForecastComparison } from './EDForecastComparison'
import { EDTrackRecord } from './EDTrackRecord'
import { EDHospitalScenario } from './EDHospitalScenario'
import { loadEDData, type EDDataset, type EDHorizon } from './data'
import { displayDate, Icon } from './ui'
import { SurveillancePanel } from './SurveillancePanel'
import './styles.css'

const navigation = [
  { id: 'forecast', label: 'Forecast Comparison' },
  { id: 'track-record', label: 'Model Track Record' },
  { id: 'surveillance', label: 'News & Surveillance' },
  { id: 'scenario', label: 'Hospital Scenario' },
]

function EDDashboard({ dataset }: { dataset: EDDataset }) {
  const [reference, setReference] = useState(dataset.referenceDates.at(-1)!)
  const [scenarioHorizon, setScenarioHorizon] = useState<EDHorizon>(2)
  const observed = dataset.actuals.find(row => row.date === reference)?.fluPct
  return <main id="main">
    <header className="hero"><div className="container hero-inner">
      <div className="demo-label"><span />Project forecasts · Pennsylvania · ED visit share</div>
      <h1>Flu Capacity Planner</h1>
      <p>Anticipate influenza-related emergency department demand over the next one to four weeks.</p>
      <div className="data-strip">
        <div className="strip-item"><span className="strip-icon"><Icon name="calendar" /></span><div><span>Forecast origin</span><strong>{displayDate(reference)}</strong><small>Retrospective or latest saved forecast</small></div></div>
        <div className="strip-item"><span className="strip-icon"><Icon name="pulse" /></span><div><span>Observed ED flu share at origin</span><strong>{observed == null ? 'Unavailable' : `${observed.toFixed(2)}%`}</strong><small>CDC NSSP · revised observations</small></div></div>
        <div className="strip-item"><span className="strip-icon"><Icon name="table" /></span><div><span>Project models</span><strong>{dataset.models.length} models · {dataset.referenceDates.length} origins</strong><small>Horizons 1–4</small></div></div>
      </div>
    </div></header>
    <div className="container modules">
      <EDForecastComparison dataset={dataset} reference={reference} onReference={date => setReference(date)} />
      <EDTrackRecord dataset={dataset} reference={reference} onReference={setReference} onCase={(date,horizon) => {setReference(date);setScenarioHorizon(horizon)}} />
      <SurveillancePanel dataset={dataset} reference={reference} />
      <EDHospitalScenario dataset={dataset} reference={reference} horizon={scenarioHorizon} onHorizon={setScenarioHorizon} />
    </div>
    <footer><div className="container footer-inner"><strong>Flu Capacity Planner</strong><span>Project forecasts · CDC NSSP and NHSN · revised historical data</span></div></footer>
  </main>
}

function App() {
  const [dataset, setDataset] = useState<EDDataset | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [section, setSection] = useState(window.location.hash.slice(1) || 'forecast')
  useEffect(() => {
    const update = () => setSection(window.location.hash.slice(1) || 'forecast')
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    const request = loadEDData(controller.signal)
    request.then(value => { if (!controller.signal.aborted) setDataset(value) }).catch((failure: unknown) => {
      if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'Unknown data error.')
    })
    return () => controller.abort()
  }, [attempt])
  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <div className="topbar"><div className="container topbar-inner">
      <a className="brand" href="#main"><span><Icon name="pulse" /></span>Flu Capacity Planner</a>
      {dataset && <nav aria-label="Dashboard sections">{navigation.map(item =>
        <a key={item.id} href={`#${item.id}`} aria-current={section === item.id ? 'location' : undefined}>{item.label}</a>)}</nav>}
    </div></div>
    {dataset ? <EDDashboard dataset={dataset} /> : <main id="main" className="container loading">
      <h1>Flu Capacity Planner</h1>
      {error ? <div role="alert"><h2>Dataset could not be loaded</h2><p>{error}</p>
        <button className="primary" onClick={() => { setError(''); setAttempt(value => value + 1) }}>Retry loading</button></div>
        : <p role="status">Loading Pennsylvania forecasts…</p>}
    </main>}
  </>
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
