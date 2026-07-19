# Project Chimera: Project Analysis & Competitive Edge

Project Chimera is an adaptive multi-agent orchestration engine designed to run locally on consumer-grade hardware. It solves the key limitations of standard AI models by using a local SQLite memory graph, a dynamic complexity classifier, and a closed-loop adversarial feedback system.

---

## 1. Target Audience: Who is Chimera For?

*   **Indie Developers & Hobbyists:** Developers who want an intelligent architectural assistant to audit their code for edge cases, race conditions, and system flaws before deployment.
*   **Students & Learners:** Builders managing projects with limited computing power and tight API budgets who need deep reasoning without paying premium model costs for every query.
*   **Power Users & Researchers:** Anyone looking to organize ideas non-linearly using a local memory graph that associates past concepts to discover unexpected connections.

---

## 2. Dynamic Routing: How Chimera Outperforms Standard Models

Traditional setups force a choice: use simple fast models that hallucinate on hard logic, or use premium reasoning models (like o1) that process every simple greeting or recipe using expensive reasoning paths.

Chimera uses a **4-category complexity classifier** to route requests efficiently:

```mermaid
graph TD
    A[User Input] --> B{Complexity Classifier}
    
    B -- Trivial (Greetings, basic tasks) --> C[Trivial Route: 1 Flash Call]
    B -- Simple (Everyday explanations, recipes) --> D[Simple Route: 1 Flash Call]
    
    B -- Technical (System designs, algorithms) --> E[Full Multi-Agent Loop]
    B -- Creative (Unconventional brainstorms) --> E
    
    E --> F[Principal Agent: Reframes Goal]
    F --> G[Archivist Agent: Fetches Memory Graph]
    G --> H[Divergent Agent: Maps Ideas]
    H --> I[Architect Agent: Builds Design]
    I --> J[Red Team Agent: Audits Design]
    
    J -- FATAL status --> H
    J -- Clear / Pass --> K[Executive Agent: Final Synthesis]
```

### The Cost & Latency Advantage

| Feature | Standard LLMs (e.g., GPT-4o) | Premium Reasoning Models (e.g., o1) | **Project Chimera** |
| :--- | :--- | :--- | :--- |
| **Simple Queries** | Fast, but still charges standard API rates. | Very slow (30s+), applies expensive reasoning. | **Near-instant. Skips agents. Saves up to 90% in token cost.** |
| **Complex Queries** | Single-pass answer; prone to missing edge cases. | Great logic, but expensive and completely non-transparent. | **5-agent adversarial check. Transparent phase tracking. Custom memory graph walks.** |
| **Hardware** | Cloud-only. | Cloud-only. | **RAM-optimized (aggressive GC) to run locally on 8GB RAM.** |

---

## 3. Core Capabilities & Value

### Adversarial Design Auditing (The Red Team Loop)
Before you write a single line of code, Chimera's internal **Red Team** agent audits your architectural proposals. If it flags a fatal flaw (e.g., race conditions, lockups, security vulnerabilities), it forces the **Divergent** and **Architect** agents to rewrite the plan. The user only gets the final, verified blueprint.

### Dynamic Knowledge Memory (The SQLite Graph)
Instead of forgetting everything when you clear your chat, Chimera stores concepts, facts, and design templates as nodes in a local SQLite graph database.
*   **Associative Memory Walks:** The engine uses random walks to pull up past related projects and ideas, creating connections that single-session chatbots miss.
*   **Local Privacy:** Your memory graph lives on your own disk, meaning your private designs stay yours.

### RAM & Budget Optimization
*   **Serial Execution:** Designed to execute sub-agents sequentially when running on local devices, protecting 8GB RAM systems from memory exhaustion.
*   **Automatic Garbage Collection:** Clears out old reasoning steps and inactive nodes dynamically to prevent backend crashes.
