import { useState } from 'react'
import { CONSENSUS, targetWeek, type EDDataset, type EDHorizon, type ProductRow } from './data'
import { displayDate, horizonLabel, SectionHeading, percentage } from './ui'

const fmt = (value: unknown, digits = 3) => typeof value === 'number' && Number.isFinite(value) ? value.toFixed(digits) : '—'
const coverage = (value: unknown) => typeof value === 'number' ? `${(100 * value).toFixed(1)}%` : '—'
const name = (value: unknown) => String(value ?? '—').replace(CONSENSUS, 'Consensus')
type Column = { key: string; label: string; format?: (value: unknown) => string }
const scoreColumns: Column[] = [
  { key: 'model', label: 'Model', format: name }, { key: 'MAE', label: 'MAE (pp)' },
  { key: 'RMSE', label: 'RMSE (pp)' }, { key: 'WIS', label: 'WIS' },
  { key: 'rel WIS', label: 'Relative WIS' }, { key: 'cov50', label: '50% coverage', format: coverage },
  { key: 'cov95', label: '95% coverage', format: coverage }, { key: 'n', label: 'N', format: v => fmt(v, 0) },
]
function ResultsTable({ rows, columns, label }: { rows: ProductRow[]; columns: Column[]; label: string }) {
  if (!rows.length) return <p className="notice">No results available for this selection.</p>
  return <div className="table-scroll" tabIndex={0} role="region" aria-label={label}><table><thead><tr>{columns.map(c => <th key={c.key} scope="col">{c.label}</th>)}</tr></thead><tbody>
    {rows.map((r, i) => <tr key={i}>{columns.map((c, j) => {
      const content = c.format ? c.format(r[c.key]) : fmt(r[c.key]);
      return j === 0 ? <th key={c.key} scope="row">{content}</th> : <td key={c.key}>{content}</td>
    })}</tr>)}
  </tbody></table></div>
}
const sortWIS = (rows: ProductRow[]) => [...rows].sort((a,b) => Number(a.WIS ?? Infinity) - Number(b.WIS ?? Infinity))
function WISChart({ rows }: { rows: ProductRow[] }) {
  const valid = sortWIS(rows).filter(r => typeof r.WIS === 'number' && Number.isFinite(r.WIS) && r.WIS >= 0)
  const max = Math.max(0.001, ...valid.map(r => Number(r.WIS)))
  if (!valid.length) return null
  return <div className="ed-subpanel ed-wis-chart"><h3>Weighted interval score</h3><p className="report-meta">Lower is better · same evaluation sample within this chart.</p>{valid.map(r => <div className="ed-wis-row" key={String(r.model)}><span>{name(r.model)}</span><div className="ed-demand-track"><div className="ed-demand-fill" style={{width:`${Number(r.WIS)/max*100}%`,background:String(r.model).startsWith('FluSight-')?'#7d8794':String(r.model).includes(CONSENSUS)?'#0d2c4f':'#4677b3'}}/></div><strong>{fmt(r.WIS)}</strong></div>)}</div>
}


type View = 'scores'|'surges'|'cdc'|'cases'|'similar'
// variant 'classic' = the original Model Track Record (with its own replay);
// 'technical' = the FluCue Technical details tab (replay lives in "Can I trust this?").
export function EDTrackRecord({ dataset, reference, variant = 'technical', onReference = () => {}, onCase = () => {} }: {
  dataset: EDDataset; reference: string; variant?: 'classic' | 'technical'
  onReference?: (date: string) => void; onCase?: (date: string, horizon: EDHorizon) => void
}) {
  const classic = variant === 'classic'
  const [tab, setTab] = useState<View>('scores')
  const [caseHorizon, setCaseHorizon] = useState<EDHorizon>(2)
  const [revealed, setRevealed] = useState('')
  const key = `${reference}/${caseHorizon}`
  const actual = dataset.outcomes?.find(r => r.origin_week_end === reference && r.horizon === caseHorizon)?.target_flu_pct
  const selected = dataset.forecasts.filter(r => r.referenceDate === reference && r.horizon === caseHorizon)
  const views: [View, string][] = [['scores','Historical scores'],['surges','Surge performance'],['cdc','CDC benchmark'], classic ? ['cases','Historical replay'] : ['similar','Similar past periods']]
  const [horizon, setHorizon] = useState<EDHorizon|0>(0)
  const [season, setSeason] = useState('Both')
  const [peakHorizon, setPeakHorizon] = useState<EDHorizon>(2)
  const scores: ProductRow[] = season !== 'Both' ? (dataset.seasonalScores ?? []).filter(r => r.target_season === season) : horizon === 0 ? dataset.overallScores ?? [] : (dataset.scores ?? []).filter(r => r.horizon === horizon)
  const cdc = sortWIS((horizon === 0 ? dataset.benchmarkCommon ?? [] : dataset.benchmarkByHorizon ?? []).filter(r => r.scope === 'PA' && r.season === '2025-26' && (horizon === 0 || r.horizon === horizon)))
  const consensus = cdc.find(r => r.model === `Project: ${CONSENSUS}`)
  const ensemble = cdc.find(r => r.model === 'FluSight-ensemble')
  const improvement = typeof consensus?.WIS === 'number' && typeof ensemble?.WIS === 'number' && ensemble.WIS > 0 ? 100*(1-consensus.WIS/ensemble.WIS) : null
  const analogs = (dataset.analogs ?? []).filter(r => r.origin_week_end === reference)
  const horizonSelect = <label className="field">Evaluation horizon<select value={horizon} onChange={e => { setHorizon(Number(e.target.value) as EDHorizon|0); setSeason('Both') }}><option value={0}>All horizons</option>{dataset.horizons.map(h => <option key={h} value={h}>{horizonLabel(h)}</option>)}</select></label>
  return <section id={classic ? 'track-record' : 'technical-details'} className="module">
    {classic ? <SectionHeading icon="table" title="Model Track Record">Review held-out forecast accuracy, surge performance and matched CDC benchmarks.</SectionHeading>
      : <SectionHeading icon="table" title="Technical details">Full evaluation tables for analysts. Scores are from held-out seasons; lower WIS is better.</SectionHeading>}
    <div className="panel evaluation">
      <div className="evaluation-top"><div className="segmented ed-tabs" role="group" aria-label="Evaluation view">{views.map(([id,label]) => <button key={id} aria-pressed={tab===id} onClick={() => {setTab(id); setRevealed('')}}>{label}</button>)}</div>
      {tab==='scores' && <div className="inline-fields">{horizonSelect}<label className="field">Test season<select value={season} onChange={e => {setSeason(e.target.value); setHorizon(0)}}><option value="Both">Both test seasons</option><option>2024-25</option><option>2025-26</option></select></label></div>}
      {tab==='cdc' && horizonSelect}</div>
      {tab==='scores' && <><div className="evaluation-scope"><strong>Pennsylvania</strong><span>{season==='Both' ? '2024–25 and 2025–26' : season} · held-out seasons · MMWR weeks 40–20</span><span>Sorted by WIS (lower is better)</span></div><WISChart rows={scores}/><ResultsTable rows={sortWIS(scores)} columns={scoreColumns} label="Held-out scores"/><div className="evaluation-notes"><p>Relative WIS uses the project naive baseline. Coverage is the observed fraction inside the stated prediction interval. MAE and RMSE are percentage points (pp).</p><p>These are retrospective evaluation results across completed seasons, not information available at every historical forecast origin.</p></div></>}
      {tab==='surges' && <><div className="ed-subpanel"><h3>Performance under different demand conditions</h3><p className="report-meta">Pennsylvania · both test seasons · all horizons · consensus</p><ResultsTable rows={(dataset.surgeScores ?? []).filter(r => r.scope==='PA' && r.model===CONSENSUS)} columns={[{key:'subset',label:'Condition',format:name},...scoreColumns.filter(c=>['MAE','RMSE','WIS','cov95','n'].includes(c.key))]} label="Surge scores"/><p className="report-meta">Surge: observed share at least 2% and weekly increase at least 0.5 pp. Peak subsets may overlap.</p></div><div className="ed-subpanel"><label className="field">Peak evaluation horizon<select value={peakHorizon} onChange={e=>setPeakHorizon(Number(e.target.value) as EDHorizon)}>{dataset.horizons.map(h=><option key={h} value={h}>{horizonLabel(h)}</option>)}</select></label><h3>Peak timing and height</h3><ResultsTable rows={(dataset.peakSummary ?? []).filter(r=>r.scope==='PA' && r.horizon===peakHorizon)} columns={[{key:'model',label:'Model',format:name},{key:'timing_bias',label:'Mean lag (weeks)'},{key:'timing_MAE',label:'Timing MAE (weeks)'},{key:'height_bias',label:'Height bias (pp)'},{key:'height_MAE',label:'Height MAE (pp)'},{key:'n',label:'N',format:v=>fmt(v,0)}]} label="Peak errors"/><p className="report-meta">Positive lag means a late predicted peak. Each fixed-horizon trajectory is compared to the observed dominant seasonal peak.</p><h3>Turning-point behavior</h3><ResultsTable rows={(dataset.turningPoints ?? []).filter(r=>r.scope==='PA' && r.horizon===peakHorizon)} columns={[{key:'model',label:'Model',format:name},{key:'directional_accuracy',label:'Direction accuracy',format:coverage},{key:'rising_bias',label:'Rising bias (pp)'},{key:'declining_bias',label:'Declining bias (pp)'},{key:'peak_lag_weeks',label:'Peak lag (weeks)'}]} label="Turning points"/></div><div className="ed-subpanel"><h3>Agreement and historical reliability</h3><ResultsTable rows={(dataset.reliability ?? []).filter(r=>r.horizon===peakHorizon)} columns={[{key:'agreement',label:'Agreement',format:name},{key:'mae',label:'Consensus MAE (pp)'},{key:'coverage95',label:'95% coverage',format:coverage},{key:'n',label:'N',format:v=>fmt(v,0)}]} label="Agreement reliability"/><p className="report-meta">Agreement is not a probability of correctness. Categories are defined using validation-season thresholds.</p></div></>}
      {tab==='cdc' && <><div className="evaluation-scope"><strong>Pennsylvania · 2025–26</strong><span>Identical in-season tasks · {cdc[0]?.n ?? '—'} per model</span><span>Relative WIS uses CDC baseline</span></div>{improvement!=null && <div className="ed-subpanel"><p className="notice">Consensus WIS is {Math.abs(improvement).toFixed(1)}% {improvement>=0?'lower':'higher'} than the CDC ensemble on this common sample.</p></div>}<WISChart rows={cdc}/><ResultsTable rows={cdc} columns={scoreColumns} label="CDC common-task leaderboard"/><div className="ed-subpanel"><h3>Pairwise comparisons (all horizons)</h3><ResultsTable rows={(dataset.benchmark ?? []).filter(r=>r.scope==='PA' && r.season==='2025-26' && r.window==='In-season')} columns={[{key:'model',label:'CDC model',format:name},{key:'ours_WIS',label:'Consensus WIS'},{key:'cdc_WIS',label:'CDC WIS'},{key:'ours/cdc WIS',label:'WIS ratio'},{key:'n',label:'N',format:v=>fmt(v,0)}]} label="Pairwise benchmarks"/><h3>Archive coverage</h3><ResultsTable rows={(dataset.benchmarkCoverage ?? []).filter(r=>r.model!=='Any inspected model')} columns={[{key:'model',label:'Model',format:name},{key:'season',label:'Season',format:name},{key:'reference_dates',label:'Submission dates',format:v=>fmt(v,0)},{key:'status',label:'Status',format:name}]} label="Archive coverage"/><p className="notice">Project backtests use final revised observations; CDC teams forecast in real time. This may favor our scores. Only inspected models are represented; this is not a ranking against every FluSight participant.</p></div></>}
      {tab==='cases' && <div className="ed-subpanel"><h3>Historical replay</h3><p className="report-meta">Retrospectively selected examples, not independent evidence. Case labels use hindsight.</p><div className="ed-case-buttons">{(dataset.cases ?? []).map(r=><button className="secondary" key={String(r.origin_week_end)} onClick={()=>{const date=String(r.origin_week_end); const h=Number(r.horizon) as EDHorizon; setRevealed(''); setCaseHorizon(h); onCase(date,h)}}>{displayDate(String(r.origin_week_end))} · {name(r.case)}</button>)}</div><div className="inline-fields"><label className="field">Forecast origin<select value={reference} onChange={e=>{setRevealed('');onReference(e.target.value)}}>{[...dataset.referenceDates].reverse().map(d=><option key={d} value={d}>{displayDate(d)}</option>)}</select></label><label className="field">Horizon<select value={caseHorizon} onChange={e=>{setRevealed('');setCaseHorizon(Number(e.target.value) as EDHorizon)}}>{dataset.horizons.map(h=><option key={h} value={h}>{horizonLabel(h)}</option>)}</select></label></div><p>Target week: {displayDate(targetWeek(reference,caseHorizon))}</p><button className="secondary" disabled={typeof actual!=='number'} onClick={()=>setRevealed(revealed===key?'':key)}>{revealed===key?'Hide actual outcome':'Reveal actual outcome'}</button><ResultsTable rows={selected.map(r=>({model:r.modelId,median:r.q50,interval:`${percentage(r.q025)} – ${percentage(r.q975)}`,actual:revealed===key && typeof actual==='number'?actual:null,error:revealed===key && typeof actual==='number'?r.q50-actual:null}))} columns={[{key:'model',label:'Model',format:name},{key:'median',label:'Median (%)'},{key:'interval',label:'95% interval',format:name},{key:'actual',label:'Actual (%)'},{key:'error',label:'Error (pp)'}]} label="Historical forecast case"/><h3>Similar prior periods</h3><ResultsTable rows={analogs} columns={[{key:'analog_origin',label:'Prior origin',format:v=>typeof v==='string'?displayDate(v):'—'},{key:'current_pct',label:'Origin share (%)'},{key:'four_week_max',label:'Next 4-week maximum (%)'},{key:'analog_mae',label:'MAE (pp)'},{key:'analog_coverage95',label:'95% coverage',format:coverage}]} label="Historical analogs"/><p className="report-meta">Analogs are precomputed for selected origins only; they use completed prior outcomes. All observations are revised historical data.</p></div>}
      {tab==='similar' && <div className="ed-subpanel"><h3>Similar past periods</h3><p className="report-meta">Forecast date {displayDate(reference)}. Past weeks with similar activity, recent change, time of year and model gap. Precomputed for the latest date and the three replay examples only.</p><ResultsTable rows={analogs} columns={[{key:'analog_origin',label:'Past week',format:v=>typeof v==='string'?displayDate(v):'—'},{key:'current_pct',label:'Share that week (%)'},{key:'four_week_max',label:'Highest in next 4 weeks (%)'},{key:'analog_mae',label:'MAE (pp)'},{key:'analog_coverage95',label:'95% coverage',format:coverage}]} label="Similar past periods"/><p className="report-meta">Context only, not a probability. Uses completed prior outcomes and revised historical data.</p></div>}
    </div>
  </section>
}
