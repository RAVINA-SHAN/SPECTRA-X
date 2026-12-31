# SPECTRA-X
Intelligent Signal Quality Monitoring and Eb/N0 Estimation System: FastAPI receiver, React dashboard, MATLAB sender.

**Status:** backend and dashboard tested locally. MATLAB scripts have **not** been run, and are not yet connected to the
simulation project. Cloud deployment and the Docker build have **not** been tested. There is no public URL yet.

## Run locally (Python 3.11+, Node 22)
    python -m venv .venv && . .venv/bin/activate      # Windows: .venv\Scripts\activate
    pip install -r requirements-dev.txt
    npm ci && npm run build
    uvicorn backend.app.main:app --port 8000          # open http://localhost:8000
    pytest

Demo data (synthetic, kept separate): start the server with `ALLOW_DEMO=true`, run `python tools/demo_sender.py`,
then choose "Demo data" in the header.

## MATLAB
    addpath matlab
    setenv('SPECTRAX_URL','http://localhost:8000')
    failed = matlab_telemetry_sender(results, 'run01')   % results: struct array from your simulation
Live, one result per second: `matlab_live_stream(@() my_trial(), 'live01', 300)` where `my_trial` is your simulation.
Test without MATLAB: `python tools/demo_live.py` (synthetic, shown under "Demo data").
See `matlab/matlab_telemetry_sender.m` for the fields. [Telemetry format](docs/TELEMETRY.md).

## Settings
| Variable | Purpose |
|---|---|
| API_KEY | Protects writes; mandatory when APP_ENV=production |
| DATABASE_URL | SQLite by default; a PostgreSQL URL in production |
| CORS_ORIGINS | Allowed browser origins (not needed when the API serves the dashboard) |
| ALLOW_DEMO | Accept demo packets |
| REFERENCE_CHECK | per_sample or off |

Reads are public: anyone with the link can view stored results.

## Deploy (Render + hosted PostgreSQL)
1. Create a PostgreSQL database (a free host's local disk is not persistent).
2. In Render create a Blueprint from this repository; set API_KEY and DATABASE_URL.
3. In GitHub add secret `RENDER_DEPLOY_HOOK` and variable `PUBLIC_URL`.
4. Push to `main`: checks run, then deployment, then a check that the new commit is live.
