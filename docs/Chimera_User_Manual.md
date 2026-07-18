# Project Chimera: The Official User Guide

## 1. What is Chimera?
Chimera is **not** a chatbot. It is a highly opinionated, multi-agent Artificial Intelligence Operating System designed for executive-level decision making and complex systems architecture. 

Unlike standard AI models (like ChatGPT or Claude) that read your prompt and instantly output a "best guess" response, Chimera operates on a **rigorous cognitive state machine**. When you submit a prompt, Chimera spends up to 13 distinct API calls arguing with itself. It brainstorms, engineers a solution, ruthlessly attacks its own solution for flaws, and forces a rewrite if the system fails its own internal QA.

The result is computationally heavy, slower to generate, but mathematically and structurally bulletproof.

---

## 2. What is Chimera Meant For?
Chimera is designed for high-stakes, high-complexity tasks where failure is unacceptable. 

**✅ Perfect Use Cases:**
*   **Systems Architecture:** Designing databases, cloud infrastructure, or API schemas.
*   **Business Strategy:** Evaluating the legal, financial, and technical risks of a new product launch.
*   **Complex Problem Solving:** Debugging systemic failures in large codebases.
*   **Creative Engineering:** Brainstorming completely novel approaches to existing industry bottlenecks.

**❌ What NOT to use Chimera for:**
*   **Trivial Questions:** Asking "How do I make tea?" or "What is the capital of France?" will trigger the massive cognitive engine to over-engineer a simple factual response (e.g., designing a thermodynamic vacuum extraction system for your tea).
*   **Instant Answers:** Chimera takes time to "think." If you need an answer in 1 second, use a standard AI.

---

## 3. How to Use Chimera (What to Ask)

Because Chimera features a built-in **Principal Agent** (an automated Prompt Engineer that reframes your requests to prevent the "XY Problem"), you do not need to be a master prompt engineer to get good results. However, giving Chimera proper constraints yields the best outcomes.

### The "Bad" Prompt (Too Simple)
> *"Write a Python script to scrape a website."*
**Why it’s bad:** It lacks context. Chimera will aggressively over-engineer the solution because it has to guess your scaling limits, budget, and target.

### The "Good" Prompt (Context & Constraints)
> *"I need to extract price data from 3 competitor e-commerce sites daily. The sites use dynamic React rendering and aggressive Cloudflare rate-limiting. Design a scalable, stealthy architecture to accomplish this on a budget of $50/month, and provide the Python code for the primary ingestion node."*
**Why it’s good:** You provided the goal, the technical constraints, and the budget. The **Red Team** agent will actively hunt for flaws in the scraping architecture specifically based on that $50 limit and Cloudflare bypass.

---

## 4. Understanding the Output
When you submit a prompt, you will see Chimera's brain working in real-time. Do not panic if the agents argue with each other; this is by design.

1.  **The Principal:** You will see this agent rewrite your initial prompt into a stricter "True Objective."
2.  **The Divergent:** You will see wild, lateral ideas pulled from the Memory Graph.
3.  **The Architect:** You will see pragmatic blueprints.
4.  **The Red Team:** You might see the Red Team output a **FATAL** status. If this happens, the system will pause and loop back to the Divergent agent to rewrite the architecture. This is Chimera successfully preventing a failure.
5.  **The Executive Decision:** The final output you read. This is the only response you need to act on; everything prior was internal debate.

---
*Generated for Project Chimera by the Antigravity System.*
