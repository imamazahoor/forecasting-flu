# FluCue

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

Built for a hospital capacity planner deciding each week whether to move the staffing and bed review up.

- This week: three questions in order. What's coming (headline sentence, Rising/Stable/Falling, 12 observed + 4 forecast weeks with one range), How sure are we (model agreement and why it matters), What does it mean for my ER (Low/Middle/High/Stress visit counts, threshold check, recommendation).
- Can I trust this?: track record in plain words, historical replay, definitions of the measures.
- Latest updates: curated public health reports and Pennsylvania surveillance.
- More ▾ → Original dashboard: the earlier four-section page (Forecast Comparison, Model Track Record, News & Surveillance, Hospital Scenario) in `src/classic/`, with its own scoped stylesheet. Old links such as `#forecast` or `#scenario` still open it.
- Technical details: full score tables, surge and peak analyses, matched CDC benchmark, similar past periods, illustrative economic example.

Type is Public Sans, self-hosted through `@fontsource/public-sans` (OFL licence), so no font requests leave the site. Layout follows public-service design patterns: a direct answer to the planner's question, numbered step sections, status tags and warning text, and a high-visibility focus style.

Sentence and label logic lives in `src/summary.ts` (tested in `tests/summary.test.ts`); scenario maths stays in `src/scenario.ts`.

The shared forecast origin controls date-dependent panels. Aggregate evaluation remains retrospective. Future observed outcomes in the forecast chart are hidden until revealed. Historical data may have been revised; original release availability is not verified. CDC comparisons are retrospective vs real-time submissions. Hospital estimates assume statewide share applies locally and are not validated hospital-level forecasts.

The news collection is a static archive of 30 reports published November 6, 2025–May 29, 2026, inherited from the original frontend. Reports are filtered by publication date; the app does not fetch live news. Update the JSON only after verifying official report pages, publication dates and summaries. Imputed admissions are omitted from observed surveillance; missing weeks remain missing. ED changes are percentage points, not relative percent changes.

## Validate and deploy

```sh
npm test
npm run build
npm run preview
```

Host `dist/` after a successful build. The schema 1 admissions data, `scores.ts`, `surveillance.ts` admissions helpers and their tests remain for reproducibility; the old admissions UI components were removed.
