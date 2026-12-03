# React dashboard

The Vite application is the web interface for the existing US Wildfire Cause Prediction model and FastAPI backend.

From `frontend/`:

```powershell
npm install
npm run dev
```

During development, the UI connects to `http://localhost:8000`. Set `VITE_API_URL` in `frontend/.env` to use another backend origin. In a production build, the default is same-origin; set `VITE_API_URL` when the API is deployed separately. Configure `CORS_ORIGINS` on the backend to allow the deployed frontend origin.

The interface includes the landing page, dataset dashboard, prediction form, actual-record map, analytics, prediction history, and project overview. The map uses OpenStreetMap tiles; an internet connection is required for tile loading.

Build the production bundle with `npm run build`.

For Vercel, deploy `frontend/` as a separate project with its Root Directory set to `frontend`. Set `VITE_API_URL` to the deployed backend origin in that project's environment variables.
