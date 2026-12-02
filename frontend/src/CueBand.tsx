import type { EDDataset } from './data'
import { erScenarios, type ERInputs } from './MyER'
import { agreementLabel, erGlance } from './summary'
import { outlookSummary, trendGlyph } from './WhatsComing'

const jump = (id: string) => {
  const target = document.getElementById(id)
  target?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
  target?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true })
}

/** Faint season curve behind the band: the last 52 observed weeks (about one year) up to the forecast date. */
function SeasonCurve({ dataset, reference }: { dataset: EDDataset; reference: string }) {
  const values = dataset.actuals.filter(r => r.date <= reference).slice(-52).map(r => r.fluPct ?? 0)
  if (values.length < 2) return null
  const max = Math.max(1, ...values)
  const points = values.map((v, i) => `${(i / (values.length - 1) * 100).toFixed(2)},${(100 - v / max * 85).toFixed(2)}`)
  return <svg className="band-curve" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
    <path d={`M0,100 L${points.join(' L')} L100,100 Z`} />
    <path className="band-curve-line" d={`M${points.join(' L')}`} vectorEffect="non-scaling-stroke" />
  </svg>
}

export function CueBand({ dataset, reference, inputs }: { dataset: EDDataset; reference: string; inputs: ERInputs }) {
  const { trend, sentence } = outlookSummary(dataset, reference)
  const agreement = agreementLabel(dataset.disagreement?.find(r => r.origin_week_end === reference && r.horizon === 2)?.agreement)
  const { byWeek, error } = erScenarios(dataset, reference, inputs)
  const er = error ? null : erGlance(byWeek, Number(inputs.reviewThreshold))
  const rows = [
    { id: 'q1', label: 'What’s coming?', text: trend ?? 'Unknown', glyph: trend ? trendGlyph[trend] : '–', warn: false },
    { id: 'q2', label: 'How sure are we?', text: agreement.tone === 'warn' ? 'Models disagree' : agreement.text, glyph: agreement.tone === 'warn' ? '⚠' : agreement.tone === 'agree' ? '✓' : '~', warn: agreement.tone === 'warn' },
    { id: 'q3', label: 'Your ER', text: er?.text ?? 'Check your inputs', glyph: er?.warn ? '⚠' : '✓', warn: !!er?.warn },
  ]
  return <div className="band">
    <SeasonCurve dataset={dataset} reference={reference} />
    <div className="band-inner">
      <div className="band-main">
        <p className="eyebrow">This week’s cue</p>
        <p className="band-headline">{sentence}</p>
      </div>
      <nav className="glance" aria-label="This week at a glance">
        <p className="glance-title">At a glance</p>
        <ul>{rows.map(row => <li key={row.id}>
          <button type="button" className={row.warn ? 'glance-row is-warn' : 'glance-row'} onClick={() => jump(row.id)}>
            <span className="glance-label">{row.label}</span>
            <span className="glance-value"><span aria-hidden="true" className="glance-glyph">{row.glyph}</span>{row.text}</span>
          </button>
        </li>)}</ul>
      </nav>
    </div>
  </div>
}
