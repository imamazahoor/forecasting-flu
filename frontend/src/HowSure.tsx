import { CONSENSUS, type EDDataset } from './data'
import { agreementLabel, disagreementRatio, pct1, testPeriodEnd, whyAgreementMatters } from './summary'
import { displayDate } from './ui'
import { modelName } from './WhatsComing'

export function HowSure({ dataset, reference, weeks = 2 }: { dataset: EDDataset; reference: string; weeks?: number }) {
  const rows = dataset.disagreement?.filter(row => row.origin_week_end === reference) ?? []
  const label = agreementLabel(rows.find(row => row.horizon === weeks)?.agreement)
  // Ratio is measured on the held-out seasons; do not show it while replaying a week inside them.
  const ratio = reference >= testPeriodEnd(dataset.forecasts) ? disagreementRatio(dataset.reliability, weeks) : null
  const forecasts = dataset.forecasts.filter(row => row.referenceDate === reference)
  const order = [...dataset.models.filter(id => id !== CONSENSUS), CONSENSUS]
  return <section className="q" id="q2" aria-labelledby="q2-title">
    <div className="q-head"><span className="q-num" aria-hidden="true">2</span><h2 id="q2-title" tabIndex={-1}>How sure are we?</h2></div>
    <div className="q-body">
      {label.tone === 'warn'
        ? <p className="warning-text"><span className="warning-icon" aria-hidden="true">!</span><strong>{label.text}</strong></p>
        : <p><strong className={label.tone === 'unknown' ? 'tag tag--grey' : 'tag tag--blue'}>{label.text}</strong></p>}
      {label.tone !== 'unknown' && <div className="agree-meter" aria-hidden="true">
        {(['agree', 'some', 'warn'] as const).map(step => <span key={step} className={step === label.tone ? `agree-step is-on is-${step}` : 'agree-step'}>
          {step === 'agree' ? 'Agree' : step === 'some' ? 'Some disagreement' : 'Disagree'}</span>)}
      </div>}
      <p className="lede">{whyAgreementMatters(label.tone, ratio)}</p>
      <details><summary>Compare the 3 models</summary>
        <div className="table-scroll"><table>
          <caption>Most likely share of ER visits that are for flu</caption>
          <thead><tr><th scope="col">Model</th>{dataset.horizons.map(h => {
            const week = forecasts.find(row => row.horizon === h)?.targetEndDate
            return <th scope="col" key={h}>Week {h}{week && <><br /><span className="footnote">{displayDate(week)}</span></>}</th>
          })}</tr></thead>
          <tbody>
            {order.map(id => <tr key={id}><th scope="row">{id === CONSENSUS ? 'Consensus (average)' : modelName(id)}</th>
              {dataset.horizons.map(h => {
                const value = forecasts.find(row => row.modelId === id && row.horizon === h)?.q50
                return <td key={h}>{value == null ? '—' : pct1(value)}</td>
              })}</tr>)}
            <tr><th scope="row">Gap between models</th>{dataset.horizons.map(h => {
              const row = rows.find(r => r.horizon === h)
              return <td key={h}>{row ? `${row.spread_pp.toFixed(1)} pts` : '—'}</td>
            })}</tr>
          </tbody>
        </table></div>
        <p className="footnote">The gap is the highest model minus the lowest, in percentage points. We compare it with the gaps seen in the 2023–24 season to decide whether the models agree.</p>
      </details>
    </div>
  </section>
}
