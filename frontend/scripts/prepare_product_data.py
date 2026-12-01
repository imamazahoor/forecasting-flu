"""Build the Pennsylvania ED dashboard payload from notebook outputs.
Place in forecasting-flu/frontend/scripts/ and run with Python 3.10+.
"""
import csv
import json
import math
from collections import defaultdict
from datetime import date, timedelta
from pathlib import Path
import argparse

CONSENSUS = 'Ensemble (average of top 3)'
MODELS = [CONSENSUS, 'Ridge', 'LightGBM', 'ARIMA(1,1,0)']
QUANTILES = [0.01, 0.025] + [i/100 for i in range(5, 100, 5)] + [0.975, 0.99]
QCOLS = [f'q{q}' for q in QUANTILES]

def read(path):
    with path.open(encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f))

def num(value):
    if value is None or str(value).strip().lower() in ('', 'nan', 'na', 'null'): return None
    v = float(value)
    if not math.isfinite(v): raise ValueError(f'Nonfinite number: {value}')
    return v

def clean(value):
    if value.strip().lower() in ('', 'nan', 'na', 'null'): return None
    if value.lower() in ('true', 'false'): return value.lower() == 'true'
    try: return num(value)
    except ValueError: return value

def optional(data, name, pa=False):
    path = data / f'{name}.csv'
    if not path.exists():
        print(f'Optional output unavailable: {name}.csv')
        return None
    rows = read(path)
    if pa: rows = [r for r in rows if r.get('location') == '42']
    return [{k: (v if k in ('location','model','target_season','origin_season','season','scope','window') else clean(v)) for k,v in r.items()} for r in rows]

def main(data, results, scenarios, output):
    actuals = []
    for r in read(data/'state_weekly.csv'):
        if r['location'] != '42': continue
        actuals.append(dict(date=r['week_end'], fluPct=num(r['flu_pct']), admissions=num(r['flu_admissions']), weeklyRate=num(r['flu_admissions_rate']), admissionsImputed=r['admissions_imputed'].lower()=='true'))
    actuals.sort(key=lambda r:r['date'])
    assert len({r['date'] for r in actuals}) == len(actuals)
    forecasts=[]; keys=set(); origins=defaultdict(set)
    for r in read(data/'forecasts.csv'):
        if r['location'] != '42' or r['model'] not in MODELS: continue
        q=[num(r[c]) for c in QCOLS]
        if any(v is None for v in q): continue
        if any(a>b+1e-8 for a,b in zip(q,q[1:])): raise ValueError('Crossing quantiles')
        h=int(r['horizon']); origin=r['origin_week_end']; target=r['target_week_end']
        assert h in range(1,5) and date.fromisoformat(origin)+timedelta(weeks=h)==date.fromisoformat(target)
        key=(r['model'],origin,h)
        assert key not in keys
        keys.add(key); origins[origin].add((r['model'],h))
        bounded=[min(100,max(0,v)) for v in q]
        quantiles=dict(zip(QCOLS,bounded))
        forecasts.append(dict(modelId=r['model'],referenceDate=origin,targetEndDate=target,horizon=h,targetSeason=r['target_season'],q025=quantiles['q0.025'],q10=quantiles['q0.1'],q25=quantiles['q0.25'],q50=quantiles['q0.5'],q75=quantiles['q0.75'],q90=quantiles['q0.9'],q975=quantiles['q0.975'],quantiles=quantiles))
    dates=sorted(o for o, pairs in origins.items() if len(pairs)==16)
    if not dates: raise ValueError('No complete four-model forecast origins')
    forecasts=[r for r in forecasts if r['referenceDate'] in dates]
    names={'scores':('backtest_pa_by_horizon',False),'overallScores':('backtest_pa',False),'peakSummary':('backtest_peak_summary',False),'turningPoints':('backtest_turning_points',False),'surgeScores':('backtest_stress',False),'benchmark':('benchmark_pairwise',False),'benchmarkCoverage':('benchmark_archive_coverage',False),'productForecasts':('product_forecasts',True),'disagreement':('product_disagreement',True),'scenarios':('product_scenarios',True),'insights':('product_insights',True),'analogs':('product_historical_analogs',True),'cases':('product_case_studies',True),'outcomes':('product_outcomes',True),'reliability':('product_reliability',True),'economics':('product_economic_examples',False)}
    names.update({
        'seasonalScores': ('backtest_pa_season', False),
        'disagreementScores': ('backtest_disagreement', False),
        'peakErrors': ('backtest_peak_errors', True),
        'peakPhase': ('backtest_peak_phase', False),
        'benchmarkCommon': ('benchmark_common', False),
        'benchmarkByHorizon': ('benchmark_common_horizon', False),
        'productHistory': ('product_history', True),
    })
    extras={k:optional(scenarios if n.startswith('product_') else results,n,pa) for k,(n,pa) in names.items()}
    provenance=results/'benchmark_provenance.json'
    extras['benchmarkProvenance']=json.loads(provenance.read_text(encoding='utf-8-sig')) if provenance.exists() else None
    for k,v in extras.items():
        print(f'{k}: {len(v) if isinstance(v,list) else "available" if v is not None else "missing"}')
    payload=dict(schemaVersion=2,location='42',locationName='Pennsylvania',season='Multiple seasons',target='flu ED visit share (%)',models=MODELS,referenceDates=dates,horizons=[1,2,3,4],forecasts=forecasts,actuals=actuals,source=dict(hub='Project forecasts / CDC NSSP and NHSN',forecastCsv='data/processed/forecasts.csv',actualCsv='data/processed/state_weekly.csv',upstreamForecast='Project notebook 04',upstreamActual='CDC surveillance, revised historical observations',actualSnapshotAsOf=None,latestObservedTargetWeek=max(r['date'] for r in actuals if r['fluPct'] is not None)),**extras)
    output.parent.mkdir(parents=True,exist_ok=True)
    output.write_text(json.dumps(payload,allow_nan=False,separators=(',',':'))+'\n',encoding='utf-8')
    print(f'{output}: {len(dates)} origins, {len(forecasts)} forecasts, {len(actuals)} actual weeks')

if __name__=='__main__':
    root=Path(__file__).resolve().parents[2]
    parser=argparse.ArgumentParser()
    parser.add_argument('--data',type=Path,default=root/'data/processed')
    parser.add_argument('--results',type=Path,default=root/'data/results')
    parser.add_argument('--scenarios',type=Path,default=root/'data/scenarios')
    parser.add_argument('--output',type=Path,default=root/'frontend/public/data/pennsylvania-ed.json')
    args=parser.parse_args(); main(args.data,args.results,args.scenarios,args.output)
