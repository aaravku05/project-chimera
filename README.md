# Project Chimera — AI Cognition OS

Chimera isn't just another AI wrapper. It is an advanced, deterministic **multi-agent orchestration engine**. 

Standard AI gives you 1 API call of thought. Chimera spends up to **13 distinct API calls** thinking about your problem, arguing with itself, and rewriting its architecture before it types a single word to the user. It is slower, it is computationally heavy, and the results are bulletproof.

## The 6-Agent Cognitive State Machine
Instead of a single prompt, your input triggers a rigorous loop:

1. **The Classifier:** Determines if the prompt is trivial or requires the heavy compute engine.
2. **The Principal (Meta-Reasoning):** Interrogates the premise to prevent XY problems and extracts the *true* objective.
3. **The Divergent (ADHD Mode):** Explores wild tangential connections and creative associative leaps pulled from the vectorized Memory Graph.
4. **The Architect (Engineer):** Distills chaotic creativity into a pragmatic, structured system blueprint.
5. **The Red Team (Contrarian):** Ruthlessly attacks the engineering plan for real-world bottlenecks, security flaws, and edge cases. *(If it finds a FATAL flaw, it forces the previous 3 agents to loop and try again).*
6. **The Executive (Synthesizer):** A CTO-level node that merges all perspectives, resolves conflicts, and outputs the final, vetted directive.
* *(Background)* **The Memory Extractor:** Parses the final response and injects the learned concepts back into the SQLite/PostgreSQL Knowledge Graph.

---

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
# Set CHIMERA_JWT_SECRET_KEY to a secure random string!
python -m uvicorn app.main:app --reload
```

### 2. Frontend (React/Vite)
```bash
cd frontend
npm install
npm run dev
```

---

## Deployment (Production Mode)

### 1. Database (PostgreSQL / Supabase)
While Chimera defaults to local SQLite for testing, production multi-user environments require PostgreSQL to prevent database locks.
- Create a new Supabase project (or run Postgres on a Linux VPS).
- Get the Connection String.
- In your backend `.env`, set: `CHIMERA_DATABASE_URL="postgresql+asyncpg://..."`

### 2. Backend (Render / VPS)
- Connect your GitHub repo to a cloud provider.
- Build Command: `pip install -r requirements.txt`
- Start Command: `gunicorn app.main:app -w 4 -k uvicorn.workers.UvicornWorker --bind 0.0.0.0:$PORT`
- Required Environment Variables:
  - `CHIMERA_GOOGLE_API_KEY`
  - `CHIMERA_DATABASE_URL`
  - `CHIMERA_JWT_SECRET_KEY`
  - `CHIMERA_FRONTEND_URL` (For CORS)

### 3. Frontend (Vercel / Cloudflare Pages)
- Import the `frontend` folder.
- Set Environment Variable:
  - `VITE_API_URL`: Your backend URL (e.g., `https://chimera-api.yourdomain.com`)
- Deploy!

---

## License

**Copyright (c) 2026. All Rights Reserved.**

This project and its source code are proprietary and confidential. No license is granted to copy, distribute, modify, or use this software without explicit written permission from the owner.
