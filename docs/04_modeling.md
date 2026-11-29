# Part 4: Modeling

**Notebook:** [notebooks/04_modeling.ipynb](../notebooks/04_modeling.ipynb) (runtime about 11 minutes)
**Input:** `data/processed/state_weekly.csv`, `data/processed/features.csv`
**Output:** `data/processed/forecasts.csv`

## Goal

Try several kinds of models, compare them fairly on one **validation season (2023-24)**, and pick the **top 3**. The test seasons (2024-25, 2025-26) are left untouched for Part 5.

## Steps

1. **Forecast setup.**
   - Every model forecasts 1–4 weeks ahead for all 52 locations, at every week from March 2023 to November 2026 (195 forecast weeks).
   - Each forecast uses only data available at the time.
   - Forecasts made before October 2023 aren't scored. They only build up past errors for the prediction intervals.
2. **Baselines.**
   - Naive: repeat last week, which is how the FluSight baseline works.
   - Seasonal naive: same week last year.
3. **ETS.** SES, Holt, and Holt damped, fitted on log flu separately for each location and re-fitted every week.
4. **ARIMA family.** ARIMA(1,1,0) and ARIMA(2,1,0), plus ARIMAX versions with holiday flags and/or Fourier seasonality. Parameters are re-estimated every 4 weeks and updated with new data in between.
5. **Machine learning, trained on all states at once.**
   - Ridge regression (tuned penalty) and LightGBM (3 tree settings, plus one model for all horizons vs one per horizon).
   - Both predict the change in log flu and are retrained every 4 weeks on data already observed.
6. **Prediction intervals.**
   - The same method for all models: add the quantiles of each model's past forecast errors (same horizon, all locations, only errors already observable) to the current forecast.
   - This gives FluSight's 23 quantiles.
7. **Scoring** on in-season weeks (MMWR 40–20) of 2023-24. Metrics: MAE, RMSE, **WIS** (FluSight's main score), relative WIS vs naive, and 50%/95% interval coverage.
8. **Ablation study:** remove neighbours / RSV / holidays, or add hospital admissions, and re-score.
9. **Select the top 3, build a consensus**, and save all forecasts.

## Validation results (2023-24, all 52 locations)

| Model | MAE | WIS | Relative WIS | 95% coverage |
|---|---|---|---|---|
| **Consensus (average of top 3)** | 0.637 | **0.418** | **0.68** | **0.95** |
| **Ridge** (alpha = 10,000) | 0.639 | 0.434 | 0.70 | 0.88 |
| **LightGBM** (small trees, one model per horizon) | 0.706 | 0.483 | 0.78 | 0.91 |
| **ARIMA(1,1,0)** | 0.851 | 0.571 | 0.93 | 0.91 |
| Naive (baseline) | 0.881 | 0.616 | 1.00 | 0.80 |
| ETS: SES (best ETS) | 0.883 | 0.618 | 1.00 | 0.80 |
| Seasonal naive | 1.924 | 1.313 | 2.13 | 0.77 |

Other models tried:

| Model | Relative WIS |
|---|---|
| ARIMAX(1,1,0) + holidays | 0.93 |
| ARIMA(2,1,0) | 0.98 |
| ARIMAX + Fourier | 0.98–0.99 (intervals far too wide) |
| Holt damped | 1.05 |
| Holt | 1.51 |
| LightGBM, one model for all horizons | 0.84 |
| Ridge with other penalties | 0.71–1.04 |

**Relative WIS by horizon** (1 / 2 / 3 / 4 weeks ahead):

| Model | 1 wk | 2 wk | 3 wk | 4 wk |
|---|---|---|---|---|
| Ridge | 0.72 | 0.70 | 0.70 | 0.71 |
| LightGBM | 0.94 | 0.89 | 0.78 | **0.68** |
| ARIMA(1,1,0) | 0.85 | 0.89 | 0.94 | 0.96 |

**Pennsylvania only:** ridge, LightGBM and the consensus essentially tie (relative WIS 0.69), all well ahead of ARIMA (0.94) and naive (1.00).

## Findings

- **Machine learning trained on all states wins.**
  - Ridge is about 30% better than the baseline, at every horizon.
  - LightGBM is the best single model 4 weeks ahead.
  - The penalty matters: alpha = 10,000 is best, and 100,000 collapses to the naive baseline.
- **ARIMA(1,1,0)** is the best classical model, matching the Part 3 ACF/PACF. Holiday terms, a second AR lag and Fourier seasonality didn't help.
- **ETS doesn't beat the baseline.** Holt overshoots after peaks. Damping helps only at 1 week ahead.
- **Seasonal naive is the worst** (2× the baseline error). Peaks move too much from year to year.
- **Ablation** (% worse WIS when an input group is removed):

| Change | Ridge | LightGBM |
|---|---|---|
| Without neighbours | +4.8% | +4.1% |
| Without RSV | +2.0% | +3.0% |
| Without holidays | +4.8% | +0.7% |
| With admissions added | −0.2% | +2.7% (worse) |

  Neighbouring states help both models most consistently. Holidays help ridge. RSV helps a little. Admissions don't help, which confirms Part 3.
- **What drives LightGBM:** the national weekly change (39% of importance), the time of year and the national level. That explains why ARIMA, which sees only one state, reacts later.
- **Weak spot: turning points.** In Pennsylvania 2023-24, all models were too low on the way up. At the peak, ARIMA overshot (7.6% forecast vs 2.7% actual) and ridge undershot (4.2% vs 5.1%). The models disagree most at the peak, which the dashboard can show as a warning.
- **Intervals:** individual models' 95% intervals are slightly too narrow in-season (88–93% coverage). The consensus is well calibrated (95%). Building intervals from in-season errors only didn't help consistently, so we kept the simple method.

## Decision: the top 3

| # | Model | Why |
|---|---|---|
| 1 | **Ridge** (all states, alpha = 10,000) | Best single model, steady across horizons |
| 2 | **LightGBM** (small trees, per horizon) | Best at 4 weeks ahead, non-linear |
| 3 | **ARIMA(1,1,0)** | Best classical model; uses only the state's own history |

- We picked **one model per family** rather than three ridge variants, so that model disagreement in the dashboard is meaningful.
- **Consensus = the average of the three models' quantiles.** It is recommended as the headline forecast: the most accurate and the best calibrated.

## Saved output

`data/processed/forecasts.csv` (about 59 MB, stored with Git LFS):
- 283,920 rows, one per model × location × forecast week × horizon.
- 23 quantile columns (% of ED visits), plus the actual value when it's known.
- Models: Ridge, LightGBM, ARIMA(1,1,0), the consensus, Naive, Seasonal naive, ETS: SES.
- Covers the validation, test and live 2026-27 weeks.

## Caveats

- About 20 variants were compared on one season, so validation scores are slightly optimistic. Part 5 scores the chosen models on two unseen seasons.
- Backtests use final, revised data (see Part 2).

## Next: Part 5
- Backtest on 2024-25 and 2025-26: overall, by horizon, during surges, and at peaks.
- Compare with the CDC FluSight models and ensemble on the same ED target.
- Competitive notes on Epistorm.
