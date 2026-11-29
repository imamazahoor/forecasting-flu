# Part 1: Data Exploration

**Notebook:** [notebooks/01_data_exploration.ipynb](../notebooks/01_data_exploration.ipynb)

## Goal

Understand the data before changing anything: what is in it, how complete it is,
what we should forecast, and whether our target matches what CDC FluSight
forecasts (so we can benchmark against it later).

## Data used

| Data | Source | Rows | Time range |
|---|---|---|---|
| NSSP ED visits (repo root CSV) | CDC National Syndromic Surveillance Program | 692,881 | 2022-10-01 to 2026-11-21 (217 weeks) |
| FluSight ED target (`data/raw/flusight_target_ed_visits_prop.csv`) | CDC FluSight forecast hub | 11,284 | same as NSSP |
| NHSN flu hospital admissions (`data/raw/flusight_target_hospital_admissions.csv`) | FluSight hub, from CDC NHSN | 13,303 | 2022-02-05 to 2026-11-21 |

The two FluSight files downloaded from
`github.com/cdcepi/FluSight-forecast-hub/tree/main/target-data`.

## Steps

1. Loaded the NSSP file and documented each column.
2. Checked the time coverage and whether the weeks are evenly spaced.
3. Split the rows by geographic level (national, state, HSA) and checked missing values at each level.
4. Worked out how CDC's "smoothed" column is calculated.
5. Plotted the national flu, COVID and RSV series and summarised each flu season.
6. Compared the 51 state series (heatmap, peak sizes, peak timing).
7. Looked at what CDC's own trend and activity-level labels show.
8. Checked that the FluSight ED target matches our data exactly.
9. Explored NHSN hospital admissions and how they relate to ED visits.

## Findings

### The data is clean at the national and state level
- It is strictly weekly: every week ends on a Saturday (CDC "MMWR weeks") and no weeks are skipped.
- The national series and all 51 state series (50 states + DC) have **no missing flu, COVID or RSV values**.
- `percent_visits_combined` is missing in more than half the rows at every level, so we won't use it.

### Local (HSA) data is better than expected
- HSA rows are listed once per county, but every county in an HSA gets the same value. There are really **949 HSA series**, not 3,141 county series.
- Coverage is **all-or-nothing**: **675 HSAs report every week** and **274 never report** (no facilities send data to NSSP).
- FluSight only forecasts at state and national level. Local forecasts for 675 areas are a possible **differentiator** for our product.

### Forecast the raw value, not the smoothed one
- CDC's smoothed column is the average of the current week and the two weeks before it, which makes it about a week behind.
- In 11 of 215 national weeks it doesn't match that average (one week shows 0.66 when the raw values are around 0.27). These look like data errors.
- FluSight scores forecasts against the **raw** value.

### Flu seasons vary a lot
| Season | Peak (% of ED visits) | Peak week |
|---|---|---|
| 2022-23 | 6.67 | 2022-11-26 |
| 2023-24 | 5.88 | 2023-12-30 |
| 2024-25 | 8.42 | 2025-02-01 |
| 2025-26 | 8.57 | 2025-12-27 |
| 2026-27 (in progress) | 2.86 so far | — |

- In summer flu is about 0.1–0.5% of ED visits. In winter it peaks at 6–9% nationally.
- Peak weeks ranged from late November to early February, so copying last year's timing doesn't work.
- Flu, COVID and RSV overlap in winter, which adds to ED load.
- Several seasons show a sharp jump or dip around the New Year week, which could be a holiday effect. We check this in Part 2.

### States differ in both timing and size
- In any one season, the earliest- and latest-peaking states are **7–18 weeks apart**, and the order changes from season to season.
- The highest weekly peak was **North Carolina at 17.5%**; **Nevada** never went above 6%.
- A national forecast hides what is happening in a given hospital's area.

### CDC's labels look backward
- The trend labels (Increasing / Decreasing / No Change) only describe the current direction.
- The activity levels (Very Low to Very High) overlap in raw % between states. CDC appears to set each state's levels relative to that state's own history.
- Neither label says **how high** activity will get or **when**. That is the gap a forecast fills.

### FluSight benchmarking works directly on our data
- The FluSight ED target equals our `percent_visits_influenza` ÷ 100 for all 11,284 rows (US + 51 states), with zero difference.
- So we can score our models on exactly the same truth data as the FluSight models.

### Hospital admissions are a useful new variable
- National admissions and ED share are closely correlated: **0.93** in the same week and **0.94** with admissions one week later. That suggests ED visits lead admissions by about a week (tested in Part 3).
- ED share does **not** convert to admissions at a fixed rate. The 2024-25 ED peak was about 25% higher than 2022-23's, but admissions about doubled. Bed planning needs both signals.
- There are 36 missing values, all from May–Oct 2024 (MA, MN, WV), when federal hospital reporting was voluntary. Puerto Rico appears only in the admissions data.

## Decisions

| Question | Decision |
|---|---|
| Target | Raw `percent_visits_influenza` (weekly % of ED visits due to flu) |
| Level | National + 51 states (core); 675 complete HSAs (scope decided in Part 2) |
| Horizon | 1–4 weeks ahead (same as FluSight) |
| Candidate predictors | Lagged flu values, COVID %, RSV %, NHSN admissions, season / week of year |
| Dropped columns | `percent_visits_combined`, smoothed columns, `BuildNumber` |
| Benchmark | FluSight ED-visit target (same truth data) |

## To do in Part 2 (cleaning and EDA)

1. Remove the duplicated county rows so there is one series per HSA.
2. Add exact MMWR week numbers and season labels.
3. Join NHSN admissions by state and week (drop Puerto Rico; handle the summer 2024 gaps).
4. Keep the 675 complete HSAs.
5. Check whether holiday weeks distort the series.
