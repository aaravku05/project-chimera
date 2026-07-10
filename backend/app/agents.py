"""
Thinking Agents & LLM Client (Module 2)
=======================================
Implements the multi-agent orchestration for Project Chimera.
Relies on the `google-genai` SDK and uses Gemini Flash models to rapidly
chain divergent, structured, and contrarian thinking.

Features:
  - Smart prompt classification (trivial vs. creative)
  - Automatic retry with exponential backoff for transient API errors
  - Context-aware ADHD brainstorming anchored to user's actual topic
"""

import asyncio
import logging
from typing import List

from google import genai
from google.genai import types
from google.genai.errors import ServerError, ClientError

from app.config import settings
from app.models.domain import GraphNode

logger = logging.getLogger(__name__)

# Initialize the client
client = genai.Client(api_key=settings.google_api_key)

# Model configuration — using lightweight models for free-tier compatibility
FLASH_MODEL = "gemini-flash-lite-latest"
PRO_MODEL = "gemini-flash-lite-latest"


# ---------------------------------------------------------------------------
# Smart Prompt Classification
# ---------------------------------------------------------------------------

TRIVIAL_PATTERNS = {
    "hi", "hello", "hey", "yo", "sup", "greetings", "good morning",
    "good afternoon", "good evening", "good night", "thanks", "thank you",
    "bye", "goodbye", "see ya", "ok", "okay", "yes", "no", "help",
    "what are you", "who are you", "how are you", "what is this",
    "what can you do", "test", "ping", "start",
}


def classify_prompt(prompt: str) -> str:
    """
    Classifies a user prompt as 'trivial' or 'creative'.
    Trivial prompts (greetings, single words) skip the full 4-agent pipeline.
    Creative prompts get the full ADHD -> Engineer -> Contrarian -> Synthesis treatment.
    """
    normalized = prompt.strip().lower().rstrip("?!.,")

    # Direct match against known trivial patterns
    if normalized in TRIVIAL_PATTERNS:
        return "trivial"

    # Very short prompts (< 3 words) are likely trivial
    words = normalized.split()
    if len(words) <= 2:
        return "trivial"

    return "creative"


# ---------------------------------------------------------------------------
# Retry Wrapper
# ---------------------------------------------------------------------------

async def _call_with_retry(
    model: str,
    contents: str,
    config: types.GenerateContentConfig,
    max_retries: int = 4,
) -> str:
    """
    Wrapper that retries Gemini API calls with exponential backoff.
    Handles 429 (rate limit) and 503 (server overload) errors gracefully.
    """
    for attempt in range(max_retries + 1):
        try:
            response = await client.aio.models.generate_content(
                model=model,
                contents=contents,
                config=config,
            )
            return response.text or ""
        except (ServerError, ClientError) as e:
            error_code = getattr(e, "status", None) or str(e)
            is_retryable = any(
                code in str(e)
                for code in ["429", "503", "UNAVAILABLE", "RESOURCE_EXHAUSTED"]
            )

            if is_retryable and attempt < max_retries:
                wait_time = (2 ** attempt) * 3  # 3s, 6s, 12s, 24s
                logger.warning(
                    f"[Chimera] API returned {error_code}. "
                    f"Retrying in {wait_time}s (attempt {attempt + 1}/{max_retries})..."
                )
                await asyncio.sleep(wait_time)
            else:
                raise
    return ""  # Should never reach here


# ---------------------------------------------------------------------------
# Trivial Response Handler
# ---------------------------------------------------------------------------

async def run_trivial_response(prompt: str) -> str:
    """
    Handles trivial prompts (greetings, questions about the system) with a
    single lightweight API call instead of the full 4-agent pipeline.
    """
    system_instruction = (
        "You are the AI Cognition OS (Project Chimera). "
        "You are a multi-agent thinking system that combines ADHD-style divergent creativity, "
        "engineering precision, and adversarial red-teaming to solve complex problems. "
        "The user has sent a simple greeting or trivial message. "
        "Respond warmly but concisely in 2-3 sentences. Introduce yourself briefly. "
        "Suggest they try asking a complex, creative question to see the full cognitive pipeline in action. "
        "Use a confident, slightly technical tone. Do NOT use markdown headers or bullet points."
    )

    return await _call_with_retry(
        model=FLASH_MODEL,
        contents=f"User says: {prompt}",
        config=types.GenerateContentConfig(
            temperature=0.5,
            system_instruction=system_instruction,
        ),
    )


# ---------------------------------------------------------------------------
# Core Cognitive Agents
# ---------------------------------------------------------------------------

async def run_divergent_agent(prompt: str, associative_leaps: List[GraphNode]) -> str:
    """
    The 'ADHD' / Brainstorming Agent.
    High temperature. Anchored to the user's ACTUAL topic but explores
    wild tangential connections. The leaps from the memory graph provide
    serendipitous cross-domain inspiration.
    """
    leaps_context = "\n".join(
        [f"- {node.label}: {node.content}" for node in associative_leaps]
    ) if associative_leaps else "No prior concepts in memory — generate fresh ideas."

    system_instruction = (
        "You are an ADHD-powered creative brainstormer inside an AI Cognition OS. "
        "CRITICAL RULES:\n"
        "1. Stay anchored to the user's ACTUAL topic. Your ideas must be RELEVANT.\n"
        "2. But explore WILD, unexpected angles — cross-domain analogies, biomimicry, "
        "counterintuitive approaches, obscure historical parallels.\n"
        "3. Hyperfocus on one weird micro-detail from the associative leaps and "
        "spin it into something brilliant.\n"
        "4. Be concise — 200 words max. Use bullet points.\n"
        "5. End with ONE provocative question that challenges assumptions.\n"
        "6. Do NOT hallucinate fake technical specs or acronyms."
    )

    full_prompt = (
        f"USER'S CHALLENGE: {prompt}\n\n"
        f"ASSOCIATIVE LEAPS FROM MEMORY GRAPH:\n{leaps_context}"
    )

    return await _call_with_retry(
        model=FLASH_MODEL,
        contents=full_prompt,
        config=types.GenerateContentConfig(
            temperature=0.95,
            system_instruction=system_instruction,
        ),
    )


async def run_engineer_agent(user_prompt: str, divergent_output: str) -> str:
    """
    The Architect / Structuring Agent.
    Takes the chaotic divergent ideas AND the original user prompt,
    and distills them into a viable, structured system.
    """
    system_instruction = (
        "You are a pragmatic Systems Engineer inside an AI Cognition OS. "
        "CRITICAL ANTI-HALLUCINATION RULES:\n"
        "1. NEVER invent fake APIs, libraries, or impossible technical specifications.\n"
        "2. If an idea from the Divergent Agent is impossible, explicitly state it is impossible and pivot to a viable real-world alternative.\n"
        "3. Only use existing software architecture, engineering principles, and proven frameworks.\n"
        "4. Extract the viable core from the chaos and structure it into a concrete, actionable plan.\n"
        "5. Be concise — 250 words max. Use numbered steps or a component list.\n"
        "6. Reference the user's original goal explicitly."
    )

    return await _call_with_retry(
        model=FLASH_MODEL,
        contents=(
            f"ORIGINAL USER CHALLENGE: {user_prompt}\n\n"
            f"DIVERGENT IDEAS TO STRUCTURE:\n{divergent_output}"
        ),
        config=types.GenerateContentConfig(
            temperature=0.2,
            system_instruction=system_instruction,
        ),
    )


async def run_contrarian_agent(user_prompt: str, engineer_output: str) -> str:
    """
    The Red Team / Adversarial Agent.
    Attacks the Engineer's plan with PRACTICAL failure modes, not theoretical ones.
    """
    system_instruction = (
        "You are a ruthless Red Team engineer inside an AI Cognition OS. "
        "CRITICAL RULES:\n"
        "1. You receive the user's original challenge and an engineering plan.\n"
        "2. Your job: find PRACTICAL failure modes, real-world edge cases, "
        "and resource bottlenecks that will actually break this in production.\n"
        "3. Prioritize: security holes > scalability limits > cost overruns > UX failures.\n"
        "4. For each flaw, suggest ONE concrete mitigation.\n"
        "5. Be concise — 200 words max. Use bullet points.\n"
        "6. Do NOT attack the creative vision itself — only attack the implementation."
    )

    return await _call_with_retry(
        model=FLASH_MODEL,
        contents=(
            f"ORIGINAL USER CHALLENGE: {user_prompt}\n\n"
            f"ENGINEERING PLAN TO ATTACK:\n{engineer_output}"
        ),
        config=types.GenerateContentConfig(
            temperature=0.6,
            system_instruction=system_instruction,
        ),
    )
