// The original four-section dashboard, kept as "Original dashboard" in the More menu.
// Layout and components are as they were on main; the forecast date is the shared FluCue date.
import type { EDDataset, EDHorizon } from "../data"
import { EDTrackRecord } from '../EDTrackRecord'
import { SurveillancePanel } from '../SurveillancePanel'
import { displayDate, Icon } from '../ui'
import { EDForecastComparison } from './EDForecastComparison'
import { EDHospitalScenario } from './EDHospitalScenario'
import './classic.css'

export const classicSections = [
  { id: 'forecast', label: 'Forecast Comparison' },
  { id: 'track-record', label: 'Model Track Record' },
  { id: 'surveillance', label: 'News & Surveillance' },
  { id: 'scenario', label: 'Hospital Scenario' },
] as const

export function ClassicDashboard({ dataset, reference, onReference, horizon, onHorizon }: {
  dataset: EDDataset; reference: string; onReference: (date: string) => void
  horizon: EDHorizon; onHorizon: (h: EDHorizon) => void
}) {
  const observed = dataset.actuals.find(row => row.date === reference)?.fluPct
  return <div className="classic">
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
      <EDForecastComparison dataset={dataset} reference={reference} onReference={onReference} />
      <EDTrackRecord variant="classic" dataset={dataset} reference={reference} onReference={onReference}
        onCase={(date, h) => { onReference(date); onHorizon(h) }} />
      <SurveillancePanel dataset={dataset} reference={reference} title="News & Surveillance" />
      <EDHospitalScenario dataset={dataset} reference={reference} horizon={horizon} onHorizon={onHorizon} />
    </div>
  </div>
}
