export type OccupancyInputs = {
  staffedBeds: number
  occupiedBeds: number
  averageStayDays: number
  expectedDischarges: number
  otherAdmissions: number
  minimumFreeBeds: number
}

// Reserved contract for a future validated occupancy calculation.
export type OccupancyResult =
  | { status: 'pending' }
  | { status: 'calculated'; targetEndDate: string; occupiedBeds: number; freeBeds: number }

export type ScenarioResult = {
  modelId: string
  referenceDate: string
  targetEndDate: string
  bound: 'low' | 'central' | 'high'
  regionalAdmissions: number
  sharePercent: number
  weeklyFluAdmissions: number
  occupancy: OccupancyResult
}

// ED demand scenarios: shares and admission rates use percentage units.
import type { EDForecast, ProductScenario } from './data'
export type EDInputs = { weeklyED: number; currentFluVisits: number; admissionRate: number; reviewThreshold: number }
export type EDScenario = { name: string; share: number; visits: number; change: number; admissions: number; reached: boolean }
export function calculateEDScenarios(forecast: EDForecast, inputs: EDInputs, exported: ProductScenario[] = []): EDScenario[] {
  const { weeklyED, currentFluVisits, admissionRate, reviewThreshold } = inputs
  if (!Object.values(inputs).every(Number.isFinite) || !Number.isInteger(weeklyED) || weeklyED<=0 || !Number.isInteger(currentFluVisits) || currentFluVisits<0 || currentFluVisits>weeklyED || admissionRate<0 || admissionRate>100 || !Number.isInteger(reviewThreshold) || reviewThreshold<=0) throw new Error('Enter valid whole-number visit counts, a positive ED volume and threshold, and an admission rate from 0–100%.')
  const definitions = [['Low','q0.1',forecast.q10],['Median','q0.5',forecast.q50],['High','q0.9',forecast.q90],['Stress','q0.975',forecast.q975]] as const
  return definitions.map(([name,q,fallback])=>{
    const share = exported.find(r=>r.quantile===q)?.flu_share_pct ?? fallback
    if (!Number.isFinite(share) || share<0 || share>100) throw new Error('Invalid forecast share.')
    const visits = weeklyED*share/100
    return {name,share,visits,change:visits-currentFluVisits,admissions:visits*admissionRate/100,reached:visits>=reviewThreshold}
  })
}
export function planningInsight(rows: EDScenario[]): string {
  if(rows.find(r=>r.name==='Median')?.reached) return 'Median demand reaches your planning threshold. Prioritize an operational review.'
  if(rows.find(r=>r.name==='High')?.reached) return 'High demand reaches your planning threshold. Consider an earlier capacity review.'
  if(rows.find(r=>r.name==='Stress')?.reached) return 'The stress scenario reaches your planning threshold. Review contingency planning options.'
  return 'All four scenarios remain below your planning threshold. Continue routine monitoring.'
}
// Approximate P(share > threshold), interpolating only between known quantiles.
// Outside the quantile range report a bound rather than extrapolating a tail.
export function exceedance(forecast: EDForecast, thresholdShare: number): string {
  if (!Number.isFinite(thresholdShare)) return 'Unavailable'
  if(thresholdShare>=100) return '0%'
  if(thresholdShare<0) return '100%'
  const q = Object.entries(forecast.quantiles).map(([key,value])=>({p:Number(key.slice(1)),value})).filter(x=>Number.isFinite(x.p)&&Number.isFinite(x.value)&&x.p>0&&x.p<1).sort((a,b)=>a.p-b.p)
  if(q.length<2 || q.some((x,i)=>i>0&&x.value<q[i-1].value)) return 'Unavailable'
  if(thresholdShare<q[0].value) return `≥${((1-q[0].p)*100).toFixed(1)}%`
  if(thresholdShare>=q[q.length-1].value) return `≤${((1-q[q.length-1].p)*100).toFixed(1)}%`
  const i=q.findIndex(x=>x.value>thresholdShare), a=q[i-1], b=q[i]
  const p=a.p+(b.p-a.p)*(thresholdShare-a.value)/(b.value-a.value)
  return `≈${((1-p)*100).toFixed(1)}%`
}
