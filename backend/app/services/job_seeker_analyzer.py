"""Job Seeker Resume-to-JD & Live Company Hiring Analyzer powered by Gemini."""

from __future__ import annotations

import logging
import re
import uuid
from datetime import datetime, timezone
from pydantic import BaseModel, Field
from ..schemas.job_seeker import (
    AtsKeywordGap,
    AtsSubscores,
    BulletRewrite,
    CompanyHiringPulse,
    InterviewPrepPack,
    JobSeekerAnalysisResult,
    LinkedInAudit,
    PrepQuestion,
    PriorityAction,
)
from .company_intel import CompanyIntelBundle, gather_company_intelligence
from .gemini_client import build_gemini_client, resolve_api_key, run_structured_interaction

logger = logging.getLogger(__name__)


class _GeminiJobSeekerDraftSchema(BaseModel):
    """Structured synthesis returned by Gemini Pass 2."""

    candidate_name: str
    target_role: str
    top_priorities: list[PriorityAction] = Field(default_factory=list)
    ats_match: AtsKeywordGap
    company_needs_summary: list[str] = Field(default_factory=list)
    hiring_focus_areas: list[str] = Field(default_factory=list)
    bullet_rewrites: list[BulletRewrite] = Field(default_factory=list)
    linkedin_audit: LinkedInAudit | None = None
    interview_prep: InterviewPrepPack


def audit_resume_parseability(resume_text: str) -> tuple[int, list[str]]:
    """Run deterministic ATS structural hygiene checks directly on extracted resume text."""
    warnings: list[str] = []
    score = 92
    lines = [line.strip() for line in resume_text.splitlines() if line.strip()]
    word_count = len(resume_text.split())

    if word_count < 140:
        warnings.append(
            "Resume text is unusually short (<140 words) — verify your PDF isn't image-scanned or missing sections."
        )
        score -= 22
    elif word_count > 1600:
        warnings.append(
            f"Resume is lengthy (~{word_count} words); concise 1-2 page resumes usually scan cleaner in recruiter/ATS reviews."
        )
        score -= 6

    lower = resume_text.lower()
    if not re.search(r"experience|employment|work history|career", lower):
        warnings.append("Missing a standard 'Experience' or 'Work History' heading that ATS parsers look for.")
        score -= 10
    if not re.search(r"education|university|bachelor|master|b\.s\.|m\.s\.|b\.tech|degree", lower):
        warnings.append("No clear 'Education' section detected by keyword scan.")
        score -= 6
    if not re.search(r"skills|technologies|technical stack|competencies|tools", lower):
        warnings.append("Consider adding an explicit 'Skills' section so ATS keyword matchers index your stack accurately.")
        score -= 8

    if not re.search(r"[\w.+-]+@[\w-]+\.[\w.-]+", resume_text):
        warnings.append("No readable email address detected — ensure contact info isn't trapped inside a header image or graphic.")
        score -= 8

    # Excessive consecutive spaces often indicate multi-column PDF tables scrambling reading order
    multi_space_lines = sum(1 for line in lines if "      " in line)
    if multi_space_lines >= 6:
        warnings.append(
            "Wide horizontal spacing detected across multiple lines (typical of multi-column tables); single-column layouts parse more reliably in ATS."
        )
        score -= 10

    bullet_lines = sum(1 for line in lines if re.match(r"^(?:[-*•▪●]|(\d+\.))\s+", line))
    if bullet_lines < 3 and len(lines) > 10:
        warnings.append("Few clear action bullets detected — use clean standard bullets under each role for skimmability.")
        score -= 6

    return max(25, min(100, score)), warnings


def detect_candidate_name(resume_text: str, provided_name: str = "") -> str:
    """Resolve candidate name cleanly without hardcoded dummy names."""
    if provided_name.strip():
        return provided_name.strip()
    for line in resume_text.splitlines()[:8]:
        cleaned = line.strip()
        if not cleaned or "@" in cleaned or "http" in cleaned.lower():
            continue
        cleaned = re.sub(r"^(?:Name|Candidate)\s*:\s*", "", cleaned, flags=re.I).strip()
        if re.match(r"^(?:resume|curriculum|cv|summary|profile|experience|skills|education)", cleaned, re.I):
            continue
        words = cleaned.split()
        if 2 <= len(words) <= 4 and 4 <= len(cleaned) <= 40 and not re.search(r"[0-9/:;{}\[\]()]", cleaned):
            return " ".join(w.capitalize() for w in words)
    return "Candidate"


def _format_company_context_for_prompt(intel: CompanyIntelBundle) -> str:
    parts: list[str] = [
        f"Company: {intel.company_name}",
        f"Intelligence Confidence: {intel.confidence}",
    ]
    if intel.ats.total_open_roles > 0:
        parts.append(
            f"Live ATS Source: {intel.ats.provider} ({intel.ats.total_open_roles} open postings at {intel.ats.board_url})"
        )
        if intel.ats.department_breakdown:
            depts = ", ".join(f"{k}: {v}" for k, v in intel.ats.department_breakdown.items())
            parts.append(f"Department Breakdown: {depts}")
        if intel.ats.recurring_skills:
            skills_summary = ", ".join(
                f"{s.skill} ({s.job_count}/{s.total_postings_analyzed} roles, in_resume={s.in_candidate_resume})"
                for s in intel.ats.recurring_skills
            )
            parts.append(f"Top Recurring Skills Across Live Openings: {skills_summary}")
        sample_roles = "\n".join(
            f"- {j.title} | {j.department or 'General'} | {j.location or j.work_mode or 'Unspecified'} | {j.url}\n  Excerpt: {(j.content_text or j.snippet)[:320]}"
            for j in intel.ats.jobs[:6]
        )
        parts.append(f"Top Relevant Open Roles:\n{sample_roles}")
    else:
        parts.append(f"Live ATS Note: {intel.ats.note}")

    if intel.grounded_brief:
        parts.append(f"Grounded Web Research Summary:\n{intel.grounded_brief[:4000]}")
    if intel.data_limitations_note:
        parts.append(f"Explicit Data Limitation: {intel.data_limitations_note}")
    return "\n\n".join(parts)


async def analyze_job_seeker_fit(
    resume_text: str,
    company_name: str,
    target_role: str = "",
    job_description: str = "",
    careers_or_ats_url: str = "",
    linkedin_text: str = "",
    linkedin_url: str = "",
    candidate_name: str = "",
    api_key: str | None = None,
    model: str | None = None,
) -> JobSeekerAnalysisResult:
    """Analyze a job seeker's resume (and optional LinkedIn profile) against JD and live company intel."""
    resolved_key = resolve_api_key(api_key)
    if not resolved_key:
        raise ValueError("GEMINI_API_KEY is not configured on the server.")

    preferred_model = (model or "").strip() or None
    client = build_gemini_client(resolved_key)

    intel = await gather_company_intelligence(
        client=client,
        company_name=company_name,
        careers_or_ats_url=careers_or_ats_url,
        target_role=target_role,
        jd_text=job_description,
        resume_text=resume_text,
        preferred_model=preferred_model,
    )

    clean_jd = job_description.strip()
    if clean_jd and intel.ats.total_open_roles > 0:
        jd_source_mode = "hybrid"
    elif clean_jd:
        jd_source_mode = "provided_jd"
    else:
        jd_source_mode = "company_openings_benchmark"

    # Build fallback JD digest when user ran Company-Only discovery without pasting a specific JD
    effective_jd_block = clean_jd[:6500]
    if not effective_jd_block:
        if intel.ats.jobs:
            top_postings = "\n\n".join(
                f"[Live Role: {j.title} ({j.department})]\n{j.content_text[:1800]}"
                for j in intel.ats.jobs[:3]
            )
            effective_jd_block = (
                "No single Job Description was pasted. Benchmark candidate against these live openings at the target company:\n"
                + top_postings
            )
        else:
            effective_jd_block = (
                f"No Job Description was pasted and no public ATS openings were retrieved. Target track: {target_role or 'General fit for ' + company_name}."
            )

    parse_score, parse_warnings = audit_resume_parseability(resume_text)
    resolved_name = detect_candidate_name(resume_text, candidate_name)
    has_linkedin_input = bool(linkedin_text.strip())

    linkedin_block = (
        f"LinkedIn Profile Text Provided (from Save-to-PDF or user paste):\n{linkedin_text.strip()[:5500]}"
        if has_linkedin_input
        else "No LinkedIn PDF or profile text was provided. Set `linkedin_audit` to null."
    )
    if linkedin_url.strip():
        linkedin_block += f"\nLinkedIn URL metadata (do not invent unseen page contents): {linkedin_url.strip()}"

    company_context_block = _format_company_context_for_prompt(intel)

    company_display = intel.company_name or "Target Company (JD-Only Mode)"
    synthesis_prompt = f"""You are HireMind's Job Seeker Career Strategist & ATS Coach.
Analyze the candidate's Resume strictly against the Target Role, Job Description, and Retrieved Company Hiring Intelligence.

CRITICAL ANTI-HALLUCINATION RULES:
1. NEVER invent employers, metrics, projects, or skills the candidate does not have in their Resume or LinkedIn text.
2. When proposing `bullet_rewrites`, preserve 100% factual accuracy. Where quantified metrics are missing from the candidate's bullet, set `needs_metric_input: true`, provide a clear `metric_prompt`, and insert a clear bracketed placeholder like `[add metric: e.g. % latency reduction]` inside `rewritten_bullet`.
3. Every item in `company_needs_summary` and `hiring_focus_areas` MUST come directly from the Retrieved Company Hiring Intelligence below or the provided JD. If intelligence confidence is `"jd_only"`, explicitly reflect that focus areas are derived from the JD rather than inventing internal company rumors.
4. `linkedin_audit` MUST be `null` because has_linkedin_input={str(has_linkedin_input).lower()} when false; ONLY populate `linkedin_audit` if LinkedIn profile text was actually provided above.
5. `ats_match.subscores.ats_parseability` should stay close to the measured structural score ({parse_score}/100).

CANDIDATE & TARGET:
Candidate Name Hint: {resolved_name}
Target Company: {company_display}
Target Role Hint: {target_role.strip() or (intel.ats.jobs[0].title if intel.ats.jobs else 'Infer clearest target role from JD/Resume')}

RETRIEVED COMPANY HIRING INTELLIGENCE:
{company_context_block}

TARGET JOB DESCRIPTION / BENCHMARK CONTEXT:
{effective_jd_block}

CANDIDATE RESUME TEXT:
{resume_text.strip()[:9000]}

{linkedin_block}

Return crisp, actionable, zero-fluff JSON adhering strictly to the schema:
- `top_priorities`: 3 highest-leverage concrete actions before applying.
- `bullet_rewrites`: 4-6 impactful rewrites of weak or generic bullets from the resume tailored to this JD + company stack.
- `interview_prep`: 4-6 realistic targeted questions probing exact gaps + 3-5 sharp questions for the candidate to ask {company_display}."""

    raw_draft, synth_model = await run_structured_interaction(
        client=client,
        prompt=synthesis_prompt,
        schema_model=_GeminiJobSeekerDraftSchema,
        preferred_model=preferred_model,
        timeout_seconds=22.0,
    )
    draft = _GeminiJobSeekerDraftSchema.model_validate(raw_draft)

    # Merge deterministic parseability checks without duplicates
    merged_warnings = list(parse_warnings)
    seen_warn = {w.lower() for w in merged_warnings}
    for warn in draft.ats_match.parseability_warnings:
        cleaned_w = warn.strip()
        if cleaned_w and cleaned_w.lower() not in seen_warn:
            seen_warn.add(cleaned_w.lower())
            merged_warnings.append(cleaned_w)

    # Blend LLM parseability estimate gently with deterministic hygiene score
    final_parse_score = round(parse_score * 0.65 + draft.ats_match.subscores.ats_parseability * 0.35)
    subscores = AtsSubscores(
        jd_keyword_alignment=draft.ats_match.subscores.jd_keyword_alignment,
        company_hiring_fit=draft.ats_match.subscores.company_hiring_fit,
        impact_quantification=draft.ats_match.subscores.impact_quantification,
        ats_parseability=max(20, min(100, final_parse_score)),
    )

    ats_match = AtsKeywordGap(
        overall_match_score=draft.ats_match.overall_match_score,
        subscores=subscores,
        matched_must_haves=draft.ats_match.matched_must_haves[:18],
        missing_must_haves=draft.ats_match.missing_must_haves[:15],
        missing_company_trend_skills=draft.ats_match.missing_company_trend_skills[:12],
        matched_nice_to_haves=draft.ats_match.matched_nice_to_haves[:12],
        parseability_warnings=merged_warnings[:8],
    )

    # Enforce deterministic verified company metrics + citations on CompanyHiringPulse
    # Strip content_text from embedded job cards inside final report payload to keep response lean
    compact_roles = [
        job.model_copy(update={"content_text": ""})
        for job in intel.ats.jobs[:8]
    ]

    company_pulse = CompanyHiringPulse(
        company_name=company_display,
        confidence=intel.confidence,
        ats_provider_detected=intel.ats.provider,
        board_url=intel.ats.board_url,
        total_open_roles=intel.ats.total_open_roles,
        department_breakdown=intel.ats.department_breakdown,
        related_open_roles=compact_roles,
        recurring_skills=intel.ats.recurring_skills,
        company_needs_summary=draft.company_needs_summary[:6],
        hiring_focus_areas=draft.hiring_focus_areas[:6],
        citations=intel.citations,
        data_limitations_note=intel.data_limitations_note,
    )

    linkedin_audit = draft.linkedin_audit if has_linkedin_input else None

    models_label = synth_model
    if intel.search_model_used and intel.search_model_used != synth_model:
        models_label = f"{intel.search_model_used} + {synth_model}"

    return JobSeekerAnalysisResult(
        analysis_id=f"js-{uuid.uuid4().hex[:10]}",
        candidate_name=draft.candidate_name.strip() or resolved_name,
        target_role=target_role.strip() or draft.target_role.strip() or "Target Role",
        target_company=company_display,
        evaluated_at=datetime.now(timezone.utc).isoformat(),
        engine_label=f"Gemini Live Grounding ({models_label})",
        jd_source_mode=jd_source_mode,
        has_linkedin_input=has_linkedin_input,
        top_priorities=draft.top_priorities[:5],
        ats_match=ats_match,
        company_hiring_pulse=company_pulse,
        bullet_rewrites=draft.bullet_rewrites[:8],
        linkedin_audit=linkedin_audit,
        interview_prep=draft.interview_prep,
    )
