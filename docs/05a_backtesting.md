# Part 5A: Backtesting

**Notebook:** [notebooks/05a_backtesting.ipynb](../notebooks/05a_backtesting.ipynb)
**Input:** `data/processed/forecasts.csv`, `data/processed/state_weekly.csv`
**Output:** `data/results/backtest_*.csv` (10 summary tables)

## Goal

Score the fixed top 3 and their consensus on the two held-out seasons (2024-25, 2025-26). No new model selection or tuning.

## Steps

1. **Backtest setup.** 2022-23 is initial training, 2023-24 is validation, 2024-25 and 2025-26 are test. Reuse the rolling-origin, expanding-window forecasts generated in Part 4. Earlier observed test weeks may enter subsequent fits, but model settings stay fixed.
2. **Overall scoring.** MAE, RMSE, WIS, relative WIS vs naive, 50% and 95% coverage, interval width and signed median bias. Main window: target MMWR 40–20. Also score all weeks, each season and PA separately.
3. **Horizon scoring.** Compare 1–4 weeks ahead, across all locations and PA.
4. **Stress tests.** A surge is an actual flu share ≥2% and an increase ≥0.5 percentage points from the previous week. A peak is the first maximum within each location/season's scoring window. Score the exact peak, ±2 weeks, and before/after peak. These labels are retrospective, not model inputs.
5. **PA forecast plots.** Show the three models, consensus, actuals and consensus 95% band at each horizon.
6. **Model disagreement.** Range of the three medians, grouped into quartiles within each scope and horizon. Check whether larger spread is associated with larger consensus error.
7. **Save** the summary tables for the dashboard and pitch.

## Test results (2024-25 and 2025-26, all 52 locations)

13,936 matched in-season tasks per model (268 for PA). Lower WIS is better; scores are in percentage points.

| Model | MAE | RMSE | WIS | Relative WIS | 50% coverage | 95% coverage |
|---|---:|---:|---:|---:|---:|---:|
| LightGBM | 0.681 | 1.319 | 0.443 | 0.536 | 0.485 | 0.962 |
| Consensus | 0.849 | 1.635 | 0.564 | 0.682 | 0.455 | 0.941 |
| Ridge | 0.856 | 1.679 | 0.580 | 0.702 | 0.421 | 0.913 |
| ARIMA(1,1,0) | 1.209 | 2.447 | 0.824 | 0.997 | 0.373 | 0.887 |
| Naive | 1.190 | 2.034 | 0.827 | 1.000 | 0.306 | 0.858 |
| ETS: SES | 1.191 | 2.036 | 0.828 | 1.001 | 0.306 | 0.858 |
| Seasonal naive | 1.307 | 2.257 | 1.105 | 1.336 | 0.584 | 0.994 |

**Relative WIS by horizon:**

| Model | 1 wk | 2 wk | 3 wk | 4 wk |
|---|---:|---:|---:|---:|
| LightGBM | 0.613 | 0.596 | 0.524 | 0.487 |
| Consensus | 0.676 | 0.695 | 0.690 | 0.671 |

## Findings

- **LightGBM wins on the held-out seasons.** Its pooled WIS is 46.4% below naive. Consensus remains 31.8% below naive and its 95% interval coverage is 94.1%.
- **Both seasons show skill:** consensus relative WIS is 0.678 in 2024-25 and 0.688 in 2025-26; LightGBM is 0.598 and 0.467 respectively.
- **Pennsylvania:** LightGBM relative WIS 0.453; consensus 0.617; ridge 0.629; ARIMA 0.983. Consensus coverage is 97.8%.
- **Surges remain difficult.** Across all locations, consensus WIS increases from 0.413 outside surges to 1.574 during surges; coverage drops from 95.7% to 83.1%. At exact peaks, consensus median bias averages −3.527 percentage points.
- **Disagreement is associated with error.** In PA at two weeks ahead, mean consensus absolute error rises from 0.046 in the lowest spread quartile to 1.482 in the highest. This is descriptive evidence for displaying model disagreement, not a validated alert threshold.

## Peak timing, height and turning-point performance

For each location, test season, model and fixed horizon, compare the first maximum of the rolling median trajectory with the actual seasonal maximum on the same complete in-season dates. Timing is predicted minus observed date in weeks; height is predicted maximum minus actual maximum in percentage points. This differs from bias evaluated only at the actual peak. Directional accuracy compares consecutive weekly changes within ±2 weeks of the observed peak. Signed peak timing is the dominant seasonal turning-point lag, not a live detection delay.

All 2,912 model/location/season/horizon trajectories have complete coverage. Consensus results across all locations:

| Horizon | Mean signed lag (weeks) | Timing MAE (weeks) | Height MAE (pp) | Directional accuracy |
|---|---:|---:|---:|---:|
| 1 | 0.53 | 1.05 | 0.44 | 78.1% |
| 2 | 1.48 | 1.81 | 0.64 | 53.5% |
| 3 | 2.14 | 2.55 | 0.97 | 46.9% |
| 4 | 2.86 | 3.20 | 1.51 | 59.2% |

The consensus tends to lag the observed peak, especially at longer horizons. In PA, average signed lag increases from 1 week at horizon 1 to 3.5 weeks at horizon 4 (only two seasons). This supports showing alternative trajectories and uncertainty rather than treating the median peak date as a reliable staffing deadline. A positive predicted maximum height bias can coexist with negative bias on the actual peak date because the maxima occur at different dates.

New outputs: `backtest_peak_errors.csv`, `backtest_peak_summary.csv`, `backtest_turning_points.csv`.

## Decision

Keep the Part 4 models and consensus fixed for evaluation. Report LightGBM's stronger held-out results rather than retrospectively changing the selected headline forecast. Any deployment change informed by these results needs a new independent evaluation.

## Caveats

- Uses revised historical data and the fixed Part 4 forecasts; does not independently regenerate or audit all model fits.
- Part 3 preprocessing decisions used broader historical analysis, so these are held-out model-selection seasons, not completely untouched by all exploratory decisions.
- Surge thresholds and peak window are analytical choices, not established clinical standards. PA has just 8 exact-peak tasks (two peak weeks × four horizons).
- Repeated horizons and nearby locations are correlated. No independent-sample significance claims.

## Next: Part 5B

Compare against archived CDC FluSight submissions on the same ED target, dates, locations and horizons.
