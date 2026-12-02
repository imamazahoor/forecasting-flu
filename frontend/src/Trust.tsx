import { CONSENSUS, type EDDataset, type EDHorizon } from './data'
import { cdcComparison, pct1, testPeriodEnd, trackRecordFacts } from './summary'
import { displayDate } from './ui'

function Replay({ dataset, reference, latest, horizon, revealed, onReference, onReveal }: {
  dataset: EDDataset; reference: string; latest: string; horizon: EDHorizon; revealed: boolean
  onReference: (date: string) => void; onReveal: (value: boolean) => void
}) {
  const examples = dataset.cases ?? []
  const forecast = dataset.forecasts.find(r => r.modelId === CONSENSUS && r.referenceDate === reference && r.horizon === horizon)
  const outcome = dataset.outcomes?.find(r => r.origin_week_end === reference && r.horizon === horizon)
  const actual = typeof outcome?.target_flu_pct === 'number' ? outcome.target_flu_pct : null
  const example = examples.find(r => r.origin_week_end === reference)
  const inside = forecast && actual != null ? actual >= forecast.q025 && actual <= forecast.q975 : null
  return <section className="q" aria-labelledby="t2">
    <div className="q-head"><h2 id="t2">Replay a past week</h2></div>
    <div className="q-body">
      <p className="lede">Pick a past week to see what the forecast said at the time. What happened next stays hidden until you show it.</p>
      <div className="replay-cases" role="group" aria-label="Example weeks">
        {examples.map((r, i) => {
          const date = String(r.origin_week_end)
          return <button key={date} type="button" className="btn" aria-pressed={reference === date}
            onClick={() => onReference(date)}>Example {i + 1}: {displayDate(date)}</button>
        })}
      </div>
      <p className="footnote">You can also pick any week with “View a past week” at the top of the page. All tabs follow that date.</p>
      {reference === latest ? <p>You are looking at the latest forecast. Pick a past week to replay it.</p>
        : forecast && <div className="replay-result" aria-live="polite">
          <p>With data through <strong>{displayDate(reference)}</strong>, the forecast {horizon === 1 ? 'one week' : `${horizon} weeks`} ahead (week of {displayDate(forecast.targetEndDate)}) was
            about <strong>{pct1(forecast.q50)}</strong> of ER visits, with a range of {pct1(forecast.q025)} to {pct1(forecast.q975)}.</p>
          <button type="button" className="btn" style={{ justifySelf: 'start' }} disabled={actual == null}
            aria-pressed={revealed} onClick={() => onReveal(!revealed)}>
            {actual == null ? 'Outcome not available' : revealed ? 'Hide what happened' : 'Show what happened'}</button>
          {revealed && actual != null && <>
            <p className="answer">What happened: <strong>{pct1(actual)}</strong>. {inside ? 'That was inside the range.' : 'That was outside the range.'}</p>
            {example && <p className="footnote">Why this example was chosen: {String(example.case).toLowerCase()}. Examples were picked after the fact to show different situations; they are not a test.</p>}
          </>}
          <p className="footnote">The <a href="#week">This week</a> tab now shows this past forecast. The week shown matches the week selected in “What does it mean for my ER?”.</p>
        </div>}
    </div>
  </section>
}

export function Trust({ dataset, reference, latest, horizon, revealed, onReference, onReveal }: {
  dataset: EDDataset; reference: string; latest: string; horizon: EDHorizon; revealed: boolean
  onReference: (date: string) => void; onReveal: (value: boolean) => void
}) {
  const cdc = cdcComparison(dataset.benchmarkCommon)
  const facts = trackRecordFacts(dataset.overallScores, dataset.surgeScores)
  const usesLaterWeeks = reference < testPeriodEnd(dataset.forecasts)
  return <>
    <section className="q" aria-labelledby="t1">
      <div className="q-head"><h2 id="t1">Track record</h2></div>
      <div className="q-body">
        {cdc && <p className="headline">{cdc.text}</p>}
        <ul className="facts">{facts.map(fact => <li key={fact}>{fact}</li>)}</ul>
        <p className="footnote">Measured on Pennsylvania forecasts for the 2024–25 and 2025–26 flu seasons, which the models did not see during training.
          {usesLaterWeeks && ' These results include weeks after the date you are viewing.'}</p>
      </div>
    </section>
    <Replay dataset={dataset} reference={reference} latest={latest} horizon={horizon} revealed={revealed}
      onReference={onReference} onReveal={onReveal} />
    <section className="q" aria-labelledby="t3">
      <div className="q-head"><h2 id="t3">How we measured this</h2></div>
      <div className="q-body">
        <details><summary>Show definitions</summary>
          <dl className="prose">
            <dt>Forecast error</dt>
            <dd>We use the weighted interval score (WIS). It rewards a forecast whose middle is close to what happened and whose range is narrow but still contains it. Lower is better.</dd>
            <dt>Range</dt>
            <dd>The 95% prediction interval: from the 2.5th to the 97.5th percentile (quantile) of the consensus forecast. The cards use the 10th (Low), 50th (Middle), 90th (High) and 97.5th (Stress) percentiles.</dd>
            <dt>“Contained the real value”</dt>
            <dd>Coverage: the share of past forecasts where the observed value fell inside the range. For a 95% range, about 95 of 100 is the goal.</dd>
            <dt>Comparison with the CDC</dt>
            <dd>The consensus is compared with the CDC FluSight ensemble on the exact same Pennsylvania weeks and forecast lengths in 2025–26. Our scores use final revised data while CDC teams forecast in real time, which may favour our numbers.</dd>
            <dt>“Same as this week” guess</dt>
            <dd>A naive baseline that repeats the latest observed value. The percentage compares relative WIS against it.</dd>
            <dt>Agreement</dt>
            <dd>The gap between the highest and lowest model forecast, compared with gaps seen in the 2023–24 validation season (below the 25th percentile = agree, above the 75th = disagree). Agreement is not a probability of being right.</dd>
            <dt>Fast rises</dt>
            <dd>Weeks where the observed share was at least 2% and rose by at least 0.5 percentage points from the week before.</dd>
            <dt>Data</dt>
            <dd>Weekly share of emergency department visits due to flu in Pennsylvania (CDC NSSP). Historical values may have been revised since first published, so replays are not an exact recreation of what was known at the time.</dd>
          </dl>
          <p className="footnote">Full tables are in <a href="#technical">Technical details</a>.</p>
        </details>
      </div>
    </section>
  </>
}
