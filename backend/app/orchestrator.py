"""
Orchestrator & Synthesizer (Module 3)
=====================================
The main cognition state machine. It orchestrates the sequence of
Divergent -> Engineer -> Contrarian -> Synthesizer agents.

Features:
  - Trivial prompt short-circuit (single lightweight call)
  - Memory graph integration (writes concepts to SQLite after each run)
  - Aggressive garbage collection for 8GB RAM systems
  - Retry logic with exponential backoff on the synthesis stream
"""

import json
import gc
import asyncio
import logging
from typing import AsyncGenerator, List, Optional

from google.genai import types
from google.genai.errors import ServerError, ClientError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.sql.expression import func

from app.agents import (
    client,
    PRO_MODEL,
    FLASH_MODEL,
    classify_prompt,
    run_trivial_response,
    run_simple_response,
    run_principal_agent,
    run_divergent_agent,
    run_engineer_agent,
    run_contrarian_agent,
    _call_with_retry,
)
from app.models.domain import GraphNode, GraphEdge, EdgeRelation
from app.memory import MemoryGraphService, DivergentMemoryEngine, NodeModel
from app.config import settings

logger = logging.getLogger(__name__)


class ChimeraOrchestrator:
    """
    The central cognitive loop for the system.
    Coordinates sub-agents, writes to the memory graph, and enforces RAM constraints.
    """

    def __init__(self, db_session: Optional[AsyncSession] = None, workspace_id: Optional[str] = None):
        self.db_session = db_session
        self.workspace_id = workspace_id

    async def _extract_and_store_concepts(self, user_prompt: str, synthesis: str) -> List[GraphNode]:
        """
        After a pipeline run, extract 3-5 key concepts from the synthesis
        and store them in the SQLite memory graph for future associative leaps.
        """
        if not self.db_session:
            return []

        try:

            extraction_result = await _call_with_retry(
                model=FLASH_MODEL,
                contents=(
                    f"User prompt: {user_prompt}\n\n"
                    f"AI Synthesis:\n{synthesis[:1500].rsplit(' ', 1)[0]}\n\n"  # Safely cap to protect RAM
                    "Extract exactly 3-5 key concepts from this. "
                    "Return ONLY a JSON array of objects with 'label' and 'content' fields. "
                    "Labels should be 1-3 words. Content should be a single sentence. "
                    "Example: [{\"label\": \"Edge Caching\", \"content\": \"Distribute cache nodes close to IoT sensors\"}]"
                ),
                config=types.GenerateContentConfig(
                    temperature=0.1,
                    system_instruction="You extract key concepts from text. Return valid JSON only. No markdown fences.",
                ),
            )

            # Parse the JSON response
            import re
            json_match = re.search(r'\[.*\]', extraction_result, re.DOTALL)
            if not json_match:
                return []

            concepts_data = json.loads(json_match.group())
            graph_service = MemoryGraphService(self.db_session)
            stored_nodes: List[GraphNode] = []

            for concept in concepts_data[:5]:  # Hard cap at 5
                label = concept.get("label", "").strip()
                content = concept.get("content", "").strip()
                if not label:
                    continue

                node = GraphNode(workspace_id=self.workspace_id, label=label, content=content)
                # Deduplicate: check for existing node with same label (case-insensitive)
                existing_stmt = select(NodeModel).where(
                    NodeModel.workspace_id == self.workspace_id,
                    func.lower(NodeModel.label) == label.lower()
                ).limit(1)
                existing = (await self.db_session.execute(existing_stmt)).scalar_one_or_none()
                if existing:
                    # Boost weight instead of creating a duplicate
                    existing.weight = min(existing.weight + 0.5, 100.0)
                    await self.db_session.commit()
                    stored_nodes.append(existing.to_domain())
                    continue

                await graph_service.add_concept(node)
                stored_nodes.append(node)

            # Link consecutive concepts
            for i in range(len(stored_nodes) - 1):
                edge = GraphEdge(
                    workspace_id=self.workspace_id,
                    source_id=stored_nodes[i].id,
                    target_id=stored_nodes[i + 1].id,
                    relation=EdgeRelation.RELATES_TO,
                )
                await graph_service.link_concepts(edge)

            logger.info(f"[Chimera Memory] Stored {len(stored_nodes)} concepts from pipeline run.")
            return stored_nodes

        except Exception as e:
            logger.warning(f"[Chimera Memory] Concept extraction failed (non-fatal): {e}")
            return []

    async def _get_memory_leaps(self, user_prompt: str = "") -> List[GraphNode]:
        """Fetch associative leaps from the memory graph for the Divergent Agent."""
        if not self.db_session or not self.workspace_id:
            return []

        try:
            # Try keyword-based lookup first for relevant associative leaps
            core_concept_id = "__random__"
            if user_prompt:
                keywords = [w for w in user_prompt.lower().split() if len(w) > 3][:5]
                for keyword in keywords:
                    stmt = select(NodeModel).where(
                        NodeModel.workspace_id == self.workspace_id,
                        func.lower(NodeModel.label).contains(keyword)
                    ).limit(1)
                    result = await self.db_session.execute(stmt)
                    match = result.scalar_one_or_none()
                    if match:
                        core_concept_id = match.id
                        break

            engine = DivergentMemoryEngine(self.db_session)
            leaps = []
            for _ in range(3):
                leap = await engine.get_associative_leaps(core_concept_id, self.workspace_id, distraction_probability=0.5)
                if leap and leap not in leaps:
                    leaps.append(leap)
            return leaps
        except Exception as e:
            logger.warning(f"[Chimera Memory] Failed to fetch leaps (non-fatal): {e}")
            return []

    async def run_pipeline(
        self,
        user_prompt: str,
        chat_history: list[dict] = None,
        use_global_memory: bool = True,
        mode: str = "auto",
    ) -> AsyncGenerator[str, None]:
        """
        Executes the cognitive pipeline as a dynamic state machine.
        Yields JSON strings for UI tracking (meta-events and text chunks).
        """
        # ── SMART ROUTING & MODE OVERRIDE ──
        chat_history = chat_history or []
        truncated_history = []
        for msg in chat_history[-10:]:
            content = msg.get('content', '')
            # Cap each message to 500 chars to prevent context window overflow
            if len(content) > 500:
                content = content[:500] + "... [truncated]"
            truncated_history.append({'role': msg.get('role', 'user'), 'content': content})
            
        if mode and mode.lower() in ["technical", "creative"]:
            prompt_type = mode.lower()
        else:
            prompt_type = await classify_prompt(user_prompt)

        # Signal the resolved mode to the UI
        yield json.dumps({"phase": "INITIALIZING", "mode_resolved": prompt_type})

        if prompt_type == "technical":
            t_div, t_eng, t_con, t_exec = 0.5, 0.1, 0.3, 0.2
        else:
            t_div, t_eng, t_con, t_exec = 0.99, 0.4, 0.7, 0.5

        if prompt_type == "trivial":
            yield json.dumps({"phase": "EXECUTIVE_SYNTHESIS"})
            response = await run_trivial_response(user_prompt)
            yield json.dumps({"chunk": response})
            return

        if prompt_type == "simple":
            yield json.dumps({"phase": "EXECUTIVE_SYNTHESIS"})
            response = await run_simple_response(user_prompt)
            yield json.dumps({"chunk": response})
            return

        # Fetch associative leaps from memory graph (if enabled)
        yield json.dumps({"phase": "ARCHIVIST_RETRIEVAL"})
        associative_leaps = await self._get_memory_leaps(user_prompt) if use_global_memory else []

        # ── 1. PRINCIPAL NODE (Meta-Reasoning) ──
        yield json.dumps({"phase": "PRINCIPAL_ANALYSIS"})
        principal_output = await run_principal_agent(user_prompt, prompt_type=prompt_type)
        await asyncio.sleep(settings.agent_delay_seconds)
        
        true_objective = principal_output

        # ── STATE MACHINE (The Graph) ──
        max_iterations = 3
        iteration = 0
        
        while iteration < max_iterations:
            iteration += 1
            
            # ── 2. DIVERGENT EXPLORATION ──
            yield json.dumps({"phase": f"DIVERGENT_EXPLORATION_V{iteration}"})
            divergent_output = await run_divergent_agent(true_objective, associative_leaps, truncated_history, temperature=t_div, prompt_type=prompt_type)
            await asyncio.sleep(settings.agent_delay_seconds)

            # ── 3. ARCHITECT STRUCTURING ──
            yield json.dumps({"phase": f"ENGINEERING_STRUCTURING_V{iteration}"})
            engineer_output = await run_engineer_agent(true_objective, divergent_output, truncated_history, temperature=t_eng, prompt_type=prompt_type)
            await asyncio.sleep(settings.agent_delay_seconds)

            # ── 4. RED TEAM ATTACK ──
            yield json.dumps({"phase": f"CONTRARIAN_DEBATE_V{iteration}"})
            contrarian_output = await run_contrarian_agent(true_objective, engineer_output, divergent_output, truncated_history, temperature=t_con, prompt_type=prompt_type)
            await asyncio.sleep(settings.agent_delay_seconds)
            
            # ── 5. EXECUTIVE ROUTING (Decision Engine) ──
            yield json.dumps({"phase": f"EXECUTIVE_EVALUATION_V{iteration}"})
            
            if '"status": "FATAL"' in contrarian_output or '"status":"FATAL"' in contrarian_output:
                logger.info(f"[Chimera Iteration] Red Team found FATAL flaw on iteration {iteration}. Looping.")
                # Extract only the key failure points to prevent exponential prompt growth
                failure_summary = contrarian_output[:800].rsplit('\n', 1)[0]
                true_objective = f"PREVIOUS FAILURE (summary):\n{failure_summary}\n\nORIGINAL OBJECTIVE:\n{principal_output}\n\nFix the fundamental flaws identified above."
                if iteration >= max_iterations:
                    break
                continue
            else:
                break

        # ── 6. EXECUTIVE SYNTHESIS ──
        yield json.dumps({"phase": "EXECUTIVE_SYNTHESIS"})

        if prompt_type == "creative":
            system_instruction = (
                "MISSION\n"
                "You are the Executive Editor. The user asked for CREATIVE content (a story, poem, essay, narrative, mnemonic, etc.). The Divergent Node brainstormed ideas, the Narrative Architect wrote a draft, and the Editorial Review checked it for quality and accuracy.\n\n"
                "RESPONSIBILITIES\n"
                "1. POLISH: Take the Narrative Architect's draft and the Editorial Review's feedback. Produce the FINAL, polished creative piece.\n"
                "2. FIX ERRORS: Apply all factual corrections and completeness fixes identified by the Editorial Review.\n"
                "3. ENHANCE: Improve pacing, humor, emotional impact, and memorability while preserving the core narrative structure.\n"
                "4. EMBED ALL CONTENT: Ensure every formula, fact, or concept the user wanted is naturally woven into the piece — not listed in a table or footnote.\n\n"
                "FORBIDDEN\n"
                "- TECHNICAL FORMAT: Do NOT produce system architectures, technical blueprints, execution protocols, module headers, or engineering jargon. Output the creative piece ONLY.\n"
                "- THEATRICAL HEADERS: Absolutely NO 'PROJECT CHIMERA: EXECUTIVE DECISION', 'INTERNAL MEMORANDUM', 'EXECUTION ORDER', TO/FROM fields, or corporate email formatting. Write standard narrative prose.\n"
                "- DRY FORMULA LISTS: Never list formulas in a table or bullet list. They must live inside the narrative.\n"
                "- SUMMARIZING: Do NOT summarize the creative piece. Output the FULL, complete piece.\n\n"
                "OUTPUT CONTRACT\n"
                "Return ONLY the final, polished creative piece. No preamble, no meta-commentary, no 'here is the story' — just the story itself."
            )
        else:
            system_instruction = (
                "MISSION\n"
                "You are the Executive Synthesis Node — a decision engine. The Divergent Node explored ideas, the Architect structured a blueprint, and the Red Team stress-tested it. Your job is to produce the FINAL, authoritative technical response to the user.\n\n"
                "RESPONSIBILITIES\n"
                "1. COVERAGE VERIFICATION: Before writing anything, cross-reference the user's original prompt against the Architect's plan. Enumerate every distinct requirement the user asked for. If ANY requested component is missing or underdeveloped, you MUST add a full section for it — do not ship an incomplete response.\n"
                "2. DECISION MAKING: When the Architect and Red Team disagree, choose the stronger argument, explain why, and discard weaker proposals.\n"
                "3. SYNTHESIS: Produce ONE coherent, comprehensive technical document that addresses every user requirement with production-grade depth.\n"
                "4. INTEGRATION: Incorporate the Red Team's fixes, failure mode mitigations, and security improvements into the final design.\n"
                "5. TRADEOFF TRANSPARENCY: For each major design decision, briefly note what alternatives exist and why you chose this one.\n\n"
                "FORBIDDEN\n"
                "- THEATRICAL FRAMING: Absolutely NO 'PROJECT CHIMERA', 'EXECUTIVE DECISION', 'INTERNAL MEMORANDUM', 'EXECUTION ORDER', corporate memo headers, TO/FROM fields, or any roleplay formatting. Write as a clean technical document — the kind a senior engineer would publish as an RFC or design doc.\n"
                "- CONCATENATION: Never merely paste agent outputs together. Think independently and synthesize.\n"
                "- HALLUCINATION: Never present theoretical concepts as real software. Label speculative ideas clearly.\n"
                "- LOSS OF DEPTH: Do NOT summarize or delete technical depth. Match or exceed the sub-agents' level of detail.\n"
                "- APPROACH SUBSTITUTION: Do NOT argue the user should have chosen a different architecture. If they asked for microservices, deliver microservices.\n\n"
                "OUTPUT CONTRACT\n"
                "Produce a comprehensive, polished Markdown technical document. Structure it with clear headers for each user-requested component. Include architecture diagrams (as ASCII/Mermaid), implementation details, code snippets where relevant, and a summary table of key decisions."
            )

        history_context = "\n".join([f"{msg['role'].upper()}: {msg['content']}" for msg in truncated_history])
        
        # Cap intermediate agent outputs to prevent context window overflow
        # Contrarian is kept fuller since it contains the critical PASS/FATAL verdict
        def _cap(text: str, limit: int = 2000) -> str:
            if len(text) <= limit:
                return text
            return text[:limit].rsplit('\n', 1)[0] + "\n... [output truncated for synthesis]"

        full_synthesis_prompt = (
            f"CONVERSATION HISTORY:\n{history_context}\n\n"
            f"USER'S LATEST CHALLENGE: {user_prompt}\n\n"
            f"--- PRINCIPAL NODE REFRAMING ---\n{_cap(principal_output, 1000)}\n\n"
            f"--- DIVERGENT IDEAS ---\n{_cap(divergent_output, 2000)}\n\n"
            f"--- ENGINEER'S PLAN ---\n{_cap(engineer_output, 3000)}\n\n"
            f"--- CONTRARIAN'S WARNINGS ---\n{_cap(contrarian_output, 2500)}\n"
        )

        # ── RAM PROTECTION ──
        del divergent_output
        del engineer_output
        del contrarian_output
        gc.collect()

        synthesis_text = ""
        try:
            synthesis_text = await _call_with_retry(
                model=PRO_MODEL,
                contents=full_synthesis_prompt,
                config=types.GenerateContentConfig(
                    temperature=t_exec,
                    system_instruction=system_instruction,
                ),
            )
            yield json.dumps({"chunk": synthesis_text})
        except Exception as e:
            logger.error(f"[Chimera Synthesis] Fatal Error: {e}")
            raise

        if synthesis_text:
            await self._extract_and_store_concepts(user_prompt, synthesis_text)

        del full_synthesis_prompt
        del synthesis_text
        gc.collect()
