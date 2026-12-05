"""Gemini-powered multi-agent candidate evaluator using google-genai SDK."""

from __future__ import annotations

import asyncio
import json
import logging
import time
from typing import Any
from google import genai
from pydantic import BaseModel, Field
from ..config import settings

logger = logging.getLogger(__name__)

FALLBACK_MODELS = ["gemini-4-hydrogen", "gemini-3.5-flash-lite", "gemini-4-carbon"]
_MODEL_COOLDOWN_UNTIL: dict[str, float] = {}

DEFAULT_WEIGHTS = {
    "Technical Evaluator": 0.35,
    "Hiring Manager": 0.30,
    "HR & Culture Analyst": 0.20,
    "Skeptic Analyst": 0.15,
}


# ── Structured Pydantic Schemas matching Frontend EvaluationResult ───────────

class SkillSchema(BaseModel):
    name: str
    proficiency: str = Field(description="beginner, intermediate, advanced, or expert")
    source: str = Field(description="resume, transcript, or both")


class ExperienceSchema(BaseModel):
    role: str
    company: str
    duration: str = ""
    key_achievements: list[str] = Field(default_factory=list)


class EducationSchema(BaseModel):
    degree: str
    institution: str
    year: str = ""


class ClaimSchema(BaseModel):
    claim: str
    source: str = Field(description="resume, transcript, or both")
    quote: str


class HighlightSchema(BaseModel):
    question: str
    answer_summary: str
    relevant_claims: list[str] = Field(default_factory=list)


class CandidateProfileSchema(BaseModel):
    name: str
    email: str | None = None
    phone: str | None = None
    skills: list[SkillSchema] = Field(default_factory=list)
    experience: list[ExperienceSchema] = Field(default_factory=list)
    education: list[EducationSchema] = Field(default_factory=list)
    claims: list[ClaimSchema] = Field(default_factory=list)
    transcript_highlights: list[HighlightSchema] = Field(default_factory=list)


class EvidenceSchema(BaseModel):
    fact_or_quote: str
    source: str = Field(description="resume or transcript")
    relevance: str


class AgentEvaluationSchema(BaseModel):
    agent_name: str
    role: str
    score: int = Field(ge=0, le=100)
    confidence: float = Field(ge=0.0, le=1.0)
    recommendation: str = Field(
        description="STRONG_HIRE, HIRE, LEAN_HIRE, LEAN_NO_HIRE, NO_HIRE, or STRONG_NO_HIRE"
    )
    key_strengths: list[str] = Field(default_factory=list)
    red_flags: list[str] = Field(default_factory=list)
    evidence: list[EvidenceSchema] = Field(default_factory=list)
    reasoning: str


class GuidanceMessageSchema(BaseModel):
    agent_name: str
    round_number: int
    message_type: str = Field(description="opening, challenge, response, synthesis, or closing")
    target_agent: str
    content: str
    quote_cited: str = ""
    revised_score: int = Field(ge=0, le=100)
    revised_confidence: float = Field(ge=0.0, le=1.0)


class GuidanceRoundSchema(BaseModel):
    round_number: int
    theme: str
    messages: list[GuidanceMessageSchema]


class DecisionGuidanceSchema(BaseModel):
    bottom_line: str
    hire_if: list[str]
    pass_if: list[str]
    conditions_before_offer: list[str]
    first_90_days_focus: list[str]


class UnresolvedDisagreementSchema(BaseModel):
    topic: str
    agents_involved: list[str]
    summary: str


class SynthesisSchema(BaseModel):
    debate_rounds: list[GuidanceRoundSchema]
    decision_guidance: DecisionGuidanceSchema
    follow_up_questions: list[str]
    summary: str
    reasoning: str
    strengths: list[str]
    concerns: list[str]
    unresolved_disagreements: list[UnresolvedDisagreementSchema] = Field(default_factory=list)


# ── Helper Functions ────────────────────────────────────────────────────────

def _score_to_recommendation(score: int) -> str:
    if score >= 85:
        return "STRONG_HIRE"
    if score >= 74:
        return "HIRE"
    if score >= 62:
        return "LEAN_HIRE"
    if score >= 48:
        return "LEAN_NO_HIRE"
    if score >= 34:
        return "NO_HIRE"
    return "STRONG_NO_HIRE"


def _normalize_weights(raw_weights: dict[str, Any] | None) -> dict[str, float]:
    merged = {}
    for k, default_val in DEFAULT_WEIGHTS.items():
        val = (raw_weights or {}).get(k, default_val)
        try:
            merged[k] = max(0.0, float(val))
        except (TypeError, ValueError):
            merged[k] = default_val
    total = sum(merged.values())
    if total <= 0:
        return dict(DEFAULT_WEIGHTS)
    return {k: round(v / total, 4) for k, v in merged.items()}


async def _generate_structured(
    client: genai.Client,
    prompt: str,
    schema_model: type[BaseModel],
    preferred_model: str,
) -> dict[str, Any]:
    """Call Gemini Interactions API with structured JSON output and automatic model fallback."""
    now = time.monotonic()
    candidates = []
    for m in [preferred_model, *FALLBACK_MODELS]:
        if m and m not in candidates and _MODEL_COOLDOWN_UNTIL.get(m, 0.0) <= now:
            candidates.append(m)
    if not candidates:
        candidates = [m for m in [preferred_model, *FALLBACK_MODELS] if m]

    last_error: Exception | None = None
    json_schema = schema_model.model_json_schema()

    for model_name in candidates:
        try:
            interaction = await asyncio.wait_for(
                client.aio.interactions.create(
                    model=model_name,
                    input=prompt,
                    response_format=json_schema,
                    response_mime_type="application/json",
                    store=False,
                    timeout=14.0,
                ),
                timeout=15.0,
            )
            raw_text = (interaction.output_text or "").strip()
            if raw_text.startswith("```"):
                lines = [l for l in raw_text.splitlines() if not l.strip().startswith("```")]
                raw_text = "\n".join(lines).strip()
            return json.loads(raw_text)
        except Exception as exc:
            last_error = exc
            err_str = str(exc)
            if (
                isinstance(exc, (asyncio.TimeoutError, TimeoutError))
                or "503" in err_str
                or "429" in err_str
                or "unavailable" in err_str.lower()
                or "timed out" in err_str.lower()
            ):
                _MODEL_COOLDOWN_UNTIL[model_name] = time.monotonic() + 120.0
            logger.warning(f"Gemini call failed for model={model_name}: {type(exc).__name__}: {exc}")
            continue

    raise RuntimeError(f"All Gemini models failed: {last_error}")


# ── Agent Prompts ───────────────────────────────────────────────────────────

AGENT_SPECS = [
    (
        "Technical Evaluator",
        "Domain Depth, Architecture & Verification",
        "Evaluate technical/domain mastery strictly from concrete evidence in the resume and interview transcript. "
        "Penalize buzzword-dropping without hands-on implementation proof, evasive answers ('I forgot', 'someone else handled it'), "
        "and missing core Job Description requirements. Never fabricate skills or quotes.",
    ),
    (
        "HR & Culture Analyst",
        "Communication, Teamwork & Accountability",
        "Evaluate communication clarity, collaboration, conflict resolution, intellectual honesty, and ownership. "
        "Penalize blame-shifting, evasive answers, or thin behavioral examples. Cite verbatim quotes from the transcript.",
    ),
    (
        "Hiring Manager",
        "Role Fit, Execution Impact & Velocity",
        "Evaluate business ROI, quantified outcomes, seniority calibration, and ramp-up readiness for the target Job Description. "
        "Be honest when a candidate lacks verified impact or misses key role requirements.",
    ),
    (
        "Skeptic Analyst",
        "Contradictions, Gaps & Risk Assessment",
        "Actively audit resume claims vs. interview transcript proof. Highlight unverified skills, scope inflation, "
        "evasive or low-ownership phrasing, and missing Job Description requirements. Score strictly (low if red flags are severe).",
    ),
]


async def evaluate_candidate_with_gemini(
    resume_text: str,
    transcript_text: str,
    job_description: str = "",
    candidate_name: str = "",
    weights: dict[str, Any] | None = None,
    api_key: str | None = None,
    model: str | None = None,
) -> dict[str, Any]:
    """Run the full 4-agent isolated evaluation + hiring decision guidance using Gemini."""
    resolved_key = (api_key or settings.gemini_api_key or "").strip()
    if not resolved_key:
        raise ValueError("Missing GEMINI_API_KEY")

    preferred_model = (model or settings.llm_model or "gemini-4-hydrogen").strip()
    normalized_weights = _normalize_weights(weights)

    client = genai.Client(
        api_key=resolved_key,
        http_options={"api_version": "v1beta"},
    )

    jd_block = job_description.strip() or "Not specified (evaluate general role readiness and evidence quality)."
    name_hint = candidate_name.strip() or "Auto-detect from resume or use 'Candidate'"

    # Step 1: Extract factual CandidateProfile
    profile_prompt = f"""Extract a strictly factual candidate dossier from the documents below.
CRITICAL RULES:
- NEVER invent education degrees, companies, emails, phone numbers, or quotes that do not appear in the text.
- If education or experience is not listed, return empty arrays [].
- Candidate name hint: {name_hint}

TARGET JOB DESCRIPTION:
{jd_block[:4000]}

RESUME / CV:
{resume_text[:10000]}

INTERVIEW TRANSCRIPT:
{transcript_text[:12000]}"""

    profile_data = await _generate_structured(
        client, profile_prompt, CandidateProfileSchema, preferred_model
    )
    if candidate_name.strip() and (not profile_data.get("name") or profile_data.get("name") == "Candidate"):
        profile_data["name"] = candidate_name.strip()

    # Step 2: Run all 4 independent evaluator agents in parallel (no shared state)
    async def run_agent(agent_name: str, agent_role: str, instruction: str) -> dict[str, Any]:
        agent_prompt = f"""You are the '{agent_name}' ({agent_role}) on a hiring evaluation panel.
{instruction}

Scoring guide (0-100):
- 85-100: STRONG_HIRE (strong verified proof + JD alignment + concrete outcomes)
- 74-84: HIRE
- 62-73: LEAN_HIRE (viable with minor gaps to verify)
- 48-61: LEAN_NO_HIRE (significant gaps or unverified claims)
- 34-47: NO_HIRE
- 0-33: STRONG_NO_HIRE (major mismatches, severe red flags, or evasive answers)

Set agent_name exactly to "{agent_name}" and role exactly to "{agent_role}".
Every evidence.fact_or_quote MUST be a real quote or fact from the documents below.

CANDIDATE PROFILE:
{json.dumps(profile_data, ensure_ascii=False)}

TARGET JOB DESCRIPTION:
{jd_block[:3500]}

RESUME:
{resume_text[:8000]}

INTERVIEW TRANSCRIPT:
{transcript_text[:10000]}"""

        res = await _generate_structured(
            client, agent_prompt, AgentEvaluationSchema, preferred_model
        )
        score = max(0, min(100, int(res.get("score", 50))))
        res["agent_name"] = agent_name
        res["role"] = agent_role
        res["score"] = score
        res["recommendation"] = _score_to_recommendation(score)
        return res

    agent_evaluations = list(
        await asyncio.gather(*(run_agent(n, r, inst) for n, r, inst in AGENT_SPECS))
    )

    # Step 3: Synthesize Decision Guidance & Adjudication
    synthesis_prompt = f"""You are synthesizing practical hiring guidance for a human decision-maker considering employing {profile_data.get('name', 'this candidate')}.
CRITICAL RULES:
- Do NOT write theatrical AI-to-AI roleplay ("I challenge your 92/100 score").
- Each advisor message MUST speak directly to "you" (the hiring manager/employer), giving blunt, plain-spoken guidance on whether to employ this person, what is proven vs. risky, pre-offer checks, and first-90-days guardrails.
- Produce exactly 2 rounds in debate_rounds:
  - Round 1 (theme: "Case For vs. Case Against Employing {profile_data.get('name', 'Candidate')}"): 4 messages (one each from Hiring Manager -> "Why Hire", Skeptic Analyst -> "Why Pause / Pass", Technical Evaluator -> "Hands-On Proof", HR & Culture Analyst -> "Team & Ownership Fit").
  - Round 2 (theme: "Pre-Offer Checks & First-90-Days Guardrails"): 4 messages (one each from Skeptic Analyst -> "Pre-Offer Check", Technical Evaluator -> "Technical Onboarding", HR & Culture Analyst -> "Management Style", Hiring Manager -> "Final Counsel").
- Use the exact revised_score from each agent's evaluation unless a minor +/-3 adjustment is justified.

TARGET JOB DESCRIPTION:
{jd_block[:3000]}

4 INDEPENDENT AGENT EVALUATIONS:
{json.dumps(agent_evaluations, ensure_ascii=False)}"""

    synthesis = await _generate_structured(
        client, synthesis_prompt, SynthesisSchema, preferred_model
    )

    # Compute deterministic weighted score using caller's panel weights
    weighted_score = 0.0
    weighted_conf = 0.0
    for agent in agent_evaluations:
        w = normalized_weights.get(agent["agent_name"], 0.25)
        weighted_score += float(agent["score"]) * w
        weighted_conf += float(agent.get("confidence", 0.75)) * w

    overall_score = max(0, min(100, round(weighted_score)))
    overall_conf = round(max(0.35, min(0.98, weighted_conf)), 2)
    recommendation = _score_to_recommendation(overall_score)

    return {
        "candidate_profile": profile_data,
        "agent_evaluations": agent_evaluations,
        "debate_rounds": synthesis.get("debate_rounds", []),
        "decision_guidance": synthesis.get("decision_guidance"),
        "follow_up_questions": synthesis.get("follow_up_questions", []),
        "final_decision": {
            "recommendation": recommendation,
            "overall_score": overall_score,
            "confidence": overall_conf,
            "summary": synthesis.get("summary", ""),
            "reasoning": synthesis.get("reasoning", ""),
            "agent_weights": normalized_weights,
            "strengths": synthesis.get("strengths", []),
            "concerns": synthesis.get("concerns", []),
            "unresolved_disagreements": synthesis.get("unresolved_disagreements", []),
        },
        "evaluation_mode": "llm",
    }
