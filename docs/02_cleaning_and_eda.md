# Part 2: Data Cleaning and Exploratory Analysis

**Notebook:** [notebooks/02_cleaning_and_eda.ipynb](../notebooks/02_cleaning_and_eda.ipynb)
**Output:** `data/processed/state_weekly.csv`

## Goal

1. Decide which places we model.
2. Build one clean weekly table.
3. Find the patterns our models and product need to handle.

## 1. Scope decision: Pennsylvania

We checked whether we could focus on Allegheny County (Pittsburgh) or other Pennsylvania counties.

| Check | Result |
|---|---|
| Local (HSA) data for Pennsylvania in NSSP | **None.** All 26 PA areas, including Allegheny (Pittsburgh) – Westmoreland, are empty every week. 12 other states (e.g. Ohio, California, Florida) are the same. |
| Other public local sources | Allegheny County Health Department and the PA Department of Health have dashboards and PDF reports, but no downloadable weekly history. |
| Pennsylvania state series | **Complete:** 217 weeks of ED share, and hospital admissions with no gaps. |

**Decision:**
- **Product focus:** Pennsylvania (Pittsburgh as the demo city).
- **Modeling scope:** train and test on all 52 series (US + 50 states + DC). This gives the models about 200 seasons to learn from instead of 4. We still report Pennsylvania results on their own and can benchmark against FluSight in every state.
- **Local (HSA) forecasts:** left out. They don't exist for Pennsylvania, so they wouldn't fit the product. They could come later, when expanding to states that have local data.
- **Hospital-level view:** planned for Part 6. The planner enters their own hospital's ED volume, and we turn the Pennsylvania forecast into expected flu visits for that ED.

## 2. Cleaning steps

1. Kept the state and national rows (`county == "All"`) and the flu, COVID and RSV % columns.
2. Sanity checks: no negative values, no values above 100%, no duplicate weeks. There are 77 exact-zero flu values, all in summer weeks in small states (Missouri, Vermont, Iowa and others). They are real, but Part 3 needs a small offset before taking logs.
3. Added two-digit FIPS location codes, taken from the FluSight file so they match FluSight exactly.
4. Joined **NHSN flu hospital admissions** by location and week. Dropped Puerto Rico (it has no ED data).
5. Filled the 36 missing admission values (MA, MN, WV, May–Oct 2024) by linear interpolation within each state, and flagged them in `admissions_imputed`. These are low off-season values.
6. Checked that US admissions equal the sum of the states: they differ by a median of 1 admission a week, which is negligible.
7. Added **MMWR year and week** using the `epiweeks` package (handles the 53-week year in 2025), a **season** label (week 40 to week 39), and a **season week** (1 = week 40).
8. Added **holiday flags**: Thanksgiving week, the week after Thanksgiving, Christmas week, New Year week, and the week after New Year.

**Known limitation:** recent weeks of NSSP and NHSN data get revised. Our file is one snapshot, so backtests see final data that a planner wouldn't have had in real time, which makes scores slightly optimistic. FluSight models faced the real-time data. We'll keep this in mind in Part 5. Historical data snapshots are available from the Delphi Epidata API if we need them.

## 3. Clean table

`data/processed/state_weekly.csv`: 11,284 rows (52 locations × 217 weeks), 18 columns, no missing values.

| Column(s) | Content |
|---|---|
| `week_end`, `location`, `location_name` | Week (Saturday) and place (FIPS code / "US") |
| `mmwr_year`, `mmwr_week`, `season`, `season_week` | CDC calendar |
| `flu_pct`, `covid_pct`, `rsv_pct` | % of ED visits (**`flu_pct` is our target**) |
| `flu_admissions`, `flu_admissions_rate`, `admissions_imputed` | NHSN flu admissions (count, per 100k people) and the imputed-value flag |
| `thanksgiving_week`, `after_thanksgiving_week`, `christmas_week`, `newyear_week`, `after_newyear_week` | Holiday flags |

## 4. EDA findings

### Seasons: Pennsylvania vs US
| Season | PA peak % | PA peak week | US peak % | US peak week | PA weeks from 2% to peak |
|---|---|---|---|---|---|
| 2022-23 | 6.31 | 2022-12-03 | 6.67 | 2022-11-26 | 3 |
| 2023-24 | 5.14 | 2023-12-30 | 5.88 | 2023-12-30 | 2 |
| 2024-25 | 8.13 | 2025-02-08 | 8.42 | 2025-02-01 | 6 |
| 2025-26 | 6.92 | 2025-12-27 | 8.57 | 2025-12-27 | 1 |

- Pennsylvania peaks in the same week as the US or one week later, a little lower.
- **The time from "noticeable" (2%) to the peak is only 1–6 weeks.** That is the planning window, and why 1–4 week forecasts matter.
- **The current 2026-27 season is starting early.** At mid-November it is at 2.86% nationally, the second-highest at this point in the data (after 2022-23).

### Neighbouring states
- Pennsylvania's weekly flu % correlates 0.92–0.99 with DE, OH, NJ, MD, NY and WV.
- Peaks usually fall within a week of Pennsylvania's, but in 2023-24 Ohio and West Virginia peaked 7–8 weeks later.
- Neighbours' recent values are candidate predictors for Part 3.

### Trend and seasonality (STL decomposition, PA, log scale)
- **Seasonality is very strong** (strength 0.90). The trend is mostly flat (0.35).
- The leftover error comes mainly from **timing shifts**: it is positive when a season arrives early and negative when it arrives late, by up to about ×2.7.
- Conclusion: "same week last year" models will fail. Models should rely on **recent weeks** (lags and growth).
- Note: the "robust" STL setting treated whole peaks as outliers with only 4 seasons, so we used the standard version.

### How fast surges move
- In a quarter of in-season weeks flu grows by **more than 30%**. In the fastest 5% it **doubles or more**. Declines are similarly sharp.
- A "repeat last week" forecast falls behind in exactly the weeks that matter most.

### Holiday effects
We compared each holiday week's growth with the weeks around it, for both ED share and admissions (all states, weeks with flu ≥ 0.5%).

| Week | ED share (unusual growth, log) | Admissions |
|---|---|---|
| Normal week | +0.02 | +0.00 |
| Thanksgiving week | **+0.25** | +0.05 |
| Week after Thanksgiving | **−0.25** | +0.07 |
| Christmas week | +0.23 | +0.22 |
| New Year week | **−0.25** | +0.01 |
| Week after New Year | −0.14 | **−0.29** |

- **ED flu share jumps in Thanksgiving week, stalls the next week, and dips at New Year**, while admissions don't follow. These are distortions in the ED share of about 25%.
- The likely cause is fewer routine ED visits over holidays (a smaller denominator). We can't prove it with this data.
- **Action:** keep the target as reported, and add the holiday flags as model inputs.
- **Product idea:** warn users that a holiday-week jump or dip may be temporary.

### ED visits vs hospital admissions
- The correlation is highest with admissions **one week after** ED visits (US 0.944, PA 0.871). ED visits lead slightly; we test this in Part 3.
- **The ratio between them changes by season.** In PA, each 1% of peak ED share meant about 1.4–1.6 admissions per 100k in 2022-23 and 2023-24, but 3.7–4.3 in 2024-25 and 2025-26. Likely causes are differences in season severity (CDC rated 2024-25 high severity) and possibly hospital reporting changes.
- **Product point:** ED share tells you about ED load and admissions tell you about bed demand. Showing both connected is more useful than either alone.

### COVID and RSV
- RSV peaked before flu in 3 of 4 seasons (1–6 weeks) but 8 weeks *after* in 2025-26, so it's an unreliable early signal.
- COVID has its own timing (including summer waves) and only a moderate correlation with flu (0.42). It's a weak predictor, but it matters for total ED crowding.

## 5. Inputs to Part 3

| Candidate predictor | Evidence so far |
|---|---|
| Recent flu values (lags, growth) | Strong: timing shifts dominate the error |
| Holiday flags | Clear holiday distortions |
| Neighbouring states' flu | High correlation, peaks close together |
| Hospital admissions | Tightly linked; ED leads by about a week (admissions may not add information for predicting ED) |
| Season week | Strong seasonality |
| RSV, COVID | Weak or unreliable |

**Next (Part 3):** log transform, stationarity tests (ADF/KPSS), autocorrelation (ACF/PACF), lead/lag tests, the feature table, and the backtest design.
