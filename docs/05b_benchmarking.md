# Part 5B: Benchmarking against CDC FluSight

**Notebook:** [notebooks/05b_benchmarking.ipynb](../notebooks/05b_benchmarking.ipynb)
**Input:** `data/processed/forecasts.csv`, `data/processed/state_weekly.csv`, `data/raw/flusight_target_ed_visits_prop.csv`, archived FluSight submissions
**Output:** `data/processed/benchmark_pairwise.csv`, `benchmark_common.csv`, `benchmark_common_horizon.csv`, `benchmark_provenance.json` (when matching data are available)

## Goal

Compare the fixed Part 4 models with CDC FluSight's official baseline, ensemble and individual ED submissions in 2024-25 and 2025-26. Establish the product's potential differentiation from existing tools.

## Steps

1. **Retrieve submissions** from the [CDC FluSight forecast hub](https://github.com/cdcepi/FluSight-forecast-hub). Use the GitHub tree API and raw CSV files, or a local checkout. Cache filtered ED rows by archive commit and model. Failed downloads are reported, not counted as missing submissions.
2. **Keep the same target:** `wk inc flu prop ed visits`, quantile output only, 23 complete quantiles. Do not use admissions or ILI forecasts.
3. **Align timing and units:** CDC Saturday reference date minus seven days = project origin; CDC horizons 0–3 = project horizons 1–4. Multiply CDC proportions by 100. Score both sets against the same saved CDC ED truth snapshot and report any differences from Part 4 truth.
4. **Pairwise comparison:** each external model vs project consensus on identical tasks. Report sample count, task coverage, WIS ratio, MAE, RMSE, interval coverage and width. Report each season and pooled, PA and all locations, in-season and all weeks.
5. **Common-task leaderboard:** start from official ensemble tasks, retain models with ≥75% coverage (and official baseline if present), intersect all retained task keys. Score the fixed project models on that same intersection. Report remaining tasks and by-horizon scores. If no common intersection, use pairwise comparisons.
6. **PA plots:** compare actual ED share, project consensus and official ensemble with 95% bands for each horizon.
7. **Competitive notes** on Epistorm.

## How to run

Run from `notebooks/` in the existing project environment. Default `MODEL_FILTER = ['FluSight-ensemble', 'FluSight-baseline']` checks the required models first. Set `MODEL_FILTER = None` for an all-model scan, which can require many downloads. GitHub network access is necessary unless you have a local checkout.

Optional local archive checkout from the repository root:

```bash
git clone --depth 1 --branch v1.2.0 https://github.com/cdcepi/FluSight-forecast-hub.git data/raw/FluSight-forecast-hub
```

The archive includes multiple seasons and can be large. Set `REF` to a recorded commit or release tag for reproducibility when downloading from GitHub. The notebook writes the resolved commit in the provenance file. Do not commit the entire downloaded archive/cache to your course repository.

## ED archive availability (before scoring)

Section 2.1 reports ED quantile row counts and distinct reference dates for each test season, for all inspected models, FluSight-ensemble and FluSight-baseline. Section 3.1 adds matched task counts after validating all 23 quantiles, dates, locations and truth. `benchmark_archive_coverage.csv` stores these diagnostics. Missing required models produce explicit warnings. A filtered scan cannot establish absence for uninspected models, and download failures are marked unverified rather than absent.

Actual archive coverage remains unverified in this environment. Run locally to establish which test seasons have ED submissions before interpreting WIS comparisons.

## Results status

The internal inputs were loaded and validated against the actual project data. The external archive could not be downloaded in the execution environment (DNS/network access unavailable). **No CDC model scores or performance claims are supplied.** The notebook can produce these tables when the archive is accessible. If ED submissions are absent for a season, that absence is reported rather than substituting an unrelated target.

Interpretation after running:
- `ours/cdc WIS < 1` means the project consensus has lower WIS on that external model's matched tasks.
- Different pairwise comparisons can cover different weeks and locations; use the common-task leaderboard to rank models on identical tasks.
- Check both coverage and interval width. Report matched task counts and both seasons separately.

## Competitive notes: Epistorm

| Capability | CDC FluSight | Epistorm | Proposed product |
|---|---|---|---|
| Forecasts | State/national ED percentages and admissions | Multi-model hospital admissions | ED percentages, PA-first |
| Uncertainty | Prediction intervals and ensemble | Prediction intervals and multiple models | Three models, consensus and explicit disagreement |
| Retrospective performance | Published evaluations and archive | Interactive metric comparisons | Surge and peak analysis |
| Hospital-specific scenario | Not established in reviewed pages | Not established in reviewed pages | Planned local ED volume and high-demand scenario |

**Pitch:** forecasting, uncertainty and historical model evaluation already exist. Focus differentiation on the proposed hospital-specific demand scenario and weekly staffing/capacity review workflow. These features are planned; their usefulness and economic value need customer validation.

## Caveats

- Revised project data versus real-time FluSight inputs: this is a retrospective comparison, not a prospective contest.
- The official reports primarily evaluate admissions; their scores cannot be compared directly to ED scores. The notebook recomputes WIS for ED submissions.
- Relative WIS is a direct ratio on identical tasks, not CDC's published pairwise-geometric relative skill calculation.
- Archive availability, missing quantiles and differing submission coverage may reduce the benchmark sample.

## Sources

- [FluSight submission format](https://github.com/cdcepi/FluSight-forecast-hub/blob/main/model-output/README.md)
- [FluSight target data and units](https://github.com/cdcepi/FluSight-forecast-hub/blob/main/target-data/README.md)
- [CDC ED forecast display](https://www.cdc.gov/flu-forecasting/data-vis/emergency-department-visits.html)
- [CDC 2025-26 evaluation](https://www.cdc.gov/flu-forecasting/evaluation/2025-2026-report.html)
- [Epistorm dashboard](https://www.epistorm.org/activities/flu-forecast) and [about](https://www.epistorm.org/flu-forecast-about)

## Next

Translate ED forecasts into hospital-specific demand scenarios and validate the workflow with hospital planners.


## Archive download and availability (revision)
The official [2025–26 release v1.2.0](https://github.com/cdcepi/FluSight-forecast-hub/releases/tag/v1.2.0) is the pinned archive. Its [README](https://github.com/cdcepi/FluSight-forecast-hub/blob/v1.2.0/README.md) documents introduction of ED proportion submissions in October 2025. Therefore 2024–25 ED submissions are not expected, but availability is checked from the actual rows before scoring. Internal testing remains on both seasons.

Download the release source ZIP and extract its repository directory to `data/raw/FluSight-forecast-hub/`, or clone the tagged release there. Ensure `model-output/` is immediately inside it. Alternatively let the notebook download selected files. Default model filter is `FluSight-ensemble` and `FluSight-baseline`; set to `None` to inspect all models. Set `LOCAL_FULL_ARCHIVE=False` if you only downloaded selected folders. Do not treat incomplete retrieval as evidence of absence. The local ZIP is recorded as unversioned; retain its original release ZIP for provenance.

The [Epistorm dashboard](https://fluforecast.epistorm.org/) and [description](https://www.epistorm.org/flu-forecast-about) establish retrospective model comparisons and near-term forecasts. Hospital-specific ED demand scenarios and operational thresholds were not established in the reviewed documentation.

Actual archive retrieval and matched WIS remain pending a network-enabled run. Revised data can favor our retrospective models relative to real-time CDC forecasts; the size of the advantage is not measured.
