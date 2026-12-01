# Part 6: Scenarios and product insights

**Notebook:** [notebooks/06_scenarios_and_product_insights.ipynb](../notebooks/06_scenarios_and_product_insights.ipynb)
**Input:** `data/processed/forecasts.csv`, `data/processed/state_weekly.csv`
**Output:** `data/scenarios/product_*.csv` (10 tables)

## Goal

Translate the Part 4 forecasts and Part 5 backtesting findings into a weekly decision-support workflow for hospital ED operations teams. Keep the three selected models and consensus fixed. Pennsylvania is the MVP example; the forecast exports cover all 52 locations. No new model fitting or tuning.

## Steps

1. **Setup.** Use the latest origin with all four horizons and all selected models available. Preserve location codes and calendar-exact weekly dates. Bound forecast quantiles to 0–100% for product use only.
2. **Current outlook.** Plot 12 observed weeks, four forecast weeks, individual medians, consensus and 50%/95% intervals. Classify the change from the origin using an illustrative ±0.25 pp stable band.
3. **Disagreement.** Range of the three model medians. Estimate location/horizon-specific 25th and 75th percentile thresholds using 2023-24 validation targets in MMWR weeks 40–20. Classify low, typical and high disagreement. Separately flag wide 95% intervals using the validation 75th percentile. Do not tune thresholds on test outcomes.
4. **Historical context.** Reuse the Part 5A surge definition (actual share ≥2%, weekly increase ≥0.5 pp). Calculate historical MAE and coverage; retrieve three non-overlapping analogs using standardized current activity, recent changes, circular week-of-year features and two-week model spread. Only include analog episodes with all four subsequent weeks observed by the query origin.
5. **Hospital scenarios.** Convert four consensus quantiles into patient counts using user-supplied weekly ED volume. Optional local comparison and admission rate. Approximate the probability of strictly exceeding a planning threshold from the 23 quantiles, using bounds outside the quantile range.
6. **Operational insights.** Generate transparent planning suggestions from trend, disagreement, interval width and user-defined demand thresholds.
7. **Economic hypothesis.** Sensitivity analysis for the overtime premium that could be avoided if overtime hours can be replaced with regular scheduled hours.
8. **Historical replay.** Select three illustrative PA cases from the held-out seasons. Reconstruct the forecast view, historical context and hospital scenarios before revealing outcomes.
9. **Export.** Save product tables and validate forecast keys and analog date cutoffs.

## Current outlook (PA, origin 2026-11-21)

The latest observed share in the supplied snapshot is **2.17%**. The forecast is increasing relative to the origin at each horizon.

| Weeks ahead | Target week ending | Consensus median | 95% interval | Model spread (pp) | Agreement |
|---|---|---:|---|---:|---|
| 1 | 2026-11-28 | 2.79% | 1.69–4.75% | 0.566 | High disagreement |
| 2 | 2026-12-05 | 3.22% | 1.57–7.43% | 1.122 | High disagreement |
| 3 | 2026-12-12 | 3.30% | 1.24–10.14% | 1.749 | High disagreement |
| 4 | 2026-12-19 | 3.35% | 0.95–13.47% | 1.939 | High disagreement |

The interval grows substantially with horizon, and all four spreads exceed their PA validation-season 75th percentiles. These are saved forecasts, not a freshly retrieved live surveillance feed.

## Findings

- **Disagreement is useful context.** In PA held-out two-week forecasts, the validation-defined low, typical and high disagreement groups have MAE of 0.067, 0.432 and 1.482 pp, respectively (24, 26 and 17 tasks). This differs from Part 5A's quartile analysis because the thresholds are fixed using validation data. The association is descriptive, not a calibrated warning probability.
- **Surges need extra caution.** Part 5A reports that pooled consensus 95% coverage falls from 95.7% in non-surge weeks to 83.1% in surge weeks. The product calculates historical summaries as of the chosen origin, rather than displaying future performance during a replay.
- **Similar periods can lead to different outcomes.** The three PA analogs for the latest origin start on 2023-12-09, 2025-12-06 and 2024-12-21. Their following four-week maximum shares are 5.14%, 6.92% and 4.49%. These are contextual examples, not a forecast distribution.
- **Uncertainty changes planning.** The example hospital reaches a 100-visit threshold in the two-week stress scenario and the four-week high scenario, despite the median remaining below that threshold at all horizons.

## Hospital demand scenario

Illustrative hospital inputs: 1,500 expected weekly total ED visits, 35 current local flu visits, 15% admission assumption, 100 weekly flu visits as a review threshold. These are hypothetical, not hospital records.

`Estimated flu visits = expected total ED visits × forecast flu share / 100`

| Weeks ahead | Low (q0.10) | Median (q0.50) | High (q0.90) | Stress (q0.975) |
|---|---:|---:|---:|---:|
| 1 | 31 | 42 | 57 | 71 |
| 2 | 31 | 48 | 78 | 111 |
| 3 | 28 | 50 | 95 | 152 |
| 4 | 25 | 50 | 114 | 202 |

Counts rounded for display. Threshold comparisons use unrounded values. The median is the middle predictive quantile, not the statistical mean. Optional admissions = estimated flu visits × assumed admission rate, not a separate admission forecast or a bed occupancy estimate.

## Historical cases (PA)

| Example | Origin | Two-week target | Spread (pp) | Absolute error (pp) |
|---|---|---|---:|---:|
| High disagreement before surge | 2025-01-25 | 2025-02-08 | 3.148 | 1.790 |
| Low disagreement, low error | 2025-10-11 | 2025-10-25 | 0.030 | 0.002 |
| Near peak, large error | 2025-12-27 | 2026-01-10 | 9.230 | 4.262 |

**Recommended pitch example: January 25, 2025.** The two-week median predicts 6.34% versus an actual 8.13%. The high scenario (10.59%) corresponds to about 159 visits for the example hospital, compared with 95 in the median scenario. It crosses the illustrative 100-visit review threshold. The example demonstrates why a planner might review a contingency scenario even when the median does not trigger review. It does not establish that hospital visits actually reached those levels or that the product changed a decision.

## Economic value hypothesis

If earlier planning allows 80 overtime hours to be replaced by regular hours per event, a $25 hourly premium implies $2,000 in potential savings per event and $8,000 across four events. The notebook varies the hours shifted. All inputs are illustrative; savings, customer willingness to pay and feasibility require hospital validation.

## Decision: MVP workflow

| User question | Product feature |
|---|---|
| What's expected? | Four-week outlook and recent observations |
| How uncertain is it? | Individual models, agreement and predictive intervals |
| Has this happened before? | Historical surge performance and analogs |
| What does it mean for my hospital? | Conditional demand scenarios |
| What should I consider? | Rule-based planning suggestions |

Keep consensus as the originally selected headline forecast and show LightGBM's superior held-out WIS transparently. No model change based on test outcomes. The product does not depend on demonstrating superiority to CDC FluSight; report Part 5B benchmarks separately when available.

## Saved output

All files are created in `data/processed/` when the notebook runs. Preserve `location` as a string when reading them. Forecast-level joins use `location`, `origin_week_end`, `horizon`, `target_week_end`.

| File | Contents |
|---|---|
| `product_forecasts.csv` | All complete forecast origins, medians and 23 consensus quantiles |
| `product_disagreement.csv` | Spread, interval width, thresholds and flags |
| `product_scenarios.csv` | Four scenario shares per forecast task, long format |
| `product_insights.csv` | State-level planning messages, before hospital inputs |
| `product_historical_analogs.csv` | Analog matches for latest origin per location and PA cases |
| `product_case_studies.csv` | Three retrospective PA examples |
| `product_history.csv` | Observed weekly activity |
| `product_outcomes.csv` | Realized target outcomes, errors and coverage for replay reveals |
| `product_reliability.csv` | Full held-out summaries by location, horizon and agreement |
| `product_economic_examples.csv` | Illustrative staffing-premium sensitivity |

Compute local patient volumes and hospital threshold messages inside the app from user inputs. In historical mode, filter history and reliability inputs to the chosen origin (outcomes must have target dates ≤ origin). The full held-out reliability table is not safe for early historical replays. Reveal subsequent outcomes separately. For other analog query dates, use the notebook function or precompute additional matches.

## Caveats

- State-level ED shares are not hospital-level volumes. The scenario assumes a fixed, supplied total volume and that statewide flu share is representative locally. Admission rates and planning thresholds must be supplied or validated by the hospital.
- The selected-model snapshot contains 101 forecast rows with quantiles outside the physical 0–100% range. The notebook clips these for product use and descriptive analysis; original forecasts and Part 5 scores are unchanged. This is not recalibration.
- Thresholds, similarity features, scenario quantiles and economic assumptions are design choices. Disagreement is not confidence, and historical analogs are not probabilities. Interpolated exceedance estimates are approximate marginal probabilities, not joint four-week risk.
- Replays use revised data and dates as a proxy for availability; historical publication delays and revisions are not reproduced. Examples selected retrospectively are demonstrations, not independent tests.
- No clinical advice, automated staffing allocation, bed occupancy prediction or measured financial benefit is claimed.

## Next: MVP dashboard

Implement the five-step workflow with the exported data. Keep Pennsylvania as the default and add other locations via the location filter. Show the forecast origin prominently, allow historical replay, and compute hospital scenarios interactively. No model retraining is required to serve the saved forecasts.
