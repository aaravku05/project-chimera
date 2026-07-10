# Project Chimera — AI Cognition OS

Project Chimera is an advanced, multi-agent AI operating system. Instead of simply generating text, it simulates a complex cognitive pipeline to synthesize robust solutions.

## The Cognitive Pipeline
1. **Divergent Agent (ADHD Mode):** Explores wild tangential connections and creative associative leaps pulled from the Memory Graph.
2. **Engineer Agent (The Architect):** Distills chaotic creativity into a pragmatic, structured system blueprint.
3. **Contrarian Agent (Red Team):** Ruthlessly attacks the engineering plan to find real-world bottlenecks, security flaws, and edge cases.
4. **Executive Synthesizer:** Merges all perspectives into a final, bulletproof directive.

## Local Development

### Requirements
- Python 3.10+
- Node.js 18+

### 1. Backend (FastAPI)
```bash
cd backend
python -m venv .venv
source .venv/Scripts/activate  # (Windows)
pip install -r requirements.txt
# Copy .env.example to .env and add your Google AI Studio API key
python -m uvicorn app.main:app --reload
```

### 2. Frontend (React/Vite)
```bash
cd frontend
npm install
npm run dev
```

---

## Deployment (Supabase + Render + Vercel)

### 1. Database (Supabase)
- Create a new Supabase project.
- Get the Connection String (URI) and your Anon Key.
- Add them to your Render Environment Variables.

### 2. Backend (Render)
- Connect your GitHub repo to Render as a **Web Service**.
- Build Command: `pip install -r requirements.txt`
- Start Command: `gunicorn app.main:app -w 1 -k uvicorn.workers.UvicornWorker --bind 0.0.0.0:$PORT`
- Set Environment Variables:
  - `CHIMERA_GOOGLE_API_KEY`: Your Gemini API Key
  - `CHIMERA_DATABASE_URL`: `postgresql+asyncpg://...` (from Supabase)
  - `CHIMERA_FRONTEND_URL`: Your Vercel domain (once deployed)

### 3. Frontend (Vercel)
- Import the `frontend` folder into Vercel.
- Set Environment Variable:
  - `VITE_API_URL`: Your Render backend URL (e.g. `https://chimera-backend.onrender.com`)
- Deploy!
