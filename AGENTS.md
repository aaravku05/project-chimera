# AGENTS.md

## Repository Overview
Project Chimera is a multi-agent cognition system with:
- **Backend**: FastAPI + SQLAlchemy (SQLite for local, PostgreSQL for production)
- **Frontend**: React 19 + TypeScript + Vite
- **Primary goal**: route simple prompts cheaply and complex prompts through a structured multi-agent reasoning pipeline.

## Key Directories
- `/home/runner/work/project-chimera/project-chimera/backend` — API, agent pipeline, auth, memory, tests
- `/home/runner/work/project-chimera/project-chimera/frontend` — React UI, chat console, admin/dashboard views
- `/home/runner/work/project-chimera/project-chimera/docs` — supporting documentation

## Local Development
### Backend
1. `cd /home/runner/work/project-chimera/project-chimera/backend`
2. `python -m venv .venv`
3. Activate venv (`source .venv/bin/activate` on Linux/macOS, `.venv\\Scripts\\activate` on Windows)
4. `pip install -r requirements.txt`
5. Create `.env` from `.env.example`
6. Run: `uvicorn app.main:app --reload`

### Frontend
1. `cd /home/runner/work/project-chimera/project-chimera/frontend`
2. `npm install`
3. Run dev server: `npm run dev`

## Validation Commands
- Frontend lint: `cd frontend && npm run lint`
- Frontend build: `cd frontend && npm run build`
- Backend tests: `cd backend && python -m pytest`

## Agent Working Rules
- Keep changes small and scoped to the requested task.
- Preserve existing API contracts between frontend and backend.
- Do not commit secrets; use environment variables for credentials.
- Prefer existing project patterns over introducing new frameworks/tools.
- For UI updates, preserve the current glassmorphism visual language.
- Update docs when behavior or workflows materially change.

## Environment Variables (names only)
Backend:
- `CHIMERA_GOOGLE_API_KEY`
- `CHIMERA_JWT_SECRET_KEY`
- `CHIMERA_DATABASE_URL`
- `CHIMERA_FRONTEND_URL`

Frontend:
- `VITE_API_URL`
