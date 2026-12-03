"""FastAPI service for the wildfire model and its source dataset.

Run with ``uvicorn backend.app:app --reload`` from the project root.
"""

import csv
import json
import logging
import os
import pickle
import sqlite3
from datetime import date, datetime, timezone
from functools import lru_cache
from pathlib import Path
from threading import Lock
from typing import Any

import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field, field_validator

from src.config import DATA_PATH, MODEL_PATH, REPORT_DIR

logger = logging.getLogger(__name__)
IS_VERCEL = os.environ.get("VERCEL") == "1"
DEFAULT_HISTORY_PATH = (
    Path("/tmp/prediction_history.sqlite")
    if IS_VERCEL
    else REPORT_DIR.parent / "data" / "prediction_history.sqlite"
)
HISTORY_PATH = Path(os.environ.get("PREDICTION_HISTORY_PATH") or DEFAULT_HISTORY_PATH)
UNKNOWN_CAUSES = ("Missing/Undefined", "Miscellaneous")
_model: Any | None = None
_model_lock = Lock()

app = FastAPI(
    title="US Wildfire Cause Prediction API",
    description="Predictions use the saved wildfire pipeline; analytics and map points come from the FPA-FOD dataset.",
    version="1.0.0",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        origin.strip()
        for origin in os.environ.get(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip()
    ],
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["Content-Type"],
)


class FireReport(BaseModel):
    model_config = ConfigDict(extra="forbid")

    discovery_date: date
    hour: int = Field(ge=0, le=23, description="Hour of discovery, 0-23")
    latitude: float = Field(ge=15, le=72)
    longitude: float = Field(ge=-180, le=-60)
    state: str = Field(min_length=2, max_length=2)
    owner: str = Field(default="PRIVATE", min_length=1, max_length=100)

    @field_validator("state")
    @classmethod
    def normalize_state(cls, value: str) -> str:
        normalized = value.strip().upper()
        if len(normalized) != 2 or not normalized.isalpha():
            raise ValueError("State must be a two-letter code.")
        return normalized

    @field_validator("owner")
    @classmethod
    def normalize_owner(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("Land ownership cannot be blank.")
        return normalized.upper()


class PredictionResult(BaseModel):
    prediction_id: int
    created_at: datetime
    natural_probability: float
    human_probability: float
    likely_cause: str


class HistoryRecord(BaseModel):
    id: int
    created_at: datetime
    discovery_date: date
    hour: int
    latitude: float
    longitude: float
    state: str
    owner: str
    natural_probability: float
    human_probability: float
    likely_cause: str


def _get_model() -> Any:
    global _model
    if _model is not None:
        return _model
    if not MODEL_PATH.is_file():
        raise HTTPException(
            status_code=503,
            detail="The trained model is unavailable. Restore models/wildfire_pipeline.joblib or train the pipeline.",
        )
    with _model_lock:
        if _model is None:
            try:
                _model = joblib.load(MODEL_PATH)
            except (
                AttributeError,
                EOFError,
                ImportError,
                ModuleNotFoundError,
                OSError,
                pickle.UnpicklingError,
                ValueError,
            ) as exc:
                logger.exception("Could not load the saved wildfire model")
                raise HTTPException(
                    status_code=503,
                    detail="The saved model could not be loaded. Check model and dependency compatibility.",
                ) from exc
    return _model


def _require_dataset() -> None:
    if not DATA_PATH.is_file():
        raise HTTPException(
            status_code=503,
            detail="The FPA-FOD SQLite dataset is unavailable; dataset-backed analytics and map records cannot be loaded.",
        )


def _connect_dataset() -> sqlite3.Connection:
    _require_dataset()
    connection = sqlite3.connect(DATA_PATH, timeout=30)
    connection.row_factory = sqlite3.Row
    return connection


def _init_history() -> None:
    HISTORY_PATH.parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(HISTORY_PATH, timeout=10) as connection:
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS predictions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                created_at TEXT NOT NULL,
                discovery_date TEXT NOT NULL,
                hour INTEGER NOT NULL,
                latitude REAL NOT NULL,
                longitude REAL NOT NULL,
                state TEXT NOT NULL,
                owner TEXT NOT NULL,
                natural_probability REAL NOT NULL,
                human_probability REAL NOT NULL,
                likely_cause TEXT NOT NULL
            )
            """
        )


@lru_cache(maxsize=1)
def _model_evaluation() -> dict[str, Any]:
    model_info_path = REPORT_DIR / "final_model.json"
    comparison_path = REPORT_DIR / "model_comparison.csv"
    if not model_info_path.is_file() or not comparison_path.is_file():
        return {"available": False, "model_name": None, "test_metrics": None, "confusion_matrix": None}

    with model_info_path.open(encoding="utf-8") as file:
        model_name = json.load(file).get("model")
    rows = pd.read_csv(comparison_path).to_dict(orient="records")
    selected = next((row for row in rows if row.get("algorithm") == model_name), None)
    if selected is None:
        return {"available": False, "model_name": model_name, "test_metrics": None, "confusion_matrix": None}

    metric_names = ("accuracy", "precision", "recall", "f1", "roc_auc", "pr_auc")
    metrics = {
        name: float(selected[f"test_{name}"])
        for name in metric_names
        if pd.notna(selected.get(f"test_{name}"))
    }
    matrix_values = (
        selected.get("test_tn"),
        selected.get("test_fp"),
        selected.get("test_fn"),
        selected.get("test_tp"),
    )
    matrix = None
    if all(pd.notna(value) for value in matrix_values):
        tn, fp, fn, tp = (int(value) for value in matrix_values)
        matrix = [[tn, fp], [fn, tp]]
    return {
        "available": True,
        "model_name": model_name,
        "test_metrics": metrics,
        "confusion_matrix": matrix,
        "positive_class": "Natural (lightning)",
    }


def _sample_dashboard() -> dict[str, Any]:
    sample_path = REPORT_DIR / "dashboard_sample.json"
    if sample_path.is_file():
        with sample_path.open(encoding="utf-8") as file:
            sample = json.load(file)
    else:
        sample = {"total_records": 1880465, "labeled_records": 33204, "natural_fires": 6674, "human_fires": 26530, "cause_distribution": [{"cause": "Natural (lightning)", "count": 6674}, {"cause": "Human-caused", "count": 26530}], "monthly": [], "yearly": [], "states": [], "ownership": [], "sample": True}
    sample["model_evaluation"] = _model_evaluation()
    return sample


@lru_cache(maxsize=1)
def _summary_counts() -> dict[str, int]:
    with _connect_dataset() as connection:
        row = connection.execute(
            """
            SELECT
                COUNT(*) AS total_records,
                SUM(CASE WHEN STAT_CAUSE_DESCR IS NOT NULL
                          AND STAT_CAUSE_DESCR NOT IN (?, ?) THEN 1 ELSE 0 END) AS labeled_records,
                SUM(CASE WHEN STAT_CAUSE_DESCR = 'Lightning' THEN 1 ELSE 0 END) AS natural_fires,
                SUM(CASE WHEN STAT_CAUSE_DESCR IS NOT NULL
                          AND STAT_CAUSE_DESCR NOT IN (?, ?, 'Lightning') THEN 1 ELSE 0 END) AS human_fires
            FROM Fires
            """,
            (*UNKNOWN_CAUSES, UNKNOWN_CAUSES[0], UNKNOWN_CAUSES[1]),
        ).fetchone()
    return {key: int(row[key] or 0) for key in row.keys()}


@lru_cache(maxsize=1)
def _monthly_counts() -> list[dict[str, int]]:
    with _connect_dataset() as connection:
        rows = connection.execute(
            """
            SELECT CAST(strftime('%m', date(
                       CAST(FIRE_YEAR AS TEXT) || '-01-01',
                       printf('%+d days', CAST(DISCOVERY_DOY AS INTEGER) - 1)
                   )) AS INTEGER) AS month,
                   COUNT(*) AS total,
                   SUM(CASE WHEN STAT_CAUSE_DESCR = 'Lightning' THEN 1 ELSE 0 END) AS natural,
                   SUM(CASE WHEN STAT_CAUSE_DESCR IS NOT NULL
                             AND STAT_CAUSE_DESCR NOT IN (?, ?, 'Lightning') THEN 1 ELSE 0 END) AS human
            FROM Fires
            WHERE STAT_CAUSE_DESCR IS NOT NULL
              AND STAT_CAUSE_DESCR NOT IN (?, ?)
              AND DISCOVERY_DOY BETWEEN 1 AND 366
            GROUP BY month
            ORDER BY month
            """,
            (*UNKNOWN_CAUSES, *UNKNOWN_CAUSES),
        ).fetchall()
    return [
        {"month": int(row["month"]), "total": int(row["total"]), "natural": int(row["natural"] or 0), "human": int(row["human"] or 0)}
        for row in rows
        if row["month"] is not None
    ]


@lru_cache(maxsize=1)
def _yearly_counts() -> list[dict[str, int]]:
    with _connect_dataset() as connection:
        rows = connection.execute(
            """
            SELECT FIRE_YEAR AS year, COUNT(*) AS total,
                   SUM(CASE WHEN STAT_CAUSE_DESCR = 'Lightning' THEN 1 ELSE 0 END) AS natural,
                   SUM(CASE WHEN STAT_CAUSE_DESCR IS NOT NULL
                             AND STAT_CAUSE_DESCR NOT IN (?, ?, 'Lightning') THEN 1 ELSE 0 END) AS human
            FROM Fires
            WHERE STAT_CAUSE_DESCR IS NOT NULL AND STAT_CAUSE_DESCR NOT IN (?, ?)
            GROUP BY FIRE_YEAR
            ORDER BY FIRE_YEAR
            """,
            (*UNKNOWN_CAUSES, *UNKNOWN_CAUSES),
        ).fetchall()
    return [
        {"year": int(row["year"]), "total": int(row["total"]), "natural": int(row["natural"] or 0), "human": int(row["human"] or 0)}
        for row in rows
    ]


@lru_cache(maxsize=1)
def _state_counts() -> list[dict[str, Any]]:
    with _connect_dataset() as connection:
        rows = connection.execute(
            """
            SELECT STATE AS state, COUNT(*) AS total,
                   SUM(CASE WHEN STAT_CAUSE_DESCR = 'Lightning' THEN 1 ELSE 0 END) AS natural,
                   SUM(CASE WHEN STAT_CAUSE_DESCR IS NOT NULL
                             AND STAT_CAUSE_DESCR NOT IN (?, ?, 'Lightning') THEN 1 ELSE 0 END) AS human
            FROM Fires
            WHERE STAT_CAUSE_DESCR IS NOT NULL AND STAT_CAUSE_DESCR NOT IN (?, ?)
            GROUP BY STATE
            ORDER BY total DESC
            """,
            (*UNKNOWN_CAUSES, *UNKNOWN_CAUSES),
        ).fetchall()
    return [
        {"state": row["state"], "total": int(row["total"]), "natural": int(row["natural"] or 0), "human": int(row["human"] or 0)}
        for row in rows
    ]


@lru_cache(maxsize=1)
def _ownership_counts() -> list[dict[str, Any]]:
    with _connect_dataset() as connection:
        rows = connection.execute(
            """
            SELECT COALESCE(NULLIF(TRIM(OWNER_DESCR), ''), 'Unknown') AS owner,
                   COUNT(*) AS total,
                   SUM(CASE WHEN STAT_CAUSE_DESCR = 'Lightning' THEN 1 ELSE 0 END) AS natural,
                   SUM(CASE WHEN STAT_CAUSE_DESCR IS NOT NULL
                             AND STAT_CAUSE_DESCR NOT IN (?, ?, 'Lightning') THEN 1 ELSE 0 END) AS human
            FROM Fires
            WHERE STAT_CAUSE_DESCR IS NOT NULL AND STAT_CAUSE_DESCR NOT IN (?, ?)
            GROUP BY owner
            ORDER BY total DESC
            LIMIT 15
            """,
            (*UNKNOWN_CAUSES, *UNKNOWN_CAUSES),
        ).fetchall()
    return [
        {"owner": row["owner"], "total": int(row["total"]), "natural": int(row["natural"] or 0), "human": int(row["human"] or 0)}
        for row in rows
    ]


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "model_available": MODEL_PATH.is_file(),
        "dataset_available": DATA_PATH.is_file(),
        "history_storage": "ephemeral" if IS_VERCEL else "local_sqlite",
    }


@app.post("/predict", response_model=PredictionResult)
def predict(report: FireReport) -> PredictionResult:
    pipeline = _get_model()
    timestamp = pd.Timestamp(report.discovery_date)
    raw = pd.DataFrame(
        [
            {
                "FIRE_YEAR": timestamp.year,
                "DISCOVERY_DATE": timestamp.to_julian_date(),
                "DISCOVERY_DOY": timestamp.dayofyear,
                "DISCOVERY_TIME": report.hour * 100,
                "LATITUDE": report.latitude,
                "LONGITUDE": report.longitude,
                "OWNER_DESCR": report.owner,
                "STATE": report.state,
            }
        ]
    )
    if not hasattr(pipeline, "predict_proba"):
        raise HTTPException(status_code=503, detail="The saved model does not provide probability estimates.")
    probabilities = pipeline.predict_proba(raw)[0]
    classes = list(pipeline.classes_)
    if 1 not in classes or 0 not in classes:
        raise HTTPException(status_code=503, detail="The saved model has an unsupported class mapping.")
    natural_probability = float(probabilities[classes.index(1)])
    human_probability = float(probabilities[classes.index(0)])
    likely_cause = "Natural (lightning)" if natural_probability >= human_probability else "Human-caused"
    created_at = datetime.now(timezone.utc).replace(microsecond=0)

    _init_history()
    with sqlite3.connect(HISTORY_PATH, timeout=10) as connection:
        cursor = connection.execute(
            """
            INSERT INTO predictions (
                created_at, discovery_date, hour, latitude, longitude, state, owner,
                natural_probability, human_probability, likely_cause
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                created_at.isoformat(timespec="seconds"),
                report.discovery_date.isoformat(),
                report.hour,
                report.latitude,
                report.longitude,
                report.state,
                report.owner,
                natural_probability,
                human_probability,
                likely_cause,
            ),
        )
        prediction_id = int(cursor.lastrowid)

    return PredictionResult(
        prediction_id=prediction_id,
        created_at=created_at,
        natural_probability=round(natural_probability, 4),
        human_probability=round(human_probability, 4),
        likely_cause=likely_cause,
    )


@app.get("/dashboard")
def dashboard() -> dict[str, Any]:
    try:
        counts = _summary_counts()
    except HTTPException:
        return _sample_dashboard()
    return {
        **counts,
        "cause_distribution": [
            {"cause": "Natural (lightning)", "count": counts["natural_fires"]},
            {"cause": "Human-caused", "count": counts["human_fires"]},
        ],
        "monthly": _monthly_counts(),
        "yearly": _yearly_counts(),
        "model_evaluation": _model_evaluation(),
    }


@app.get("/analytics")
def analytics() -> dict[str, Any]:
    try:
        counts = _summary_counts()
    except HTTPException:
        return _sample_dashboard()
    return {
        **counts,
        "cause_distribution": [
            {"cause": "Natural (lightning)", "count": counts["natural_fires"]},
            {"cause": "Human-caused", "count": counts["human_fires"]},
        ],
        "monthly": _monthly_counts(),
        "yearly": _yearly_counts(),
        "states": _state_counts(),
        "ownership": _ownership_counts(),
        "model_evaluation": _model_evaluation(),
    }


@app.get("/wildfires")
def wildfires(
    limit: int = Query(default=800, ge=100, le=2000),
    state: str | None = Query(default=None, min_length=2, max_length=2),
    year: int | None = Query(default=None, ge=1992, le=2015),
) -> list[dict[str, Any]]:
    if not DATA_PATH.is_file():
        return []

    conditions = [
        "LATITUDE BETWEEN 15 AND 72",
        "LONGITUDE BETWEEN -180 AND -60",
        "STAT_CAUSE_DESCR IS NOT NULL",
        "STAT_CAUSE_DESCR NOT IN (?, ?)",
    ]
    params: list[Any] = [*UNKNOWN_CAUSES]
    if state:
        conditions.append("STATE = ?")
        params.append(state.upper())
    if year is not None:
        conditions.append("FIRE_YEAR = ?")
        params.append(year)
    query = f"""
        SELECT FOD_ID AS id, FIRE_NAME AS name, FIRE_YEAR AS year,
               LATITUDE AS latitude, LONGITUDE AS longitude, STATE AS state,
               OWNER_DESCR AS owner, STAT_CAUSE_DESCR AS actual_cause
        FROM Fires
        WHERE {' AND '.join(conditions)}
        ORDER BY OBJECTID
        LIMIT ?
    """
    params.append(limit)
    with _connect_dataset() as connection:
        rows = connection.execute(query, params).fetchall()
    return [
        {
            "id": int(row["id"]),
            "name": row["name"],
            "year": int(row["year"]),
            "latitude": float(row["latitude"]),
            "longitude": float(row["longitude"]),
            "state": row["state"],
            "owner": row["owner"],
            "actual_cause": row["actual_cause"],
            "cause_group": "natural" if row["actual_cause"] == "Lightning" else "human",
        }
        for row in rows
    ]


@app.get("/history", response_model=list[HistoryRecord])
def history(
    search: str | None = Query(default=None, max_length=100),
    cause: str | None = Query(default=None, max_length=40),
    limit: int = Query(default=100, ge=1, le=500),
) -> list[HistoryRecord]:
    _init_history()
    conditions: list[str] = []
    params: list[Any] = []
    if search:
        pattern = f"%{search.strip()}%"
        conditions.append(
            "(state LIKE ? OR likely_cause LIKE ? OR CAST(latitude AS TEXT) LIKE ? OR CAST(longitude AS TEXT) LIKE ?)"
        )
        params.extend([pattern] * 4)
    if cause:
        conditions.append("likely_cause = ?")
        params.append(cause)
    where = f"WHERE {' AND '.join(conditions)}" if conditions else ""
    with sqlite3.connect(HISTORY_PATH, timeout=10) as connection:
        connection.row_factory = sqlite3.Row
        rows = connection.execute(
            f"SELECT * FROM predictions {where} ORDER BY created_at DESC, id DESC LIMIT ?",
            (*params, limit),
        ).fetchall()
    return [
        HistoryRecord(
            id=row["id"],
            created_at=datetime.fromisoformat(row["created_at"]),
            discovery_date=date.fromisoformat(row["discovery_date"]),
            hour=row["hour"],
            latitude=row["latitude"],
            longitude=row["longitude"],
            state=row["state"],
            owner=row["owner"],
            natural_probability=row["natural_probability"],
            human_probability=row["human_probability"],
            likely_cause=row["likely_cause"],
        )
        for row in rows
    ]


@app.delete("/history/{prediction_id}")
def delete_history(prediction_id: int) -> dict[str, bool]:
    _init_history()
    with sqlite3.connect(HISTORY_PATH, timeout=10) as connection:
        cursor = connection.execute("DELETE FROM predictions WHERE id = ?", (prediction_id,))
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="Prediction history entry not found.")
    return {"deleted": True}


@app.get("/results")
def results() -> list[dict[str, Any]]:
    report_path = REPORT_DIR / "model_comparison.csv"
    if not report_path.is_file():
        raise HTTPException(status_code=404, detail="No model evaluation results are available.")
    with report_path.open(newline="", encoding="utf-8") as file:
        rows = list(csv.DictReader(file))
    for row in rows:
        for key, value in row.items():
            if key == "best_params" or value == "":
                continue
            try:
                row[key] = int(value) if value.isdigit() else float(value)
            except ValueError:
                continue
    return rows
