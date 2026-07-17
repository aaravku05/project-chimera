# Project Chimera: Technical Architecture Handbook

Welcome to the internal blueprint of **Project Chimera**. This document outlines the backend mechanics, data flows, and theoretical models that power the AI Cognition Operating System.

## The Cognitive Pipeline
When a user submits a prompt, it does not go straight to a language model. Instead, it enters a `ChimeraOrchestrator` which manages a state-machine of specialized LangChain/Pydantic Agents.

### 1. Divergent Exploration (The "ADHD" Module)
- **Engine:** `DivergentAgent`
- **Function:** Break the prompt down and find non-linear, cross-domain analogies.
- **Memory Injection:** Before this agent fires, the system optionally queries the `MemoryGraphService` to pull random semantic nodes from the SQLite database. This forces the agent to synthesize the current prompt with a random past conversation (e.g., merging "Startups" with "Biology"), resulting in highly novel outputs.

### 2. Engineering Structuring
- **Engine:** `EngineerAgent`
- **Function:** Takes the chaotic output of the Divergent Agent and grounds it in reality.
- **Operation:** It specifically looks for technical frameworks, architectural patterns, and real-world tools (like WebRTC, React, FastAPI, ZKP) to make the wild idea actually buildable.

### 3. Contrarian Debate (Red Team)
- **Engine:** `ContrarianAgent`
- **Function:** Adversarial stress-testing.
- **Operation:** It acts as a malicious actor or a cynical senior engineer. It reads the Engineer's plan and actively searches for security vulnerabilities, scalability limits, and logical fallacies.

### 4. Executive Synthesis
- **Engine:** `SynthesizerAgent`
- **Function:** Polish and Output.
- **Operation:** It compiles the divergent ideas, the technical blueprints, and the red-team criticisms into a single, cohesive, formatted markdown document that is streamed back to the user via Server-Sent Events (SSE).

## The Global Memory Graph
Standard Retrieval-Augmented Generation (RAG) relies on heavy vector databases (like Pinecone or Weaviate) to find "similar" context. Chimera was built to run efficiently under an 8GB RAM constraint, so it uses a **Semantic Graph in SQLite**.

- **Nodes (`NodeModel`):** Represent core concepts (e.g., `#WebRTC`, `#Dopamine`).
- **Edges (`EdgeModel`):** Represent how concepts link together.
- **The Magic:** Instead of finding *similar* vectors, Chimera purposely does a "Random Walk" through the graph to pull *dissimilar* concepts to force creative collisions.

## System Architecture
- **Backend:** FastAPI (Python). Handles the SSE streaming pipeline, JWT authentication, and rate-limiting.
- **Frontend:** React + Vite + TailwindCSS. Uses a custom `useCognitionStream` hook to parse the SSE stream chunk-by-chunk and map it to the "Mind View" visualizer.
- **Database:** Local SQLite (`chimera.db`) managed by SQLAlchemy async sessions.

***
*Designed and built by Aarav Kumar.*
