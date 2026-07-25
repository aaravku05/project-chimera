# 🤖 AI Agent Briefing Document: Project Chimera (Cognition OS)

Welcome to **Project Chimera**! This document provides a complete, 360-degree technical briefing for any AI agent collaborating on, maintaining, or extending the Chimera codebase.

---

## 🎯 Executive Overview

**Project Chimera** is a deterministic, high-concurrency **Multi-Agent Cognitive Operating System** designed for deep systems architecture, adversarial code auditing, and non-linear associative knowledge mapping.

Unlike standard single-pass LLM wrappers, Chimera routes prompts through a dynamic complexity pipeline:
- **Trivial/Greetings:** Resolved instantly via 1 high-speed model call.
- **Complex Engineering/Strategy:** Triggers an explicit **6-Agent Cooperative Loop** (up to 13 sub-call reasoning iterations) where specialized agents debate, audit, and synthesize before returning a response.

---

## 🏗️ System Architecture & Cognitive Pipeline

```mermaid
graph TD
    User([User Prompt]) --> Classifier{Complexity Classifier}
    Classifier -- Trivial/Greeting --> FastHandler[Single-Pass Flash Handler]
    Classifier -- Technical/Creative --> Pipeline[Multi-Agent Pipeline]

    subgraph Pipeline [6-Agent Cognitive State Machine]
        Archivist[1. Archivist: Memory Graph Query] --> Principal[2. Principal: Meta-Reasoning]
        Principal --> Divergent[3. Divergent: Associative Brainstorming]
        Divergent --> Architect[4. Architect: Blueprint Structuring]
        Architect --> RedTeam[5. Red Team: Adversarial Audit]
        RedTeam -- FATAL Flaw Found --> Architect
        RedTeam -- Approved --> Executive[6. Executive: CTO Synthesis]
    end

    Executive --> MemoryExtractor[Memory Extractor: SQLite Graph Injection]
    Executive --> Output([User Response Stream])
```

### The 6 Cognitive Agent Nodes:
1. **The Archivist:** Queries the local SQLite/PostgreSQL associative memory graph for past session concept leaps.
2. **The Principal (Meta-Reasoning):** Interrogates prompt premises to prevent XY problems and re-frames objectives.
3. **The Divergent (ADHD Brainstorming):** Generates tangential cross-domain concepts and alternative approaches.
4. **The Architect (Structuring):** Distills divergent ideas into structured technical blueprints or narrative scenes.
5. **The Red Team (Contrarian Audit):** Pressure-tests blueprints for fatal vulnerabilities, race conditions, or logic gaps. *(Triggers a re-think loop if a FATAL flaw is detected).*
6. **The Executive (CTO Synthesizer):** Evaluates node arguments, resolves conflicts, and outputs the final response.

---

## 💻 Tech Stack & Codebase Structure

### Backend (`/backend`)
- **Framework:** FastAPI with Uvicorn / Gunicorn.
- **AI Engine:** Google Gemini Flash Lite via `@google/genai` / REST SDK.
- **Database:** Async SQLAlchemy supporting both SQLite (local development) and PostgreSQL / Supabase (production).
- **Authentication:** JWT Bearer authentication with PBKDF2 password hashing and administrator clearance gate (`is_approved`).
- **Memory Engine:** SQLite Graph Engine storing concept nodes and associative edges per workspace.

### Key Backend Files:
- [backend/app/main.py](file:///c:/CHIMERA%20FINAL/backend/app/main.py) — FastAPI entry point, CORS, SSE streams, & router declarations.
- [backend/app/agents.py](file:///c:/CHIMERA%20FINAL/backend/app/agents.py) — 6-Agent cognitive state machine, prompt templates, and streaming handlers.
- [backend/app/api/auth.py](file:///c:/CHIMERA%20FINAL/backend/app/api/auth.py) — User registration, login, and JWT token issuance.
- [backend/app/api/admin.py](file:///c:/CHIMERA%20FINAL/backend/app/api/admin.py) — User approval gates, rate limit adjustments (RPM/RPD), and user deletion.
- [backend/app/api/memory.py](file:///c:/CHIMERA%20FINAL/backend/app/api/memory.py) — Memory graph concepts query & node deletion.

---

### Frontend (`/frontend`)
- **Framework:** React 19, TypeScript, Vite.
- **Styling:** Vanilla CSS design system (`index.css`) + Tailwind CSS v4.
- **Aesthetic:** **Heavy Glassmorphism** (`backdrop-filter: blur(28px) saturate(190%)`), dynamic multi-layered animated plasma light orbs, glossy floating cards, and dark/light adaptive branding.

### Key Frontend Components:
- [frontend/src/components/ChimeraLogo.tsx](file:///c:/CHIMERA%20FINAL/frontend/src/components/ChimeraLogo.tsx) — Official theme-adaptive vector SVG brand mark & typography component.
- [frontend/src/components/ChatConsole.tsx](file:///c:/CHIMERA%20FINAL/frontend/src/components/ChatConsole.tsx) — Main shell, floating heavy glass header, pipeline HUD, starter grid, and floating prompt dock.
- [frontend/src/components/Sidebar.tsx](file:///c:/CHIMERA%20FINAL/frontend/src/components/Sidebar.tsx) — Translucent glass workspace drawer, thread switcher, and active glow accent.
- [frontend/src/components/MindView.tsx](file:///c:/CHIMERA%20FINAL/frontend/src/components/MindView.tsx) — Live telemetry drawer, entropy meter, logic shield, and concept pill cloud.
- [frontend/src/components/AuthView.tsx](file:///c:/CHIMERA%20FINAL/frontend/src/components/AuthView.tsx) — Cinematic login/register screen with floating glass auth card.
- [frontend/src/components/AdminDashboard.tsx](file:///c:/CHIMERA%20FINAL/frontend/src/components/AdminDashboard.tsx) — Administrative user clearance & limit management dashboard.
- [frontend/src/index.css](file:///c:/CHIMERA%20FINAL/frontend/src/index.css) — Heavy glassmorphism classes (`glass-card-heavy`, `glass-panel`, `glass-pill`), plasma keyframe animations, and custom scrollbar styles.

---

## 🎨 UI/UX & Design Tokens

| Token / Class | Specification | Purpose |
| :--- | :--- | :--- |
| `.glass-card-heavy` | `backdrop-filter: blur(28px) saturate(190%)`, `bg-white/65` / `bg-zinc-950/65`, light-refracting border | Primary chat messages, telemetry modals, and auth cards |
| `.glass-panel` | `backdrop-filter: blur(24px) saturate(180%)`, frosted translucent background | Floating navbar, sidebar drawer, and pipeline HUD |
| `.glass-pill` | Translucent pill container with subtle shadow | Status badges, agent tags, and memory concepts |
| `.animate-plasma-1` | 14s smooth translation, scaling & rotation keyframe animation | Floating background ambient plasma light orbs |
| `<ChimeraLogo />` | Vector SVG gradient sphere (`#d946ef` → `#6366f1`), bold typography, dark/light mode responsive | Unified brand logo across all surfaces |

---

## ⚙️ Environment Variables

### Backend (`/backend/.env`)
```env
CHIMERA_GOOGLE_API_KEY="AIzaSy..."
CHIMERA_JWT_SECRET_KEY="your-secure-random-secret-key"
CHIMERA_DATABASE_URL="sqlite+aiosqlite:///./chimera.db" # Or postgresql+asyncpg://...
CHIMERA_FRONTEND_URL="http://localhost:5173"
```

### Frontend (`/frontend/.env`)
```env
VITE_API_URL="http://localhost:8000"
```

---

## 🚀 Key Commands

- **Run Frontend Dev Server:** `cd frontend && npm run dev`
- **Build Frontend Bundle:** `cd frontend && npm run build`
- **Run Backend Server:** `cd backend && uvicorn app.main:app --reload`
- **Git Commit & Push:** `git commit -m "..." && git push origin main`

---

## 📌 Development Guidelines for AI Agents

1. **Preserve Design Excellence:** Maintain heavy glassmorphism aesthetics, dynamic dark/light mode contrast, and smooth micro-animations.
2. **Never Break API Contracts:** Keep FastAPI router definitions, SSE stream events, and JWT authentication checks synchronized with the frontend hooks.
3. **Use Component Abstractions:** Use `<ChimeraLogo />` for branding instead of raw ad-hoc text or temporary SVG code.
4. **Verify Build Correctness:** Always run `npm run build` after modifying frontend code to ensure zero TypeScript or Vite bundle errors.
