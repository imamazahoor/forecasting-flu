import { StrictMode, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { WhatsComing } from './WhatsComing'
import { HowSure } from './HowSure'
import { MyER, exampleInputs, type ERInputs } from './MyER'
import { DecisionPanel } from './DecisionPanel'
import { Trust } from './Trust'
import { EconomicExample } from './EconomicExample'
import { EDTrackRecord } from './EDTrackRecord'
import { SurveillancePanel } from './SurveillancePanel'
import { ClassicDashboard, classicSections } from './classic/ClassicDashboard'
import { loadEDData, type EDDataset, type EDHorizon } from './data'
import { displayDate } from './ui'
import '@fontsource/public-sans/400.css'
import '@fontsource/public-sans/700.css'
import '@fontsource/public-sans/800.css'
import './styles.css'

const tabs = [
  { id: 'week', label: 'This week', short: 'This week' },
  { id: 'trust', label: 'Can I trust this?', short: 'Trust' },
  { id: 'updates', label: 'Latest updates', short: 'Updates' },
  { id: 'technical', label: 'Technical details', short: 'Technical' },
] as const
type TabId = typeof tabs[number]['id'] | 'classic'
const classicIds: string[] = ['classic', ...classicSections.map(s => s.id)]
const currentHash = () => window.location.hash.slice(1)
const tabFor = (hash: string): TabId =>
  classicIds.includes(hash) ? 'classic' : tabs.some(t => t.id === hash) ? hash as TabId : 'week'

function Logo() {
  // Three weekly bars, the last one raised: a "cue" that something is changing.
  return <svg className="logo" width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" focusable="false">
    <rect x="1" y="12" width="5" height="9" /><rect x="8.5" y="8" width="5" height="13" /><rect className="logo-cue" x="16" y="2" width="5" height="19" />
  </svg>
}

/** Disclosure menu (button + list of links); closes on Escape, outside click or choosing a link. */
function MoreMenu({ active }: { active: boolean }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false) }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); button.current?.focus() } }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape) }
  }, [open])
  return <div className="more" ref={root}>
    <button ref={button} type="button" className={active ? 'more-button is-active' : 'more-button'}
      aria-expanded={open} aria-controls="more-menu" onClick={() => setOpen(v => !v)}>
      More <span aria-hidden="true" className="more-caret">▾</span></button>
    <div id="more-menu" className="more-panel" hidden={!open}>
      <p className="more-heading">Original dashboard</p>
      <ul>
        <li><a href="#classic" onClick={() => setOpen(false)}>All four sections</a></li>
        {classicSections.map(s => <li key={s.id}><a href={`#${s.id}`} onClick={() => setOpen(false)}>{s.label}</a></li>)}
      </ul>
    </div>
  </div>
}

function PastWeekBar({ dataset, reference, latest, onReference, revealed, onReveal }: {
  dataset: EDDataset; reference: string; latest: string; onReference: (date: string) => void
  revealed: boolean; onReveal: (value: boolean) => void
}) {
  const past = reference !== latest
  return <div className={past ? 'asof asof--past' : 'asof'}><div className="wrap asof-inner">
    <p className="asof-date">Forecast made with data through <strong>{displayDate(reference)}</strong>
      {!past && <span className="asof-latest"> · latest</span>}</p>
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
  </div></div>
}

function Dashboard({ dataset, tab }: { dataset: EDDataset; tab: TabId }) {
  const latest = dataset.referenceDates.at(-1)!
  const [reference, setReferenceState] = useState(latest)
  const [revealedFor, setRevealedFor] = useState<string | null>(null)
  const [horizon, setHorizon] = useState<EDHorizon>(2)
  const [inputs, setInputs] = useState<ERInputs>(exampleInputs)
  const revealed = revealedFor === reference
  // Changing the forecast date always hides outcomes again.
  const setReference = (date: string) => { setRevealedFor(null); setReferenceState(date) }
  const onReveal = (value: boolean) => setRevealedFor(value ? reference : null)
  const title = tab === 'classic' ? 'Original dashboard' : tabs.find(item => item.id === tab)!.label
  return <>
    <h1 className="sr-only">FluCue: {title}</h1>
    <PastWeekBar dataset={dataset} reference={reference} latest={latest} onReference={setReference}
      revealed={revealed} onReveal={onReveal} />
    {tab === 'classic' ? <>
      <p className="wrap classic-note">You are viewing the original dashboard. <a href="#week">Back to FluCue</a></p>
      <ClassicDashboard dataset={dataset} reference={reference} onReference={setReference} horizon={horizon} onHorizon={setHorizon} />
    </> : <div className="flucue">
      {tab === 'week' && <>
        <DecisionPanel dataset={dataset} reference={reference} inputs={inputs} />
        <div className="wrap">
          <WhatsComing dataset={dataset} reference={reference} revealed={revealed} />
          <HowSure dataset={dataset} reference={reference} />
          <MyER dataset={dataset} reference={reference} horizon={horizon} onHorizon={setHorizon} inputs={inputs} onInputs={setInputs} />
        </div>
      </>}
      {tab === 'trust' && <div className="wrap"><Trust dataset={dataset} reference={reference} latest={latest} horizon={horizon}
        revealed={revealed} onReference={setReference} onReveal={onReveal} /></div>}
      {tab === 'updates' && <div className="wrap"><SurveillancePanel dataset={dataset} reference={reference} /></div>}
      {tab === 'technical' && <div className="wrap">
        <EDTrackRecord dataset={dataset} reference={reference} />
        <EconomicExample />
      </div>}
    </div>}
  </>
}

function App() {
  const [dataset, setDataset] = useState<EDDataset | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [hash, setHash] = useState(currentHash)
  const tab = tabFor(hash)
  useEffect(() => {
    const update = () => setHash(currentHash())
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  // Original dashboard links (#forecast, #scenario, ...) scroll to their section once it is rendered.
  useEffect(() => {
    if (!dataset) return
    if (classicIds.includes(hash) && hash !== 'classic') document.getElementById(hash)?.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [hash, dataset])
  useEffect(() => {
    const controller = new AbortController()
    loadEDData(controller.signal).then(value => { if (!controller.signal.aborted) setDataset(value) }).catch((failure: unknown) => {
      if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'Unknown data error.')
    })
    return () => controller.abort()
  }, [attempt])
  return <>
    <a className="skip-link" href="#main" onClick={event => { event.preventDefault(); document.getElementById('main')?.focus() }}>Skip to content</a>
    <header className="masthead"><div className="wrap masthead-inner">
      <a className="wordmark" href="#week" aria-label="FluCue: weekly flu outlook for Pennsylvania ERs. Home"><Logo />FluCue</a>
      {dataset && <nav className="tabs" aria-label="Sections">{tabs.map(item =>
        <a key={item.id} href={`#${item.id}`} aria-current={tab === item.id ? 'page' : undefined}>
          <span className="tab-long">{item.label}</span><span className="tab-short" aria-hidden="true">{item.short}</span></a>)}
        <MoreMenu active={tab === 'classic'} />
      </nav>}
    </div></header>
    <main id="main" tabIndex={-1}>
      {dataset ? <Dashboard dataset={dataset} tab={tab} />
        : error ? <div role="alert" className="wrap loading"><h1>The forecast data could not be loaded</h1><p>{error}</p>
          <button className="btn" onClick={() => { setError(''); setAttempt(value => value + 1) }}>Try again</button></div>
          : <p role="status" className="wrap loading">Loading Pennsylvania forecasts…</p>}
    </main>
    <footer className="footer"><div className="wrap footer-inner">
      <span className="footer-mark">FluCue</span>
      <span>Forecasts from project models trained on CDC NSSP emergency department data. Historical values may have been revised since first published.</span>
    </div></footer>
  </>
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
