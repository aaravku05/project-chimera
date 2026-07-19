# Project Chimera: Strategic Rollout Plan

## Executive Summary
This document outlines the step-by-step rollout plan for Project Chimera, moving from the current local MVP state to a production-ready, globally accessible web application. Since Chimera operates on the Google AI Studio Free Tier and uses a local SQLite database, the rollout strategy is designed to minimize infrastructure costs while maximizing stability.

---

## Phase 1: Local Hardening & Final QA (Current Stage)
* **Objective:** Ensure the system is completely stable for the initial presentation.
* **Key Actions:**
  - ✅ **Codebase Cleanup:** Debug scripts moved, binaries removed from Git.
  - ✅ **UI/UX Audit:** Chat phase states properly displayed; responsive design tested.
  - ✅ **Cost Optimization:** Validated that the dynamic routing leverages the Free Tier API perfectly.
* **Success Criteria:** The application runs flawlessly on the local 8GB RAM development machine without database locks or API rate limits.

---

## Phase 2: Containerization & CI/CD Pipeline (Weeks 1-2)
* **Objective:** Remove the "works on my machine" dependency and automate deployments.
* **Key Actions:**
  - **Dockerization:** Create a `Dockerfile` for the FastAPI backend and a multi-stage build for the React frontend (using Nginx). Add a `docker-compose.yml` for unified local execution.
  - **Database Migration Framework:** Implement Alembic for SQLite schema migrations so the database can evolve without data loss.
  - **CI/CD Setup:** Configure GitHub Actions to automatically run syntax checks (like our `_check.py`) and build the Docker image whenever code is pushed to the `main` branch.
* **Success Criteria:** A single command (`docker-compose up`) boots the entire application, and GitHub automatically verifies all new commits.

---

## Phase 3: Infrastructure Deployment (Weeks 3-4)
* **Objective:** Deploy Chimera to the cloud securely.
* **Backend Hosting (Render or Fly.io):**
  - Deploy the FastAPI backend.
  - Mount a persistent volume for the SQLite `chimera.db` to ensure memory graphs survive server restarts.
  - Configure environment variables (`CHIMERA_JWT_SECRET`, `GEMINI_API_KEY`).
* **Frontend Hosting (Vercel or Netlify):**
  - Deploy the React frontend.
  - Configure `VITE_API_URL` to point to the secure backend domain.
* **Security & Domain:**
  - Attach a custom domain.
  - Enforce SSL/TLS (HTTPS) everywhere.
  - Validate CORS policies so only the frontend domain can hit the backend API.
* **Success Criteria:** Chimera is accessible publicly via URL, with user authentication and database persistence functioning exactly as they do locally.

---

## Phase 4: Scaling & Enterprise Hardening (Months 2-3)
* **Objective:** Prepare the system for multi-tenant concurrent users.
* **Database Upgrade:** 
  - Migrate from SQLite to PostgreSQL. SQLite's WAL mode is fast, but true concurrent writes from multiple users require a dedicated database server (e.g., Supabase or Neon).
* **API Rate Limiting:** 
  - Offload rate limiting from in-memory tracking to Redis to handle load balancing.
* **Monitoring & Alerts:**
  - Integrate Sentry for error tracking.
  - Set up UptimeRobot to monitor server health.
* **Success Criteria:** The system can handle 10+ concurrent users generating complex prompts simultaneously without crashing or hitting API rate limits.

---

## Phase 5: Chimera Mobile (Months 4-6)
* **Objective:** Bring the Chimera experience to iOS and Android.
* **Key Actions:**
  - Execute the Flutter Architecture Plan (`chimera_flutter_architecture.md`).
  - Implement local caching on the device to reduce redundant API calls.
  - Launch an alpha testing program for mobile users.
* **Success Criteria:** Chimera is published to TestFlight (iOS) and Google Play Console (Android) for initial beta users.
