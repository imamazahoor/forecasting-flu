import { useEffect, useState } from 'react'
import type { EDDataset } from './data'
import { reportsAsOf, surveillanceAsOf, edSurveillanceAsOf, type PublicHealthUpdate } from './surveillance'
import { displayDate, numeric, SectionHeading, signed, percentage } from './ui'

const archive = 'https://www.cdc.gov/fluview/surveillance/past-reports.html'
const stateDashboard = 'https://www.pa.gov/agencies/health/diseases-conditions/infectious-disease/respiratory-viruses/respiratory-virus-dashboard'
const nhsn = 'https://data.cdc.gov/Public-Health-Surveillance/Weekly-Hospital-Respiratory-Data-HRD-Metrics-by-Ju/ua7e-t2fy/about_data'
const nssp = 'https://www.cdc.gov/nssp/'
const valueLabel = (value: number | null) => value == null ? 'N/A' : numeric(value)

function PublicHealthUpdates({ reference }: { reference: string }) {
  const [updates, setUpdates] = useState<PublicHealthUpdate[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [expandedFor, setExpandedFor] = useState<string | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    fetch(`${import.meta.env.BASE_URL}data/public-health-updates.json`, { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Reports unavailable')
        const rows: PublicHealthUpdate[] = await response.json()
        if (!Array.isArray(rows)) throw new Error('Invalid report collection')
        if (!controller.signal.aborted) setUpdates(rows)
      }).catch(() => { if (!controller.signal.aborted) setFailed(true) })
    return () => controller.abort()
  }, [])
  const reports = updates ? reportsAsOf(updates, reference) : []
  const expanded = expandedFor === reference
  return <article className="panel surveillance-panel">
    <div className="panel-head"><h3>Public health updates</h3><span className="subtle-tag">Curated historical updates</span></div>
    <p className="notice">Local curated archive only; not a live news feed.{updates?.length ? ` Latest included publication: ${displayDate(updates.map(row => row.published_date).sort().at(-1)!)}.` : ''}</p>
    {failed ? <p className="notice" role="alert">The local report collection could not be loaded.</p>
      : !updates ? <p className="notice" role="status">Loading curated reports…</p>
        : !reports.length ? <p className="notice" role="status">No verified update available for this date</p>
          : <ul className="update-list">{(expanded ? reports : reports.slice(0, 3)).map(report =>
            <li key={report.id}>
              <h4>{report.title}</h4>
              <p className="report-meta">{report.geography} · {report.source_name}</p>
              <p className="report-meta">Published {displayDate(report.published_date)} · Week ending {displayDate(report.reporting_week_end)}</p>
              <p>{report.summary}</p>
              <a className="secondary report-link" href={report.source_url} target="_blank" rel="noopener noreferrer">Read official report</a>
            </li>)}</ul>}
    {reports.length > 3 && <button className="text-button" aria-expanded={expanded}
      onClick={() => setExpandedFor(expanded ? null : reference)}>{expanded ? 'Show fewer reports' : `Show all ${reports.length} eligible reports`}</button>}
    <div className="official-resources"><strong>Official resources</strong>
      <a href={archive} target="_blank" rel="noopener noreferrer">CDC FluView weekly archive</a>
      <a href={stateDashboard} target="_blank" rel="noopener noreferrer">Pennsylvania respiratory virus dashboard</a>
    </div>
  </article>
}

function AdmissionsTrend({ trend }: { trend: ReturnType<typeof surveillanceAsOf>['trend'] }) {
  const observed = trend.flatMap(row => row.admissions == null ? [] : [row.admissions])
  if (!observed.length) return <p className="notice">No observations available for this trend window.</p>
  const max = Math.max(1, ...observed)
  const x = (index: number) => trend.length === 1 ? 250 : 18 + index * 464 / (trend.length - 1)
  const y = (value: number) => 98 - value * 80 / max
  return <figure className="surveillance-trend">
    <figcaption>Weekly new admissions · {trend.length} recent {trend.length === 1 ? 'week' : 'weeks'}</figcaption>
    <svg viewBox="0 0 500 112" role="img" aria-label={trend.map(row =>
      `Week ending ${displayDate(row.date)}: ${valueLabel(row.admissions)}`).join('; ')}>
      <line x1="18" x2="482" y1="98" y2="98" className="grid-line" />
      {trend.map((row, index) => {
        const next = trend[index + 1]
        return row.admissions != null && next?.admissions != null
          ? <line key={row.date} x1={x(index)} y1={y(row.admissions)} x2={x(index + 1)} y2={y(next.admissions)}
            stroke="#07558e" strokeWidth="3" /> : null
      })}
      {trend.map((row, index) => row.admissions == null ? null :
        <circle key={row.date} cx={x(index)} cy={y(row.admissions)} r="4.5" fill="#07558e">
          <title>{displayDate(row.date)} · {numeric(row.admissions)} admissions</title>
        </circle>)}
    </svg>
    <div className="trend-axis"><span>{displayDate(trend[0].date)}</span>
      {trend.length > 1 && <span>{displayDate(trend.at(-1)!.date)}</span>}</div>
  </figure>
}

function EDTrend({ trend }: { trend: ReturnType<typeof edSurveillanceAsOf>['trend'] }) {
  const values = trend.flatMap(row => row.fluPct == null ? [] : [row.fluPct])
  if (!values.length) return <p className="notice">No ED observations available for this trend window.</p>
  const max = Math.max(1, ...values)
  const x = (index: number) => trend.length === 1 ? 250 : 18 + index * 464 / (trend.length - 1)
  const y = (value: number) => 98 - value * 80 / max
  return <figure className="surveillance-trend">
    <figcaption>Flu share of ER visits · last {trend.length} weeks</figcaption>
    <svg viewBox="0 0 500 112" role="img" aria-label={trend.map(row => `${displayDate(row.date)}: ${percentage(row.fluPct)}`).join('; ')}>
      <line x1="18" x2="482" y1="98" y2="98" className="grid-line" />
      {trend.map((row, i) => {
        const next = trend[i + 1]
        return row.fluPct != null && next?.fluPct != null ? <line key={row.date} x1={x(i)} y1={y(row.fluPct)} x2={x(i + 1)} y2={y(next.fluPct)} stroke="#07558e" strokeWidth="3" /> : null
      })}
      {trend.map((row, i) => row.fluPct == null ? null : <circle key={row.date} cx={x(i)} cy={y(row.fluPct)} r="4.5" fill="#07558e"><title>{displayDate(row.date)} · {percentage(row.fluPct)}</title></circle>)}
    </svg>
    <div className="trend-axis"><span>{displayDate(trend[0].date)}</span>{trend.length > 1 && <span>{displayDate(trend.at(-1)!.date)}</span>}</div>
  </figure>
}

export function SurveillancePanel({ dataset, reference, title = 'Latest updates' }: { dataset: EDDataset; reference: string; title?: string }) {
  const { current, previous, delta, previousWeek, trend, admissions, imputedAtReference } = edSurveillanceAsOf(dataset.actuals, reference)
  return <section id="surveillance" className="module">
    <SectionHeading icon="news" title={title}>Official reports and Pennsylvania flu activity through {displayDate(reference)}.</SectionHeading>
    <div className="news-grid surveillance-grid">
      <PublicHealthUpdates reference={reference} />
      <article className="panel surveillance-panel">
        <div className="panel-head"><h3>Flu share of ER visits</h3><span className="subtle-tag">{dataset.locationName}</span></div>
        <p className="notice">Historical values may have been revised since first published.</p>
        <dl className="surveillance-metrics">
          <div><dt>Selected week · {displayDate(reference)}</dt><dd>{percentage(current)}</dd></div>
          <div><dt>Prior week · {displayDate(previousWeek)}</dt><dd>{percentage(previous)}</dd></div>
          <div><dt>Weekly change</dt><dd>{delta == null ? '—' : `${delta > 0 ? '+' : ''}${delta.toFixed(2)} points`}</dd></div>
        </dl>
        <EDTrend trend={trend} />
        <p className="surveillance-source">Source: <a href={nssp} target="_blank" rel="noopener noreferrer">CDC NSSP</a>, via the project’s state_weekly.csv.</p>
        <div className="panel-head"><h3>Hospital admissions</h3><span className="subtle-tag">Separate measure, not forecast</span></div>
        <dl className="surveillance-metrics">
          <div><dt>Selected week admissions</dt><dd>{valueLabel(admissions.current)}</dd></div>
          <div><dt>Prior week admissions</dt><dd>{valueLabel(admissions.previous)}</dd></div>
          <div><dt>Change in admissions</dt><dd>{admissions.delta == null ? 'N/A' : signed(admissions.delta)}</dd></div>
          <div><dt>Percent change</dt><dd>{admissions.percent == null ? 'N/A' : `${signed(admissions.percent)}%`}</dd></div>
        </dl>
        {imputedAtReference && <p className="notice">The selected admission count was imputed and is excluded from observed surveillance.</p>}
        <AdmissionsTrend trend={admissions.trend} />
        <p className="surveillance-source">Source: <a href={nhsn} target="_blank" rel="noopener noreferrer">CDC NHSN Weekly Hospital Respiratory Data</a>, via the project’s joined state_weekly.csv. Imputed counts are excluded; missing weeks are not treated as zero. Admissions are not what the forecast predicts.</p>
      </article>
    </div>
  </section>
}
