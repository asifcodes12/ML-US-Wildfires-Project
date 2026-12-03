# US Wildfire Cause Prediction

An end-to-end machine-learning project with a React dashboard for exploring historical US wildfire records and estimating whether a reported fire is likely natural (lightning) or human-caused.

The application reuses the saved model and feature pipeline in `models/wildfire_pipeline.joblib`. It does not retrain during inference. Dataset analytics and mapped incidents are read from the local FPA-FOD SQLite database; prediction history is kept separately in a local SQLite database.

> **Scope:** This is a research and demonstration tool, not an official cause determination, dispatch system, or live wildfire feed. The FPA-FOD data covers 1992–2015. The existing model's probabilities have not been calibrated.

## Problem statement

Wildfire cause labels can be delayed or uncertain. This project explores a binary classification task using discovery-time information to distinguish lightning-caused fires from other known causes. The model is a decision-support experiment; it does not replace investigators or ground truth.

## Dataset

- **Source:** US Forest Service Fire Program Analysis Fire-Occurrence Database (FPA-FOD), commonly distributed as the Kaggle “1.88 Million US Wildfires” dataset.
- **Coverage:** 1992–2015; the local source database contains 1,880,465 records.
- **Local path:** `dataset/FPA_FOD_20170508.sqlite` (SQLite table `Fires`).
- **Target:** Lightning is class `1` (natural); other known causes are class `0` (human-related).
- **Training exclusions:** “Missing/Undefined” and “Miscellaneous” cause labels, duplicate rows, and coordinates outside the configured US bounds.
- **Leakage control:** Fire size, containment, and other post-discovery outcomes are not model inputs.
- **Training sample:** `src/config.py` sets `MAX_ROWS = 300000`; the training module samples the dataset before cleaning/splitting. The report's training rows are not the complete source-dataset count.

The dataset is intentionally excluded from source control due to its size and licensing. Obtain it from the dataset provider, review the provider's license terms, and place the SQLite file at the path above. See [`data/README.md`](data/README.md).

## Machine-learning architecture

The existing modular training workflow and saved pipeline are preserved:

1. `src/data_loader.py` reads SQLite or CSV data.
2. `src/cleaning.py` removes duplicates and unknown cause labels, validates coordinates, and creates the binary target.
3. `src/feature_extraction.py` derives month, weekday, day-of-year, hour, coordinates, state, and owner from discovery-time columns.
4. `src/feature_engineering.py` creates cyclic date features, season, weekend/night/fireworks flags, owner group, and grid cell.
5. `src/preprocessing.py` imputes, scales, and one-hot encodes using training-fitted transformers.
6. `src/models.py` defines the existing candidate classifiers; `src/train.py` compares/tunes models and writes the selected model and evaluation reports.
7. `backend/app.py` loads the existing saved feature/model pipeline and performs inference on the discovery-time features it expects.

The currently checked-in evaluation report selects **Logistic Regression**. Its test-set metrics are read from `reports/model_comparison.csv` and displayed as reported; model scores are not calibrated and may not transfer to different time periods or regions. Note: XGBoost scored slightly higher on test accuracy (88.4% vs 87.2%) and test F1 (74.8% vs 73.3%), but Logistic Regression was selected because it had the highest validation PR-AUC (0.8237 vs 0.8230), and it is simpler, faster, and more interpretable for deployment.

## Technology

- **Frontend:** React, Vite, JavaScript, React Router, Axios, Recharts, Leaflet / React-Leaflet.
- **Backend:** Python, FastAPI, Pydantic, Uvicorn, SQLite.
- **ML/data:** scikit-learn, XGBoost, pandas, NumPy, joblib.

## Project structure

```text
backend/
  app.py                     FastAPI prediction, analytics, map, and history endpoints
data/
  README.md                  Dataset and local-history notes
dataset/
  FPA_FOD_20170508.sqlite    Local source dataset (not tracked)
frontend/
  src/
    components/               Shared shell, map, charts, feedback components
    pages/                    Landing, dashboard, prediction, map, analytics, history, about
    services/api.js            Axios API client
  package.json
models/
  wildfire_pipeline.joblib   Existing trained model pipeline
notebooks/
reports/                      Existing model comparison and feature reports
src/                          Existing ML training and feature modules
requirements.txt
README.md
```

## Setup

### Prerequisites

- Python 3.10+ and pip (use a Python/scikit-learn version compatible with the saved joblib model).
- Node.js 20+ and npm.
- The FPA-FOD SQLite dataset at `dataset/FPA_FOD_20170508.sqlite` for analytics and historical map records.
- The saved model at `models/wildfire_pipeline.joblib` for predictions. It is included in this repository; if it is missing, predictions return an explicit service-unavailable error until restored or retrained.

### Backend

From the project root (PowerShell):

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
uvicorn backend.app:app --reload
```

The API runs at `http://localhost:8000`; interactive Swagger documentation is at `http://localhost:8000/docs`. To change allowed browser origins, set `CORS_ORIGINS` to a comma-separated list before starting Uvicorn. By default, the Vite origins `http://localhost:5173` and `http://127.0.0.1:5173` are allowed.

### Frontend

In another terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open the URL printed by Vite (default `http://127.0.0.1:5173`). To point to another API origin, create `frontend/.env`:

```dotenv
VITE_API_URL=http://localhost:8000
```

Do not put secrets in frontend environment variables; Vite variables are public in the built client.

### Vercel deployment

The repository root is configured to expose the FastAPI instance at `backend.app:app` using Vercel's supported custom-entrypoint setting. Deploy the API as a Vercel project with the **repository root** as its Root Directory. The Vercel function configuration includes the saved model and report files; the SQLite source dataset is intentionally not bundled.

For the React UI, create a second Vercel project from the same repository and set its Root Directory to `frontend`. Set `VITE_API_URL` in the frontend project's environment variables to the backend deployment URL. Set `CORS_ORIGINS` in the backend project to the deployed frontend origin, for example `https://your-frontend.vercel.app`.

Vercel Functions have an ephemeral filesystem: prediction history uses `/tmp` there and is **not durable across instances or cold starts**. Use a hosted persistent database before relying on history in production. The 796 MB local wildfire SQLite database is not uploaded; dataset-backed analytics and map routes will report that the data is unavailable until an external data source is configured. See [Vercel's FastAPI deployment guide](https://vercel.com/docs/frameworks/backend/fastapi) and [function limits](https://vercel.com/docs/functions/limitations).

### Train the existing workflow

Training is not required when the saved pipeline is present. If you need to retrain, install the root Python requirements, put the dataset at the configured path, then run:

```powershell
python -m src.train
```

This runs the existing model comparison/tuning workflow and writes reports under `reports/` and the final pipeline under `models/`. It may take considerable time and memory. Do not run it as part of normal app startup.

### Environment variables

| Variable | Used by | Purpose |
|---|---|---|
| `CORS_ORIGINS` | FastAPI | Comma-separated allowed browser origins |
| `PREDICTION_HISTORY_PATH` | FastAPI | Optional SQLite history-file path; defaults to `data/prediction_history.sqlite` locally and `/tmp/prediction_history.sqlite` on Vercel |
| `VITE_API_URL` | Vite | Backend origin; development defaults to `http://localhost:8000`, production defaults to same-origin |

## Application features

- **Overview:** Project landing page and API/model/data availability.
- **Dashboard:** Actual source-dataset totals and cause counts, month/year trends, reported model evaluation, and real map records.
- **Cause prediction:** Validated discovery date/hour, state, location, and owner inputs sent to the saved pipeline. County is not collected because it is not an input feature in the existing model.
- **Incident map:** Actual source-record locations with cause-specific markers. Map clicks can populate prediction coordinates; a selected point is not represented as a recorded wildfire.
- **Analytics:** State and ownership aggregates, month/year trends, test metrics, and the reported confusion matrix.
- **Prediction history:** User-submitted model estimates stored locally in `data/prediction_history.sqlite`, distinct from actual source records; entries can be searched, filtered, and deleted.

If the dataset is missing, data-backed dashboard, analytics, and map endpoints return an explicit error instead of showing invented statistics or locations. Prediction can still work if the model artifact is present. If the model is missing, `/predict` reports that it is unavailable; the API does not fall back to a dummy predictor.

## API

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/health` | API, saved-model-file, and dataset-file availability |
| `POST` | `/predict` | Validate input, run existing model probabilities, persist prediction history |
| `GET` | `/dashboard` | Source counts, cause split, monthly/yearly trend, evaluation report |
| `GET` | `/analytics` | Dashboard data plus state and ownership aggregates |
| `GET` | `/wildfires` | Actual geolocated records; optional `state`/`year`, capped result limit |
| `GET` | `/history` | Search/filter locally saved predictions |
| `DELETE` | `/history/{prediction_id}` | Delete one locally saved prediction |
| `GET` | `/results` | Existing model comparison report |

Example request (time is hour-level because that is the resolution used by the current feature extractor):

```json
{
  "discovery_date": "2015-07-04",
  "hour": 12,
  "latitude": 37.77,
  "longitude": -119.42,
  "state": "CA",
  "owner": "PRIVATE"
}
```

The response includes the predicted cause and model-provided probability scores for both classes. Those scores are explicitly **not calibrated probabilities** in this project. For complete schemas and interactive requests, use Swagger UI at `/docs`.

## Screenshots

Screenshots are not included yet. Run the frontend and backend using the setup steps above to capture the dashboard, analytics, map, and prediction-result views.

## Validation

The project has no existing automated test suite. Validate the frontend with `npm run build`, and verify backend routes using `/docs` or a local API test against the actual saved model and dataset.

## Repository

[GitHub: asifcodes12/ML-US-Wildfires-Project](https://github.com/asifcodes12/ML-US-Wildfires-Project)
