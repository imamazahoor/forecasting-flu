import { targetWeek, type EDDataset } from './data'
import { erScenarios, type ERInputs } from './MyER'
import { decision } from './summary'

const shortDate = (iso: string) => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`))

export const jumpTo = (id: string) => {
  const target = document.getElementById(id)
  target?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
  target?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true })
}

const icon = { yes: '!', maybe: '!', contingency: 'i', no: '✓' } as const

/** Answers the planner's one weekly question, using the same rule as section 3. */
export function DecisionPanel({ dataset, reference, inputs }: { dataset: EDDataset; reference: string; inputs: ERInputs }) {
  const { byWeek, error } = erScenarios(dataset, reference, inputs)
  const result = error ? null : decision(byWeek, Number(inputs.reviewThreshold), week => shortDate(targetWeek(reference, week as 1)))
  return <section className="decision" aria-labelledby="decision-q">
    <div className="wrap decision-inner">
      <h2 id="decision-q" className="decision-q">Should we move the staffing and bed review up?</h2>
      {result ? <>
        <p className={`decision-answer is-${result.tone}`}>
          <span className="decision-icon" aria-hidden="true">{icon[result.tone]}</span>{result.answer}</p>
        <p className="decision-reason">{result.reason}{' '}
          <a href="#q3" onClick={event => { event.preventDefault(); jumpTo('q3') }}>Change your numbers</a></p>
      </> : <p className="decision-reason">Enter your ER numbers in section 3 to get an answer.</p>}
    </div>
  </section>
}
