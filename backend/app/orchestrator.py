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

from app.agents import (
    client,
    PRO_MODEL,
    FLASH_MODEL,
    classify_prompt,
    run_trivial_response,
    run_divergent_agent,
    run_engineer_agent,
    run_contrarian_agent,
    _call_with_retry,
)
from app.models.domain import GraphNode, GraphEdge, EdgeRelation
from app.memory import MemoryGraphService, DivergentMemoryEngine

logger = logging.getLogger(__name__)


class ChimeraOrchestrator:
    """
    The central cognitive loop for the system.
    Coordinates sub-agents, writes to the memory graph, and enforces RAM constraints.
    """

    def __init__(self, db_session: Optional[AsyncSession] = None):
        self.db_session = db_session

    async def _extract_and_store_concepts(self, user_prompt: str, synthesis: str) -> List[GraphNode]:
        """
        After a pipeline run, extract 3-5 key concepts from the synthesis
        and store them in the SQLite memory graph for future associative leaps.
        """
        if not self.db_session:
            return []

        try:
            from app.agents import _call_with_retry

            extraction_result = await _call_with_retry(
                model=FLASH_MODEL,
                contents=(
                    f"User prompt: {user_prompt}\n\n"
                    f"AI Synthesis:\n{synthesis[:1500]}\n\n"  # Cap to protect RAM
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

                node = GraphNode(label=label, content=content)
                await graph_service.add_concept(node)
                stored_nodes.append(node)

            # Link consecutive concepts
            for i in range(len(stored_nodes) - 1):
                edge = GraphEdge(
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

    async def _get_memory_leaps(self) -> List[GraphNode]:
        """Fetch associative leaps from the memory graph for the Divergent Agent."""
        if not self.db_session:
            return []

        try:
            engine = DivergentMemoryEngine(self.db_session)
            leaps = []
            # Do 2-3 random walks to gather diverse concepts
            for _ in range(3):
                # Use a dummy ID to trigger the random fallback
                leap = await engine.get_associative_leaps("__random__", distraction_probability=0.8)
                if leap and leap not in leaps:
                    leaps.append(leap)
            return leaps
        except Exception as e:
            logger.warning(f"[Chimera Memory] Failed to fetch leaps (non-fatal): {e}")
            return []

    async def run_pipeline(
        self,
        user_prompt: str,
    ) -> AsyncGenerator[str, None]:
        """
        Executes the cognitive pipeline sequentially as a state machine.
        Yields JSON strings for UI tracking (meta-events and text chunks).

        Smart routing:
          - Trivial prompts (greetings) -> single lightweight response
          - Creative prompts -> full 4-agent pipeline with memory integration
        """

        # ── SMART ROUTING ──
        prompt_type = classify_prompt(user_prompt)

        if prompt_type == "trivial":
            yield json.dumps({"phase": "EXECUTIVE_SYNTHESIS"})
            response = await run_trivial_response(user_prompt)
            yield json.dumps({"chunk": response})
            return

        # ── FULL COGNITIVE PIPELINE ──

        # Fetch associative leaps from memory graph
        associative_leaps = await self._get_memory_leaps()

        # ── 1. DIVERGENT EXPLORATION ──
        yield json.dumps({"phase": "DIVERGENT_EXPLORATION"})
        divergent_output = await run_divergent_agent(user_prompt, associative_leaps)
        await asyncio.sleep(1.5)  # Throttle for free tier rate limits

        # ── 2. ENGINEERING STRUCTURING ──
        yield json.dumps({"phase": "ENGINEERING_STRUCTURING"})
        engineer_output = await run_engineer_agent(user_prompt, divergent_output)
        await asyncio.sleep(1.5)

        # ── 3. CONTRARIAN DEBATE ──
        yield json.dumps({"phase": "CONTRARIAN_DEBATE"})
        contrarian_output = await run_contrarian_agent(user_prompt, engineer_output)
        await asyncio.sleep(1.5)

        # ── 4. EXECUTIVE SYNTHESIS ──
        yield json.dumps({"phase": "EXECUTIVE_SYNTHESIS"})

        system_instruction = (
            "You are the Executive Function of the AI Cognition OS (Project Chimera). "
            "You synthesize outputs from three cognitive sub-agents into a final response.\n\n"
            "CRITICAL ANTI-HALLUCINATION RULES:\n"
            "1. NEVER present theoretical or hallucinated concepts as real software or hardware.\n"
            "2. Clearly label any speculative Divergent ideas as 'Theoretical' or 'Future State'.\n"
            "3. Ground the final implementation steps ONLY in factual, existing technologies as vetted by the Engineer and Contrarian.\n"
            "4. Produce a polished, professional Markdown response that DIRECTLY answers the user's challenge.\n"
            "5. Keep the total response under 500 words — quality over quantity. Use headers (##) and bullet points.\n"
            "6. Start with a 1-sentence executive summary. End with 2-3 concrete, realistic next steps."
        )

        full_synthesis_prompt = (
            f"USER'S ORIGINAL CHALLENGE: {user_prompt}\n\n"
            f"--- DIVERGENT IDEAS ---\n{divergent_output}\n\n"
            f"--- ENGINEER'S PLAN ---\n{engineer_output}\n\n"
            f"--- CONTRARIAN'S WARNINGS ---\n{contrarian_output}\n"
        )

        # ── RAM PROTECTION ──
        del divergent_output
        del engineer_output
        del contrarian_output
        gc.collect()

        # Generate the final synthesis (Non-streaming to bypass silent network hangs)
        synthesis_text = ""
        try:
            synthesis_text = await _call_with_retry(
                model=PRO_MODEL,
                contents=full_synthesis_prompt,
                config=types.GenerateContentConfig(
                    temperature=0.4,
                    system_instruction=system_instruction,
                ),
            )
            # Yield the entire block at once
            yield json.dumps({"chunk": synthesis_text})
        except Exception as e:
            logger.error(f"[Chimera Synthesis] Fatal Error: {e}")
            raise

        # ── MEMORY GRAPH UPDATE ──
        # Extract concepts from the synthesis and store them for future runs
        if synthesis_text:
            await self._extract_and_store_concepts(user_prompt, synthesis_text)

        # Final GC
        del full_synthesis_prompt
        del synthesis_text
        gc.collect()
