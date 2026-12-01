# Flu Forecasting for Hospital Emergency Departments

## What is this project?

Every winter, flu fills hospital emergency departments (EDs). Hospital planners
have to decide ahead of time how many staff and beds they will need.

We are building a **flu forecasting dashboard** for hospital ED operations teams,
starting with **Pennsylvania**.
Before their weekly planning meeting, a planner opens the dashboard and sees:

- how many ED visits are likely to be flu-related over the next 1-4 weeks,
- what several different models predict (and where they disagree),
- how well each model did during past flu surges,
- a "high-demand" scenario for their own hospital.

With that, they can decide whether to move up a staffing or bed-capacity review.

## Analysis and Modeling 

| Part | Topic | Notebook | Write-up | Status |
|---|---|---|---|---|
| 1 | Data exploration | [notebooks/01_data_exploration.ipynb](notebooks/01_data_exploration.ipynb) | [docs/01_data_exploration.md](docs/01_data_exploration.md) | Done |
| 2 | Data cleaning and EDA | [notebooks/02_cleaning_and_eda.ipynb](notebooks/02_cleaning_and_eda.ipynb) | [docs/02_cleaning_and_eda.md](docs/02_cleaning_and_eda.md) | Done |
| 3 | Preprocessing (stationarity, autocorrelation, features) | [notebooks/03_preprocessing.ipynb](notebooks/03_preprocessing.ipynb) | [docs/03_preprocessing.md](docs/03_preprocessing.md) | Done |
| 4 | Modeling (ETS, ARIMA family, machine learning) | [notebooks/04_modeling.ipynb](notebooks/04_modeling.ipynb) | [docs/04_modeling.md](docs/04_modeling.md) | Done |
| 5 | Backtesting and benchmarking against CDC FluSight | [notebooks/05a_backtesting.ipynb](notebooks/05a_backtesting.ipynb), [notebooks/05b_benchmarking.ipynb](notebooks/05b_benchmarking.ipynb) | [docs/05a_backtesting.md](docs/05a_backtesting.md), [docs/05b_benchmarking.md](docs/05b_benchmarking.md) | Done |
| 6 | Scenarios and product insights (optional) | [notebooks/06_scenarios_and_product_insights.md](notebooks/06_scenarios_and_product_insights.md) | [docs/06_scenarios_and_product_insights.md](docs/06_scenarios_and_product_insights.md) | Done |

Each part has a notebook (code + explanations) and a short markdown write-up in
`docs/` with the steps and findings.

## The data

| Data | Source | What it gives us |
|---|---|---|
| NSSP ED visits (CSV in repo root) | [CDC NSSP, data.cdc.gov](https://data.cdc.gov/Public-Health-Surveillance/NSSP-Emergency-Department-Visit-Trajectories-by-St/rdmq-nq56/about_data) | Weekly % of ED visits due to flu, COVID-19 and RSV for the US, all states and ~950 local areas (Oct 2022 - Nov 2026) |
| `data/raw/flusight_target_ed_visits_prop.csv` | [CDC FluSight forecast hub](https://github.com/cdcepi/FluSight-forecast-hub/tree/main/target-data) | The truth data FluSight uses to score ED forecasts (same as our target / 100) |
| `data/raw/flusight_target_hospital_admissions.csv` | Same hub (from CDC NHSN) | Weekly confirmed flu hospital admissions by state |

The notebooks turn these into two files in `data/processed/`:
- `state_weekly.csv`: one clean row per place per week (Part 2)
- `features.csv`: model-ready inputs, one row per place, week and forecast horizon (Part 3)
- `forecasts.csv`: forecasts with uncertainty ranges from our models (Part 4)

**What we forecast:** the weekly percent of ED visits due to flu, 1-4 weeks ahead.

**Our models:** we tested about 20 models. The best three are a ridge
regression and a LightGBM model (both learn from all states at once) and a
classic ARIMA model. Their average (the "consensus") was the most accurate in
our validation season, about 32% better than simply repeating last week's number.

**Where:** the product focuses on **Pennsylvania**. The models learn from all
50 states, DC and the US as a whole, because more data makes better models.
Public data has no county-level numbers for Pennsylvania, so we forecast at the
state level.

## Folder layout

```
forecasting-flu/
├── NSSP_...csv          raw CDC ED data (stored with Git LFS)
├── data/
│   ├── raw/             other downloaded data (FluSight / NHSN)
│   └── processed/       cleaned data made by the notebooks
├── notebooks/           one notebook per part
├── docs/                one write-up per part
├── requirements.txt     Python packages
└── instructions.md      assignment brief
```

## How to run it

You need Python 3.9 or newer. The big CSV is stored with Git LFS, so run
`git lfs pull` after cloning.

```bash
# 1. Create and activate a virtual environment
python -m venv .venv
.venv\Scripts\activate          # Windows
# source .venv/bin/activate     # Mac / Linux

# 2. Install packages
pip install -r requirements.txt

# 3. Register the environment as a Jupyter kernel
python -m ipykernel install --user --name forecasting-flu --display-name "Python (forecasting-flu)"

# 4. Open the notebooks
jupyter lab
```

Run the notebooks in order (01, 02, ...). Each one reads what the one before it saved.
