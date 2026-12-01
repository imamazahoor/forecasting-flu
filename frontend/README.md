# Flu Capacity Planner

Pennsylvania influenza ED visit-share forecasting and hospital planning prototype. The dashboard uses the project’s Ridge, LightGBM, ARIMA and consensus forecasts, not the original admissions forecasting demo.

## Run locally

Apply stages 1, 2–3 and the final patch to `frontend/`. Use Node.js 24+ and run from `frontend/`:

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. The prepared `public/data/pennsylvania-ed.json` from Stage 1 is sufficient for the application. Python and Jupyter do not need to run in the background.

## Refresh data

Keep the Python pipeline at the repository root, outside `frontend/`:

```text
data/processed/   # state_weekly.csv, forecasts.csv, features.csv
data/results/     # backtest_*.csv, benchmark_*.csv, benchmark_provenance.json
data/scenarios/   # product_*.csv
notebooks/
docs/
frontend/
  scripts/prepare_product_data.py
  public/data/pennsylvania-ed.json
  public/data/public-health-updates.json
```

After running the relevant notebooks, activate the repository Python environment and execute `npm run data:product` from `frontend/`. The converter reads the three repository data directories. The deployed site needs only prepared JSON, not raw CSVs or model code.

## Dashboard

- Forecast Comparison: 1–4 week ED share predictions, 95% intervals, disagreement and planning insights.
- Model Track Record: held-out 2024–25 and 2025–26 scores, peak and surge analyses, matched CDC ED benchmark and historical replay.
- News & Surveillance: selected-week ED share and separate NHSN admission counts, eight-week trends, curated national reports and official links.
- Hospital Scenario: quantile-based demand scenarios using hospital-entered ED volume, admission assumptions and review threshold; illustrative economic savings.

The shared forecast origin controls date-dependent panels. Aggregate evaluation remains retrospective. Future observed outcomes in the forecast chart are hidden until revealed. Historical data may have been revised; original release availability is not verified. CDC comparisons are retrospective vs real-time submissions. Hospital estimates assume statewide share applies locally and are not validated hospital-level forecasts.

The news collection is a static archive of 30 reports published November 6, 2025–May 29, 2026, inherited from the original frontend. Reports are filtered by publication date; the app does not fetch live news. Update the JSON only after verifying official report pages, publication dates and summaries. Imputed admissions are omitted from observed surveillance; missing weeks remain missing. ED changes are percentage points, not relative percent changes.

## Validate and deploy

```sh
npm test
npm run build
npm run preview
```

Host `dist/` after a successful build. The legacy admissions files, helpers and tests remain for compatibility and reproducibility but are not reachable through dashboard navigation.
