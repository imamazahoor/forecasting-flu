import { useState } from 'react'

// Illustrative overtime-premium sensitivity (notebook Part 6, step 7). Not validated savings.
export function EconomicExample() {
  const [costs, setCosts] = useState({ hours: '80', regular: '50', overtime: '75', events: '4' })
  const [hours, regular, overtime, events] = [costs.hours, costs.regular, costs.overtime, costs.events].map(Number)
  const valid = Object.values(costs).every(v => v.trim() && Number.isFinite(Number(v)) && Number(v) >= 0) && overtime >= regular && Number.isInteger(events)
  const savings = valid ? hours * (overtime - regular) * events : null
  return <details className="panel ed-subpanel econ">
    <summary>Illustrative economic value</summary>
    <p className="report-meta">Potential savings if earlier planning replaces overtime with regular scheduled hours. Not validated savings or a guaranteed outcome.</p>
    <div className="form-grid">{([['hours', 'Hours shifted per event'], ['regular', 'Regular hourly cost ($)'], ['overtime', 'Overtime hourly cost ($)'], ['events', 'Planning events per season']] as const).map(([key, label]) =>
      <label key={key} className="field">{label}<input type="number" min="0" value={costs[key]} onChange={e => setCosts(v => ({ ...v, [key]: e.target.value }))} /></label>)}</div>
    <p>Illustrative seasonal savings: <strong>{savings == null ? 'Enter valid costs and events' : savings.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}</strong></p>
    <p className="report-meta">Excludes software, implementation and other costs. Overtime rate must be at least the regular rate.</p>
  </details>
}
