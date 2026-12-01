import type { ReactNode } from 'react'
import type { Horizon, EDHorizon } from './data'

const formatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 })
const dates = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
export const numeric = (value: number | null | undefined) => value == null ? '—' : formatter.format(value)
export const signed = (value: number | null | undefined) => value != null && value > 0 ? `+${numeric(value)}` : numeric(value)
export const displayDate = (value: string) => dates.format(new Date(`${value}T00:00:00Z`))
export const horizonLabel = (value: Horizon | EDHorizon) => value === 0 ? 'Reference week (H0)' : `${value} week${value === 1 ? '' : 's'} ahead (H${value})`
export const shortHorizon = (value: Horizon | EDHorizon) => value === 0 ? 'Reference week' : `+${value} week${value === 1 ? '' : 's'}`

export function Icon({ name }: { name: 'pulse' | 'chart' | 'table' | 'hospital' | 'news' | 'calendar' | 'check' | 'info' | 'search' }) {
  const paths = {
    pulse: 'M2 12h5l3-7 4 14 3-7h5',
    chart: 'M4 4v16h16M7 14l4-4 4 3 5-7',
    table: 'M4 5h16v14H4zM4 10h16M10 10v9',
    hospital: 'M4 21V4h16v17M2 21h20M9 21v-5h6v5m-3-9V7m-2.5 2.5h5',
    news: 'M5 4h14v16H5zM8 8h8m-8 4h8m-8 4h5',
    calendar: 'M4 6h16v14H4zM4 10h16M8 4v4m8-4v4',
    check: 'm5 12 4 4L19 6',
    info: 'M12 11v5m0-8h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
    search: 'M20 20l-4-4m2-5a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
  }
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>
}

export function SectionHeading({ icon, title, children }: {
  icon: Parameters<typeof Icon>[0]['name']; title: string; children: ReactNode
}) {
  return <div className="section-heading"><span className="section-icon"><Icon name={icon} /></span>
    <div><h2>{title}</h2><p>{children}</p></div>
  </div>
}

export const percentage = (value: number | null | undefined) => value == null ? '—' : `${value.toFixed(2)}%`
export const percentagePoints = (value: number | null | undefined) => value == null ? '—' : `${value.toFixed(2)} pp`
