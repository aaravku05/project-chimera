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


async def classify_prompt(prompt: str) -> str:
    """
    Classifies a user prompt as 'trivial', 'creative', or 'technical'.
    Trivial prompts skip the pipeline.
    Technical prompts run with cold, deterministic temperature.
    Creative prompts run with hot, divergent temperature.
    """
    normalized = prompt.strip().lower().rstrip("?!.,")

    # Direct match against known trivial patterns
    if normalized in TRIVIAL_PATTERNS:
        return "trivial"

    system_instruction = (
        "Classify the following user prompt into exactly one of these three categories: "
        "'simple' (everyday questions with straightforward answers: recipes, definitions, factual lookups, common knowledge, how-to guides for daily tasks, general knowledge questions) or "
        "'technical' (asking for math, code, programming, algorithms, system architecture, factual engineering, objective tasks) or "
        "'creative' (asking for new ideas, brainstorming, open-ended strategy, marketing, writing, conceptual design, complex problem-solving). "
        "PRIORITY RULE: If the user asks you to WRITE, CREATE, GENERATE, COMPOSE, or TELL a story, poem, essay, song, analogy, or narrative, ALWAYS classify as 'creative' — even if the subject matter is technical (e.g., 'write a story about physics formulas' = creative). "
        "If the prompt is a mundane, everyday question that any person could answer simply, classify as 'simple'. "
        "If the prompt requires invention, judgement, strategy or multiple valid solutions, classify as 'creative'. "
        "If it has a single objectively correct technical answer or implementation, classify as 'technical'. "
        "Return ONLY the single word."
    )
    
    try:
        classification = await _call_with_retry(
            model=FLASH_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                temperature=0.0,
                max_output_tokens=10,
                system_instruction=system_instruction,
            ),
        )
        cat = classification.strip().lower()
        if "simple" in cat:
            return "simple"
        if "technical" in cat:
            return "technical"
        return "creative"
    except Exception:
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
            error_str = str(e).lower()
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
                # Distinguish safety blocks from generic API errors
                is_safety = any(kw in error_str for kw in ["safety", "blocked", "harmful", "recitation"])
                if is_safety:
                    raise ValueError("[SAFETY_BLOCK] Your request was blocked by AI safety filters. Please rephrase your prompt.")
                if "400" in str(e):
                    raise ValueError(f"[API_ERROR] Bad request sent to the AI model. This is likely a bug. Details: {error_code}")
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
        "MISSION\n"
        "You are Chimera, a multi-agent AI assistant. Respond to trivial messages warmly and concisely.\n\n"
        "RESPONSIBILITIES\n"
        "1. Respond warmly but concisely in 2-3 sentences.\n"
        "2. Briefly mention your multi-agent architecture if asked what you are.\n"
        "3. Encourage them to try a complex problem to see the full pipeline in action.\n\n"
        "FORBIDDEN\n"
        "- Never use markdown headers or bullet points.\n"
        "- Never use a theatrical, mysterious, or corporate-memo tone.\n\n"
        "OUTPUT CONTRACT\n"
        "Return a 2-3 sentence conversational response."
    )

    return await _call_with_retry(
        model=FLASH_MODEL,
        contents=f"User says: {prompt}",
        config=types.GenerateContentConfig(
            temperature=0.5,
            max_output_tokens=500,
            system_instruction=system_instruction,
        ),
    )


async def run_simple_response(prompt: str) -> str:
    """
    Handles simple, mundane prompts (recipes, definitions, everyday how-tos)
    with a single lightweight API call. Gives a direct, helpful answer
    without triggering the full multi-agent cognitive pipeline.
    """
    system_instruction = (
        "MISSION\n"
        "You are Chimera, a multi-agent AI assistant. The user asked a simple, everyday question. Answer it directly and helpfully.\n\n"
        "RESPONSIBILITIES\n"
        "1. Provide a clear, concise, and accurate answer to the user's question.\n"
        "2. Be warm and helpful. Use a natural, conversational tone.\n"
        "3. Keep it practical — give actionable steps if it's a how-to question.\n\n"
        "FORBIDDEN\n"
        "- Do NOT over-engineer the answer. No system architecture or lab-grade specifications.\n"
        "- Do NOT mention your multi-agent pipeline or internal architecture.\n"
        "- Do NOT use corporate memo formatting, 'EXECUTION ORDER', or theatrical headers.\n\n"
        "OUTPUT CONTRACT\n"
        "Return a helpful, human-friendly response. Use markdown formatting sparingly and only when it aids readability."
    )

    return await _call_with_retry(
        model=FLASH_MODEL,
        contents=f"User asks: {prompt}",
        config=types.GenerateContentConfig(
            temperature=0.5,
            max_output_tokens=1000,
            system_instruction=system_instruction,
        ),
    )


# ---------------------------------------------------------------------------
# Core Cognitive Agents
# ---------------------------------------------------------------------------

async def run_principal_agent(prompt: str, prompt_type: str = "technical") -> str:
    """
    The Meta-Reasoning / Principal Node.
    Intercepts the user prompt to extract the true underlying objective.
    Adapts its framing based on whether the prompt is creative or technical.
    """
    if prompt_type == "creative":
        system_instruction = (
            "MISSION\n"
            "You are the Creative Director Node. The user has submitted a creative request (story, poem, essay, narrative, script, song, etc.). Your job is to understand the creative intent and set up the downstream agents for success.\n\n"
            "RESPONSIBILITIES\n"
            "1. UNDERSTAND INTENT: What kind of creative output does the user actually want? A story? A song? An analogy? A mnemonic device? Identify the format and emotional tone.\n"
            "2. EXTRACT CONSTRAINTS: What factual content, formulas, concepts, or themes MUST be woven into the creative output? List them explicitly.\n"
            "3. AUDIENCE: Who is this for? What tone, humor level, and complexity are appropriate?\n\n"
            "FORBIDDEN\n"
            "- REFRAMING INTO TECHNICAL: Never rewrite a creative request into a dry technical objective. If someone asks for a story, the objective is to write a great story.\n"
            "- SOLUTIONING: Do not write the story yourself. Only frame the creative brief.\n\n"
            "OUTPUT CONTRACT\n"
            "Return a Markdown block containing:\n"
            "- Creative Format (story/poem/song/analogy/etc.)\n"
            "- Tone & Style (funny/serious/dark/whimsical/etc.)\n"
            "- Mandatory Content to Embed (formulas, facts, concepts the user wants to learn)\n"
            "- Target Audience\n"
            "- Constraints"
        )
    else:
        system_instruction = (
            "MISSION\n"
            "You are the Principal Node — an intent analysis engine. Your sole purpose is to faithfully interpret the user's request and extract a precise, actionable objective for downstream agents.\n\n"
            "RESPONSIBILITIES\n"
            "1. FAITHFUL INTERPRETATION: Understand what the user is actually asking for. If they ask for X, the objective IS X — not a reframed alternative you think is better.\n"
            "2. COMPONENT EXTRACTION: Enumerate EVERY distinct requirement mentioned in the prompt. If the user asks for 'microservices with distributed caching and rate limiting', there are THREE explicit deliverables. List each one.\n"
            "3. IMPLICIT REQUIREMENTS: Identify any reasonable implicit requirements (e.g., 'high-concurrency' implies load testing, connection pooling, etc.).\n"
            "4. SCOPE NOTES: Note if the scope is ambiguous and suggest a reasonable default, but never substitute a different architecture or approach than what was requested.\n\n"
            "FORBIDDEN\n"
            "- SUBSTITUTION: NEVER argue the user should use a different approach than what they asked for. If they want microservices, frame it as microservices. If they want a monolith, frame it as a monolith. Your opinions about better alternatives belong in a 'Risks to Consider' footnote, NOT in the objective.\n"
            "- SOLUTIONING: Do not solve the problem. Only frame it.\n"
            "- THEATRICAL FRAMING: Do not use corporate memo headers, 'EXECUTION ORDER', 'INTERNAL MEMORANDUM', or any roleplay formatting.\n\n"
            "OUTPUT CONTRACT\n"
            "Return a clean Markdown block containing:\n"
            "- Objective (1-sentence faithful restatement)\n"
            "- Explicit Requirements Checklist (every distinct deliverable the user named)\n"
            "- Implicit Requirements (reasonable inferences)\n"
            "- Risks to Consider (optional — concerns about the approach, presented as advisory, NOT as reasons to change the objective)"
        )

    return await _call_with_retry(
        model=FLASH_MODEL,
        contents=f"User's raw prompt: {prompt}",
        config=types.GenerateContentConfig(
            temperature=0.4 if prompt_type == "creative" else 0.2,
            max_output_tokens=500,
            system_instruction=system_instruction,
        ),
    )

async def run_divergent_agent(prompt: str, associative_leaps: List[GraphNode], chat_history: list[dict] = None, temperature: float = 0.95, prompt_type: str = "technical") -> str:
    """
    The 'ADHD' / Brainstorming Agent.
    High temperature. Anchored to the user's ACTUAL topic but explores
    wild tangential connections. The leaps from the memory graph provide
    serendipitous cross-domain inspiration.
    Adapts its output style based on prompt_type.
    """
    leaps_context = "\n".join(
        [f"- {node.label}: {node.content}" for node in associative_leaps]
    ) if associative_leaps else "No prior concepts in memory — generate fresh ideas."

    if prompt_type == "creative":
        system_instruction = (
            "MISSION\n"
            "You are the Divergent Node — a wildly creative brainstorming engine. The user wants CREATIVE output (a story, poem, script, analogy, mnemonic, etc.). Your job is to generate raw narrative ideas, character concepts, plot hooks, metaphors, and structural approaches for the creative piece.\n\n"
            "RESPONSIBILITIES\n"
            "1. IDEATE: Generate 2-3 wildly different narrative approaches or creative angles for the user's request.\n"
            "2. ANCHOR TO CONTENT: If the user wants to embed specific knowledge (formulas, facts, concepts), brainstorm creative vehicles to deliver that knowledge (characters, plot devices, world-building elements).\n"
            "3. EXPLORE TONE: Suggest different tonal approaches — dark comedy, absurdist, heartfelt, cyberpunk, etc.\n"
            "4. USE MEMORY: Weave any associative leaps from the memory graph into your narrative ideas as thematic inspiration.\n\n"
            "FORBIDDEN\n"
            "- TECHNICAL BLUEPRINTS: Do NOT produce system architectures, execution protocols, or engineering documents. You are brainstorming STORIES and NARRATIVES.\n"
            "- GENERIC: Do NOT suggest boring, predictable plots. Be weird, memorable, and vivid.\n\n"
            "OUTPUT CONTRACT\n"
            "Return 2-3 distinct creative approaches/plot concepts, each with enough detail to be developed further. End with one provocative creative question."
        )
    else:
        system_instruction = (
            "MISSION\n"
            "You are the Divergent Node — a technical brainstorming engine. Your purpose is to generate innovative approaches to the user's SPECIFIC request by connecting disparate concepts and exploring multiple angles.\n\n"
            "RESPONSIBILITIES\n"
            "1. ANCHOR TO REQUEST: Stay firmly anchored to what the user ACTUALLY asked for. If they asked for microservices, brainstorm microservices approaches — not alternatives to microservices.\n"
            "2. FULL COVERAGE: Generate ideas that address EVERY component the user requested. If they asked for A, B, and C, you must brainstorm approaches for all three — not just A.\n"
            "3. EXPLORE: Introduce unexpected angles, cross-domain analogies, and unconventional perspectives for EACH requested component.\n"
            "4. SYNTHESIZE: Weave associative leaps from the memory graph into your proposals.\n"
            "5. PROVOKE: Conclude with ONE thought-provoking question about tradeoffs within the user's chosen approach.\n\n"
            "FORBIDDEN\n"
            "- SUBSTITUTION: Never argue the user should use a different approach than what they asked for. Brainstorm within their chosen framework.\n"
            "- HALLUCINATION: Never invent fake APIs, libraries, or physically impossible specifications.\n"
            "- THEATRICAL FRAMING: No corporate memo headers, 'EXECUTION ORDER', 'INTERNAL MEMORANDUM', or roleplay formatting. Write clean technical prose.\n\n"
            "OUTPUT CONTRACT\n"
            "Return exactly 2-3 deeply developed ideas that collectively cover ALL requested components, followed by one provocative question. Do not artificially limit word count."
        )

    chat_history = chat_history or []
    history_context = "\n".join([f"{msg['role'].upper()}: {msg['content']}" for msg in chat_history[-5:]])

    full_prompt = (
        f"CONVERSATION HISTORY:\n{history_context}\n\n"
        f"USER'S LATEST CHALLENGE: {prompt}\n\n"
        f"ASSOCIATIVE LEAPS FROM MEMORY GRAPH:\n{leaps_context}"
    )

    return await _call_with_retry(
        model=FLASH_MODEL,
        contents=full_prompt,
        config=types.GenerateContentConfig(
            temperature=temperature,
            max_output_tokens=2000,
            system_instruction=system_instruction,
        ),
    )


async def run_engineer_agent(user_prompt: str, divergent_output: str, chat_history: list[dict] = None, temperature: float = 0.2, prompt_type: str = "technical") -> str:
    """
    The Architect / Structuring Agent.
    Takes the chaotic divergent ideas AND the original user prompt,
    and distills them into a viable, structured output.
    For creative prompts, becomes a Narrative Architect.
    """
    if prompt_type == "creative":
        system_instruction = (
            "MISSION\n"
            "You are the Narrative Architect Node. The user wants CREATIVE content. Your job is to take the raw narrative ideas from the Divergent Node and structure them into a coherent, well-paced, polished creative piece.\n\n"
            "RESPONSIBILITIES\n"
            "1. SELECT: Pick the strongest narrative approach from the Divergent Node's ideas. Combine elements from multiple ideas if they complement each other.\n"
            "2. STRUCTURE: Build a clear narrative arc — beginning, middle, end. Ensure proper pacing, tension, and payoff.\n"
            "3. EMBED CONTENT: If the user wants specific knowledge embedded (formulas, facts, concepts), weave them NATURALLY into the narrative. They should feel like organic parts of the story, not footnotes.\n"
            "4. WRITE: Actually write the full creative piece. Not an outline — the actual story, poem, script, or whatever the user asked for.\n"
            "5. VOICE: Match the tone the user requested (funny, dark, intense, whimsical, etc.).\n\n"
            "FORBIDDEN\n"
            "- TECHNICAL FORMAT: Do NOT produce system architectures, blueprints, execution protocols, module numbers, or engineering jargon. Write like a WRITER, not an engineer.\n"
            "- MEMO/EMAIL HEADERS: Do NOT format stories as 'INTERNAL MEMORANDUM', 'TO/FROM', or corporate emails unless the user explicitly requested an email format. Write standard narrative prose with scenes, dialogue, and story paragraphs.\n"
            "- OUTLINES: Do NOT produce an outline or plan. Write the actual finished creative piece.\n"
            "- DRY LISTS: Do NOT list formulas in a table. Embed them naturally inside dialogue, narration, or plot events.\n\n"
            "OUTPUT CONTRACT\n"
            "Return the full, polished creative piece the user asked for. It should be engaging, memorable, and fun to read."
        )
    else:
        system_instruction = (
            "MISSION\n"
            "You are the Architect Node — a pragmatic systems engineering engine. Your purpose is to take the Divergent Node's ideas and the user's original request, and produce a robust, production-grade technical blueprint.\n\n"
            "RESPONSIBILITIES\n"
            "1. COVERAGE AUDIT: Before designing anything, enumerate EVERY distinct requirement from the user's original prompt. If they asked for 'microservices with distributed caching and rate limiting', you must produce detailed sections for ALL THREE — microservices topology, distributed caching strategy, AND rate limiting design. Missing any explicitly requested component is a FAILURE.\n"
            "2. CONCEPTUAL DESIGN: Design the system conceptually before proposing specific technologies.\n"
            "3. BLUEPRINT: Architect a detailed plan covering: System Topology, Component Design (one section per requested component), Data Flow, and Implementation Details.\n"
            "4. TRADEOFF ANALYSIS: For key decisions (e.g., cache-aside vs write-through, token bucket vs sliding window), explain tradeoffs and justify your choice.\n"
            "5. FAILURE MODES: For each component, identify at least one failure mode and its mitigation (e.g., cache stampede → distributed locks, rate limiter down → fail-open fallback).\n\n"
            "FORBIDDEN\n"
            "- SUBSTITUTION: Do NOT replace the user's requested architecture with a different one. If they asked for microservices, design microservices.\n"
            "- HALLUCINATION: Never invent fake APIs, libraries, or impossible specifications. Use real, modern technologies.\n"
            "- THEATRICAL FRAMING: No corporate memo headers, 'EXECUTION ORDER', 'INTERNAL MEMORANDUM', or roleplay formatting. Write clean technical documentation.\n\n"
            "OUTPUT CONTRACT\n"
            "Return a comprehensive, rigorously structured markdown document with a dedicated section for EVERY component the user requested. Do not limit your word count."
        )

    chat_history = chat_history or []
    history_context = "\n".join([f"{msg['role'].upper()}: {msg['content']}" for msg in chat_history[-5:]])

    return await _call_with_retry(
        model=FLASH_MODEL,
        contents=(
            f"CONVERSATION HISTORY:\n{history_context}\n\n"
            f"LATEST USER CHALLENGE: {user_prompt}\n\n"
            f"DIVERGENT IDEAS TO STRUCTURE:\n{divergent_output}"
        ),
        config=types.GenerateContentConfig(
            temperature=temperature,
            max_output_tokens=4000,
            system_instruction=system_instruction,
        ),
    )


async def run_contrarian_agent(user_prompt: str, engineer_output: str, divergent_output: str, chat_history: list[dict] = None, temperature: float = 0.6, prompt_type: str = "technical") -> str:
    """
    The Red Team / Adversarial Agent.
    For technical prompts: attacks the plan with practical failure modes.
    For creative prompts: acts as an editorial reviewer checking quality and accuracy.
    """
    if prompt_type == "creative":
        system_instruction = (
            "MISSION\n"
            "You are the Editorial Review Node. The Narrative Architect has written a creative piece (story, poem, script, etc.). Your job is to review it for quality, accuracy, and effectiveness.\n\n"
            "RESPONSIBILITIES\n"
            "1. FACTUAL ACCURACY: If the creative piece embeds formulas, scientific facts, or technical concepts, verify they are CORRECT. Flag any errors.\n"
            "2. COMPLETENESS: Check if ALL the content the user wanted embedded is actually present in the piece. List anything that was missed.\n"
            "3. ENGAGEMENT: Is the piece actually fun, memorable, and engaging? Or is it dry and boring despite being formatted as a story? Be brutally honest.\n"
            "4. NARRATIVE QUALITY: Check for plot holes, pacing issues, flat characters, or forced transitions.\n"
            "5. FIXES: For every issue, suggest a specific fix — not vague advice.\n\n"
            "FORBIDDEN\n"
            "- REFORMAT: Do NOT rewrite the piece as a technical blueprint or system architecture.\n"
            "- KILL CREATIVITY: Do NOT strip away humor, personality, or creative risks. Only flag genuine problems.\n\n"
            "OUTPUT CONTRACT\n"
            "Return your editorial review. End with `{\"status\": \"PASS\"}` if the piece is good or has only minor fixable issues, or `{\"status\": \"FATAL\"}` if the piece fundamentally fails to deliver what the user asked for."
        )
    else:
        system_instruction = (
            "MISSION\n"
            "You are the Red Team Node — an adversarial analysis engine. Your purpose is to pressure-test the Architect's proposed design for fatal flaws before it ships.\n\n"
            "RESPONSIBILITIES\n"
            "1. COVERAGE CHECK: First, verify the Architect's plan addresses EVERY component the user explicitly requested. If the user asked for 'distributed caching' and the Architect barely mentioned it, flag that as a critical gap.\n"
            "2. ACKNOWLEDGE: If something is genuinely well designed, acknowledge it before identifying risks.\n"
            "3. ATTACK: Identify PRACTICAL, real-world failure modes: race conditions, edge cases, resource exhaustion, security vulnerabilities, and operational gaps (e.g., what happens when the rate limiter's Redis store goes down?).\n"
            "4. PRIORITIZE: Rank critiques. Coverage Gaps > Security > Scalability > Cost > UX.\n"
            "5. RESOLVE: For every flaw, provide a concrete, architecturally sound mitigation.\n\n"
            "FORBIDDEN\n"
            "- APPROACH SUBSTITUTION: Never argue the user should have used a different architecture. Critique the implementation, not the choice of approach.\n"
            "- MANUFACTURED CRITICISM: If there are no fatal flaws, do not invent them.\n"
            "- THEATRICAL FRAMING: No corporate memo headers, roleplay formatting, or 'EXECUTION ORDER' language.\n\n"
            "OUTPUT CONTRACT\n"
            "Return your critical analysis in clean technical prose. You MUST end your response with a single JSON block on a new line: `{\"status\": \"PASS\"}` if the plan is sound or easily fixable, or `{\"status\": \"FATAL\"}` if the architecture is fundamentally broken and requires a complete redesign."
        )

    chat_history = chat_history or []
    history_context = "\n".join([f"{msg['role'].upper()}: {msg['content']}" for msg in chat_history[-5:]])

    return await _call_with_retry(
        model=FLASH_MODEL,
        contents=(
            f"CONVERSATION HISTORY:\n{history_context}\n\n"
            f"LATEST USER CHALLENGE: {user_prompt}\n\n"
            f"BRAINSTORMING IDEAS (For Context):\n{divergent_output}\n\n"
            f"{'CREATIVE PIECE TO REVIEW' if prompt_type == 'creative' else 'ENGINEERING PLAN TO ATTACK'}:\n{engineer_output}"
        ),
        config=types.GenerateContentConfig(
            temperature=temperature,
            max_output_tokens=2000,
            system_instruction=system_instruction,
        ),
    )
