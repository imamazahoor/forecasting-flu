"""Convert the audited Pennsylvania CSVs into the browser data contract."""
import csv
from datetime import date, timedelta
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PROCESSED = ROOT / "processed-data"
FORECAST_FIELDS = {
    "model_id", "reference_date", "target", "horizon", "target_end_date", "location",
    "q0.10", "q0.50", "q0.90", "actual_admissions", "forecast_source_file",
}
ACTUAL_FIELDS = {"date", "location", "location_name", "value", "weekly_rate"}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def find_csv(fields):
    matches = []
    for path in sorted(PROCESSED.glob("*.csv")):
        with path.open(encoding="utf-8-sig", newline="") as source:
            if fields <= set(next(csv.reader(source), [])):
                matches.append(path)
    require(len(matches) == 1, f"Expected one CSV with fields {sorted(fields)}. Found {matches}")
    return matches[0]


def records(path):
    with path.open(encoding="utf-8-sig", newline="") as source:
        yield from csv.DictReader(source)


def number(value):
    if value is None or value.strip().lower() in ("", "na", "nan", "null"):
        return None
    result = float(value)
    require(math.isfinite(result) and result >= 0, f"Invalid count or rate {value!r}")
    return result


def saturday(value):
    parsed = date.fromisoformat(value)
    require(parsed.isoformat() == value and parsed.weekday() == 5, f"Invalid week end {value!r}")
    return parsed


def main():
    forecast_file, actual_file = find_csv(FORECAST_FIELDS), find_csv(ACTUAL_FIELDS)
    actuals, forecasts, keys = {}, [], set()
    for row in records(actual_file):
        day = row["date"]
        saturday(day)
        require(row["location"] == "42" and row["location_name"] == "Pennsylvania", "Unexpected actual geography")
        require(day not in actuals, f"Duplicate actual {day}")
        admissions = number(row["value"])
        require(admissions is None or admissions.is_integer(), f"Noninteger observed count {day}")
        actuals[day] = {"date": day, "admissions": admissions, "weeklyRate": number(row["weekly_rate"])}
    for row in records(forecast_file):
        day, model = row["reference_date"], row["model_id"]
        horizon, target_day = int(row["horizon"]), row["target_end_date"]
        key = model, day, horizon
        require(model and key not in keys, f"Invalid or duplicate model key {key}")
        keys.add(key)
        require(row["location"] == "42" and row["target"] == "wk inc flu hosp", f"Unexpected forecast scope {key}")
        require(horizon in range(4) and saturday(day) + timedelta(weeks=horizon) == saturday(target_day), f"Invalid dates {key}")
        require(number(row["actual_admissions"]) == actuals.get(target_day, {}).get("admissions"),
                f"Audited actual differs from the actuals CSV at {key}")
        quantiles = [number(row[field]) for field in ("q0.10", "q0.50", "q0.90")]
        available = [value for value in quantiles if value is not None]
        require(available == sorted(available), f"Crossing quantiles {key}")
        forecasts.append(dict(modelId=model, referenceDate=day, horizon=horizon, targetEndDate=target_day,
                              q10=quantiles[0], q50=quantiles[1], q90=quantiles[2]))
    models = sorted({row["modelId"] for row in forecasts})
    dates = sorted({row["referenceDate"] for row in forecasts})
    require(models and dates and actuals, "The processed dataset is empty")
    observed = [day for day, row in actuals.items() if row["admissions"] is not None]
    payload = dict(
        schemaVersion=1, location="42", locationName="Pennsylvania", season="2025–2026",
        target="wk inc flu hosp", models=models, referenceDates=dates, horizons=list(range(4)),
        actuals=[actuals[day] for day in sorted(actuals)], forecasts=forecasts,
        source=dict(hub="CDC FluSight Forecast Hub",
                    forecastCsv=forecast_file.relative_to(ROOT).as_posix(),
                    actualCsv=actual_file.relative_to(ROOT).as_posix(),
                    upstreamForecast="model-output/<model_id>/",
                    upstreamActual="target-data/target-hospital-admissions.csv",
                    actualSnapshotAsOf=None, latestObservedTargetWeek=max(observed, default=None)),
    )
    path = ROOT / "public/data/pennsylvania.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{path.relative_to(ROOT)}: {len(models)} models, {len(dates)} references, "
          f"{len(forecasts)} forecasts, {len(actuals)} actual weeks ({path.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
