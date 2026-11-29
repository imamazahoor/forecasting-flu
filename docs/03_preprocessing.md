# Part 3: Preprocessing

**Notebook:** [notebooks/03_preprocessing.ipynb](../notebooks/03_preprocessing.ipynb)
**Input:** `data/processed/state_weekly.csv` (from Part 2)
**Output:** `data/processed/features.csv`

## Goal

Get the data ready for modeling:
- pick a transform,
- check stationarity,
- read the autocorrelation plots,
- find which other series actually help,
- fix the backtest rules,
- build the feature table.

## Steps and findings

### 1. Transform: `y = log(flu_pct + 0.05)`
- Flu grows by percentages, so a log scale turns surges into steady steps and keeps forecasts positive.
- There are exact zeros, so we add a small offset. We tested offsets from 0.01 to 0.5 and picked the one that makes week-to-week noise most similar across low and high flu levels.

| Offset | Spread of weekly changes (largest ÷ smallest across flu levels) |
|---|---|
| 0.01 | 1.57 |
| **0.05** | **1.35 (most even)** |
| 0.1 | 1.84 |
| 0.25 | 3.19 |
| 0.5 | 5.32 |

- To convert back: `flu_pct = exp(y) − 0.05`.

### 2. Stationarity (ADF + KPSS)
| Version (PA) | ADF p | KPSS p | Verdict |
|---|---|---|---|
| Raw | 0.000 | ≥ 0.10 | stationary |
| Log | 0.000 | ≥ 0.10 | stationary |
| Log, differenced | 0.000 | ≥ 0.10 | stationary |
| Log, seasonally differenced | 0.001 | ≥ 0.10 | stationary |

- **All 52 series are stationary by both tests**, even before differencing. Flu returns to the same summer baseline every year, so it has no unit root.
- But within a season it is very persistent, and the tests have little power with only 4 seasons. **We'll try both d = 0 and d = 1 in ARIMA** and let the backtest decide.
- **No seasonal differencing:** it would cost a year of our 4, and peaks shift by weeks. We'll use **Fourier terms** (sine and cosine of week of year) for the yearly cycle instead.

### 3. Autocorrelation (PA)
| | Lag 1 | Lag 2 | Lag 4 | Lag 52 |
|---|---|---|---|---|
| ACF, log level | 0.98 | 0.93 | 0.79 | 0.62 |
| PACF, log level | 0.98 | **−0.68** | −0.06 | — |
| ACF, weekly change | 0.66 | 0.53 | 0.36 | 0.40 |
| PACF, weekly change | **0.66** | 0.18 | 0.03 | — |

- **Levels look like an AR(2):** momentum, then a turnaround.
- **Weekly changes have one big PACF spike at lag 1** (plus a small one at lag 2), so ARIMA(1,1,0) or (2,1,0).
- The yearly echo is real (0.62) but weaker than short-term memory. **Recent weeks matter most.**
- **ARIMA candidates for Part 4:** (1,1,0), (2,1,0), (2,0,0) + Fourier terms, and nearby orders chosen by AIC.

### 4. Which other series help? (weekly changes, all 51 states)
We used differenced series so that "both rise every winter" doesn't count as a relationship. Two checks: cross-correlation and Granger causality tests run for each state.

| Series | Granger significant (share of states) | Decision |
|---|---|---|
| Regional neighbours (other states in the same HHS region) | 98% | **Use** |
| National flu | 98% | **Use** |
| RSV % | 82% | **Candidate** (confirm in Part 4) |
| Hospital admissions → ED | 25% | Don't use for ED |
| COVID % | 16% | Don't use |
| *Reverse:* ED → hospital admissions | **100%** | Product insight |

**Key insight: ED flu visits lead hospital admissions.** Admissions don't improve an ED forecast, but ED visits predict admissions in every state. PA's admissions change correlates 0.55 with the ED change a week before, and only 0.41 the other way round. So our ED forecast doubles as an **early warning for bed demand**, a strong selling point for the dashboard.

Caveat: Granger tests are in-sample screening only. The backtest has the final say.

### 5. Backtest design
- **Timing matches CDC FluSight:** on a midweek planning day, the latest data covers the week ending the previous Saturday (the "origin"). We forecast 1–4 weeks after the origin, which is FluSight horizons 0–3.
- **Rolling origin, expanding window:** at each origin, models only see data up to that week. The only future information allowed is the calendar (holidays, week of year).
- **Season roles:**

| Season | Role |
|---|---|
| 2022-23 | train |
| 2023-24 | validation (choose settings) |
| 2024-25, 2025-26 | **test** (the two biggest seasons) |
| 2026-27 | live forecasts (demo) |

- **Main scoring window:** MMWR weeks 40–20 (October to mid-May, like FluSight). We also report all weeks.
- **Metrics:** MAE and RMSE on the % scale, plus WIS and prediction-interval coverage (the FluSight metrics).
- **Caveat:** we backtest on final, revised data, which is slightly optimistic compared with FluSight's real-time conditions.

### 6. Feature table (`data/processed/features.csv`)
- 44,512 rows: one per **location × origin week × horizon (1–4)**. 42 columns.
- **Target:** the change in log flu from the origin week to the target week (`target_change`). The actual % (`target_flu_pct`) is kept for scoring.
- **Features:**

| Group | Columns |
|---|---|
| Recent flu | `y_lag0`–`y_lag3`, `dy_lag0`, `dy_lag1` |
| Neighbours | `region_y_lag0`, `region_dy_lag0`, `national_y_lag0`, `national_dy_lag0` |
| RSV | `rsv_lag0`, `rsv_dy_lag0` |
| Season | `sin_week`, `cos_week` (of the target week) |
| Holidays | `origin_*` and `target_*` flags (5 each) |
| Horizon | `horizon` |

- Reference only (not planned as features): `adm_lag0`, `adm_dy_lag0`.
- Bookkeeping columns: `role` (train / validation / test / recent_2026_27 / live) and `in_scoring_window`.
- **Leakage checks:** inputs only use data up to the origin; target-week holiday flags come from the calendar. We checked that the calendar function matches the Part 2 flags exactly. The 520 "live" rows (the latest origins, whose targets are in the future) are what the dashboard will forecast.

## Next: Part 4 (modeling)
Baselines (naive, seasonal naive, FluSight-style flat baseline), ETS, ARIMA/ARIMAX with Fourier terms, and machine learning models (gradient boosting and a regularised linear model) trained on all states at once. Each model produces 1–4 week forecasts with prediction intervals.
