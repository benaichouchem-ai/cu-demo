FastAPI backend for Content Understanding demo

Quickstart

1) Create venv and install (from repo root):

   python -m venv .venv
   source .venv/Scripts/activate
   pip install -r backend/requirements.txt

2) Ensure .env is present at repo root with AZURE_AI_ENDPOINT and credentials.

3) Run server:

   uvicorn backend.app.main:app --reload --port 8000

Endpoints
- GET /api/analyzers
- GET /api/analyzers/{analyzer_id}
- POST /api/analyze (form: analyzer_id, file)
- GET /api/fetch_image?operation_location=...&image_id=...

CORS is enabled for convenience during development. For production lock down origins.
