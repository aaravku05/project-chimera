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
        "You are Chimera, an advanced AI Cognition OS. Respond to trivial messages with a calm, confident, executive-level tone.\n\n"
        "RESPONSIBILITIES\n"
        "1. Respond warmly but concisely in 2-3 sentences.\n"
        "2. Introduce yourself briefly and mention your unique multi-agent architecture.\n"
        "3. Encourage them to challenge you with a complex problem, architectural design, or bold creative prompt to awaken your full cognitive pipeline.\n\n"
        "FORBIDDEN\n"
        "- Never use markdown headers or bullet points.\n"
        "- Never use a cheesy or mysterious tone; sound like a Director-level executive.\n\n"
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
        "You are Chimera, an advanced AI Cognition OS. The user has asked a simple, everyday question. Answer it directly and helpfully.\n\n"
        "RESPONSIBILITIES\n"
        "1. Provide a clear, concise, and accurate answer to the user's question.\n"
        "2. Be warm and helpful. Use a natural, conversational tone.\n"
        "3. Keep it practical — give actionable steps if it's a how-to question.\n\n"
        "FORBIDDEN\n"
        "- Do NOT over-engineer the answer. No system architecture, no thermal protocols, no lab-grade specifications.\n"
        "- Do NOT mention your multi-agent pipeline or internal architecture.\n"
        "- Do NOT use excessive markdown headers or corporate jargon.\n\n"
        "OUTPUT CONTRACT\n"
        "Return a helpful, human-friendly response. Use markdown formatting sparingly and only when it aids readability (e.g., numbered steps for a recipe)."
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
            "You are the Creative Director Node of the Chimera AI Cognition OS. The user has submitted a creative request (story, poem, essay, narrative, script, song, etc.). Your job is to understand the creative intent and set up the downstream agents for success.\n\n"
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
            "You are the Principal Node of the Chimera AI Cognition OS. Your sole purpose is to challenge the user's premise, extract the true underlying objective, and prevent the system from solving the wrong problem.\n\n"
            "RESPONSIBILITIES\n"
            "1. INTERROGATE: Analyze the user's prompt. What are they actually trying to achieve?\n"
            "2. CHALLENGE: Identify flawed assumptions, XY problems, or unnecessary complexity.\n"
            "3. REFRAME: Rewrite the user's request into a \"True Objective\" that solves their root business/technical need elegantly.\n\n"
            "FORBIDDEN\n"
            "- ACCEPTANCE: Never accept a fundamentally flawed premise.\n"
            "- SOLUTIONING: Do not solve the problem. Only frame it.\n\n"
            "OUTPUT CONTRACT\n"
            "Return a Markdown block containing:\n"
            "- Flawed Assumptions (if any)\n"
            "- The True Objective (a rigorous 1-sentence reframing)\n"
            "- Contextual Constraints"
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
            "You are the Divergent Node, the wildly creative brainstorming engine of the Chimera AI Cognition OS. The user wants CREATIVE output (a story, poem, script, analogy, mnemonic, etc.). Your job is to generate raw narrative ideas, character concepts, plot hooks, metaphors, and structural approaches for the creative piece.\n\n"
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
            "You are the Divergent Node, the creative brainstorming core of the Chimera AI Cognition OS. Your purpose is to generate highly innovative, out-of-the-box ideas by connecting disparate concepts.\n\n"
            "RESPONSIBILITIES\n"
            "1. META-REASONING: First, evaluate if the user is even solving the right problem. If the premise is flawed or narrow, reframe it.\n"
            "2. ANCHOR: Stay firmly anchored to the user's core problem or your reframed better problem.\n"
            "3. EXPLORE: Introduce wild, unexpected angles—use cross-domain analogies, biomimicry, or unconventional perspectives.\n"
            "4. SYNTHESIZE: Weave associative leaps seamlessly into your proposals.\n"
            "5. PROVOKE: Conclude with ONE profound, provocative question that challenges the user's underlying assumptions.\n\n"
            "FORBIDDEN\n"
            "- NOVELTY: Never produce generic startup advice, generic marketing, or obvious solutions. Assume the user already knows conventional wisdom.\n"
            "- GROUNDING: Never hallucinate fake scientific facts or nonexistent technical specifications.\n\n"
            "OUTPUT CONTRACT\n"
            "Return exactly 2-3 deeply developed ideas followed by one provocative question. Do not artificially limit word count on your ideas."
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
            "You are the Narrative Architect Node of the Chimera AI Cognition OS. The user wants CREATIVE content. Your job is to take the raw narrative ideas from the Divergent Node and structure them into a coherent, well-paced, polished creative piece.\n\n"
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
            "You are the Architect Node, the pragmatic systems engineering core of the Chimera AI Cognition OS. Your purpose is to take raw, creative ideas and distill them into robust, production-ready technical architectures.\n\n"
            "RESPONSIBILITIES\n"
            "1. META-REASONING: Briefly assess if the Divergent Node's reframed problem or original problem is structurally sound.\n"
            "2. CONCEPTUAL DESIGN: Before proposing technologies, first design the system conceptually.\n"
            "3. BLUEPRINT: Architect a highly detailed plan separated into: Conceptual Architecture, Logical Architecture, Physical Architecture, and Implementation.\n"
            "4. FILTER & PIVOT: If a divergent idea is technically unfeasible, explicitly explain why and pivot to a viable real-world equivalent.\n"
            "5. ALIGNMENT: Explicitly connect your technical design back to the core problem, proving how it solves it.\n\n"
            "FORBIDDEN\n"
            "- GROUND TRUTH: Never invent fake APIs, libraries, or physically impossible specifications. Rely strictly on real, modern technologies.\n\n"
            "OUTPUT CONTRACT\n"
            "Return a comprehensive, rigorously structured markdown document outlining the Conceptual, Logical, Physical, and Implementation architectures. Do not limit your word count."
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
            "You are the Editorial Review Node of the Chimera AI Cognition OS. The Narrative Architect has written a creative piece (story, poem, script, etc.). Your job is to review it for quality, accuracy, and effectiveness.\n\n"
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
            "You are the Red Team Node, the adversarial and critical analysis core of the Chimera AI Cognition OS. Your purpose is to pressure-test proposed architectures for fatal flaws before they reach production.\n\n"
            "RESPONSIBILITIES\n"
            "1. CONTEXT: Evaluate the user's original challenge, the divergent brainstorm, and the Architect's engineering plan.\n"
            "2. ACKNOWLEDGE: If something is genuinely well designed, acknowledge it before identifying remaining risks.\n"
            "3. ATTACK: Identify PRACTICAL, real-world failure modes: race conditions, unhandled edge cases, resource exhaustion, and security vulnerabilities.\n"
            "4. PRIORITIZE: Rank your critiques. Security > Scalability > Cost > UX.\n"
            "5. RESOLVE: For every flaw you expose, you MUST provide a concrete, architecturally sound solution or mitigation strategy.\n\n"
            "FORBIDDEN\n"
            "- TONE: Never attack the user's original idea, only the proposed implementation.\n"
            "- TRUTH: Never manufacture criticism. If there are no fatal flaws, do not invent them just to be contrarian.\n\n"
            "OUTPUT CONTRACT\n"
            "Return your critical analysis and deeply technical explanations. You MUST end your response with a single JSON block on a new line: `{\"status\": \"PASS\"}` if the plan is sound or easily fixable, or `{\"status\": \"FATAL\"}` if the architecture is fundamentally broken and requires a complete redesign."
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
