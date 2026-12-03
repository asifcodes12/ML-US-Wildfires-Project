# React dashboard

The Vite application is the web interface for the existing US Wildfire Cause Prediction model and FastAPI backend.

From `frontend/`:

```powershell
npm install
npm run dev
```

By default the UI connects to `http://localhost:8000`. Set `VITE_API_URL` in `frontend/.env` to use another backend origin. The API allows the local Vite development origins by default; configure `CORS_ORIGINS` on the backend when using a different origin.

The interface includes the landing page, dataset dashboard, prediction form, actual-record map, analytics, prediction history, and project overview. The map uses OpenStreetMap tiles; an internet connection is required for tile loading.

Build the production bundle with `npm run build`.
