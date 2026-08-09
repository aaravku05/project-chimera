# Project Chimera — AI Cognition OS

Chimera is an advanced, deterministic **multi-agent orchestration engine**. Unlike standard single-prompt LLM wrappers, Chimera implements a multi-stage cognitive pipeline that interrogates, structures, and refines outputs across multiple distinct agent personas before returning a final response. It prioritizes precision, architectural correctness, and robust reasoning over raw speed.

## Cognitive Architecture

The system utilizes a 6-stage Cognitive State Machine for prompt processing:

1. **The Classifier:** Analyzes the prompt complexity to determine if standard processing or the heavy multi-agent engine is required.
2. **The Principal (Meta-Reasoning):** Evaluates the user's core intent to prevent XY problems and establish clear objective boundaries.
3. **The Divergent (Lateral Thinking):** Injects associative creativity, querying the vectorized Memory Graph for tangential context.
4. **The Architect (Engineering):** Synthesizes the creative and contextual data into a pragmatic, structured technical blueprint.
5. **The Red Team (Validation):** Critiques the engineering plan for edge cases, security flaws, and bottlenecks, forcing a pipeline loop if fatal flaws are detected.
6. **The Executive (Synthesis):** Resolves conflicts across the agent pipeline and produces the final, polished response for the user.
* *(Background)* **The Memory Extractor:** Asynchronously parses the final response and updates the persistent Knowledge Graph (SQLite/PostgreSQL) with newly learned concepts.

---

## Technical Stack

- **Backend:** Python 3.11+, FastAPI, SQLAlchemy (Async), Uvicorn
- **Frontend:** TypeScript, React, Vite, TailwindCSS
- **Database:** PostgreSQL (Production) / SQLite (Local Development)
- **AI Integration:** Google Gemini 2.5 Pro (via Google AI Studio)
- **Infrastructure:** Docker, Docker Compose, Nginx

---

## Local Development Setup

### Requirements
- Docker and Docker Compose (Recommended)
- Python 3.11+ (For manual backend execution)
- Node.js 20+ (For manual frontend execution)

### Quick Start (Docker)
The easiest way to run Chimera locally is using Docker Compose:

```bash
# 1. Clone the repository
git clone https://github.com/aaravku05/project-chimera.git
cd project-chimera

# 2. Configure Environment Variables
cp docker.env.example .env
# Edit .env with your Google Gemini API Key and desired passwords

# 3. Build and Start the Stack
docker compose up -d --build
```
The application will be available at `http://localhost`.

### Manual Execution

**Backend (FastAPI)**
```bash
cd backend
python -m venv .venv
source .venv/Scripts/activate  # (Windows)
pip install -r requirements.txt
python -m uvicorn app.main:app --reload
```

**Frontend (Vite)**
```bash
cd frontend
npm install
npm run dev
```

---

## Production Deployment

Chimera is fully containerized and production-ready for deployment to any Linux VPS or Azure Virtual Machine.

1. **Database:** The `docker-compose.yml` file automatically provisions an isolated PostgreSQL container with a persistent data volume.
2. **Routing:** Nginx serves the compiled Vite frontend and reverse-proxies `/api` requests to the FastAPI backend, eliminating CORS issues.
3. **Security:** Ensure `CHIMERA_JWT_SECRET_KEY` and database passwords are set to secure random strings in your `.env` file before deployment.

To deploy to a server:
```bash
git clone https://github.com/aaravku05/project-chimera.git
cd project-chimera
cp docker.env.example .env
nano .env  # Configure your server IP/Domain and secrets
docker compose up -d --build
```

---

## License

**Copyright (c) 2026. All Rights Reserved.**

This project and its source code are proprietary and confidential. No license is granted to copy, distribute, modify, or use this software without explicit written permission from the owner.
