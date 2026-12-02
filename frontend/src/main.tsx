import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { WhatsComing } from './WhatsComing'
import { HowSure } from './HowSure'
import { EDTrackRecord } from './EDTrackRecord'
import { MyER } from './MyER'
import { Trust } from './Trust'
import { EconomicExample } from './EconomicExample'
import { loadEDData, type EDDataset, type EDHorizon } from './data'
import { displayDate } from './ui'
import { SurveillancePanel } from './SurveillancePanel'
import './styles.css'

const tabs = [
  { id: 'week', label: 'This week', short: 'This week' },
  { id: 'trust', label: 'Can I trust this?', short: 'Trust' },
  { id: 'updates', label: 'Latest updates', short: 'Updates' },
  { id: 'technical', label: 'Technical details', short: 'Technical' },
] as const
type TabId = typeof tabs[number]['id']
const tabFromHash = (): TabId => {
  const id = window.location.hash.slice(1)
  return tabs.some(tab => tab.id === id) ? id as TabId : 'week'
}

function PastWeekBar({ dataset, reference, latest, onReference, revealed, onReveal }: {
  dataset: EDDataset; reference: string; latest: string; onReference: (date: string) => void
  revealed: boolean; onReveal: (value: boolean) => void
}) {
  const past = reference !== latest
  return <div className={past ? 'asof asof--past' : 'asof'}>
    <p className="asof-date">Forecast made with data through <strong>{displayDate(reference)}</strong></p>
    <div className="asof-controls">
      <label>{past ? 'Viewing a past week' : 'View a past week'}
        <select value={reference} onChange={event => onReference(event.target.value)}>
          {[...dataset.referenceDates].reverse().map(date =>
            <option key={date} value={date}>{date === latest ? `${displayDate(date)} (latest)` : displayDate(date)}</option>)}
        </select>
      </label>
      {past && <>
        <button type="button" className="btn" aria-pressed={revealed} onClick={() => onReveal(!revealed)}>
          {revealed ? 'Hide what happened' : 'Show what happened'}</button>
        <button type="button" className="btn btn--plain" onClick={() => onReference(latest)}>Back to latest</button>
      </>}
    </div>
    {past && <p className="asof-note">{revealed
      ? 'Showing what actually happened after this date.'
      : 'What happened after this date is hidden until you choose to show it.'}</p>}
  </div>
}

function Dashboard({ dataset, tab }: { dataset: EDDataset; tab: TabId }) {
  const latest = dataset.referenceDates.at(-1)!
  const [reference, setReferenceState] = useState(latest)
  const [revealedFor, setRevealedFor] = useState<string | null>(null)
  const [horizon, setHorizon] = useState<EDHorizon>(2)
  const revealed = revealedFor === reference
  // Changing the forecast date always hides outcomes again.
  const setReference = (date: string) => { setRevealedFor(null); setReferenceState(date) }
  return <>
    <h1 className="sr-only">{tabs.find(item => item.id === tab)!.label}</h1>
    <PastWeekBar dataset={dataset} reference={reference} latest={latest} onReference={setReference}
      revealed={revealed} onReveal={value => setRevealedFor(value ? reference : null)} />
    {tab === 'week' && <>
      <WhatsComing dataset={dataset} reference={reference} revealed={revealed} />
      <HowSure dataset={dataset} reference={reference} />
      <MyER dataset={dataset} reference={reference} horizon={horizon} onHorizon={setHorizon} />
    </>}
    {tab === 'trust' && <Trust dataset={dataset} reference={reference} latest={latest} horizon={horizon}
      revealed={revealed} onReference={setReference} onReveal={value => setRevealedFor(value ? reference : null)} />}
    {tab === 'updates' && <SurveillancePanel dataset={dataset} reference={reference} />}
    {tab === 'technical' && <>
      <EDTrackRecord dataset={dataset} reference={reference} />
      <EconomicExample />
    </>}
  </>
}

function App() {
  const [dataset, setDataset] = useState<EDDataset | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [tab, setTab] = useState<TabId>(tabFromHash)
  useEffect(() => {
    const update = () => setTab(tabFromHash())
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    loadEDData(controller.signal).then(value => { if (!controller.signal.aborted) setDataset(value) }).catch((failure: unknown) => {
      if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'Unknown data error.')
    })
    return () => controller.abort()
  }, [attempt])
  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="masthead"><div className="wrap masthead-inner">
      <p className="title">Flu planner <span>Pennsylvania emergency departments</span></p>
      {dataset && <nav aria-label="Sections">{tabs.map(item =>
        <a key={item.id} href={`#${item.id}`} aria-current={tab === item.id ? 'page' : undefined}>
          <span className="tab-long">{item.label}</span><span className="tab-short" aria-hidden="true">{item.short}</span></a>)}</nav>}
    </div></header>
    <main id="main" className="wrap">
      {dataset ? <Dashboard dataset={dataset} tab={tab} />
        : error ? <div role="alert" className="loading"><h1>The forecast data could not be loaded</h1><p>{error}</p>
          <button className="btn" onClick={() => { setError(''); setAttempt(value => value + 1) }}>Try again</button></div>
          : <p role="status" className="loading">Loading Pennsylvania forecasts…</p>}
    </main>
    <footer className="wrap footer">Forecasts: project models trained on CDC NSSP emergency department data. Historical values may have been revised since first published.</footer>
  </>
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
