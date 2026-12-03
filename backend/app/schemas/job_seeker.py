"""Pydantic models for HireMind Job Seekers analysis & live company discovery."""

from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field


class DiscoveredJob(BaseModel):
    """Normalized active posting fetched from a public ATS board."""

    id: str
    title: str
    department: str = ""
    location: str = ""
    work_mode: str = ""
    compensation: str = ""
    url: str
    ats_provider: Literal["greenhouse", "lever", "ashby"]
    posted_or_updated_at: str = ""
    snippet: str = ""
    content_text: str = ""
    relevance_score: float = 0.0


class SkillFrequency(BaseModel):
    """Skill observed across live company postings or target requirements."""

    skill: str
    job_count: int = Field(ge=0)
    total_postings_analyzed: int = Field(ge=0)
    in_candidate_resume: bool = False


class SourceCitation(BaseModel):
    """Verified public URL backing company intelligence or job listings."""

    title: str
    url: str
    source_type: Literal["ats_board", "job_posting", "web_search", "company_site"] = "web_search"


class CompanyDiscoveryResponse(BaseModel):
    """Response from POST /job-seekers/discover-company."""

    company_name: str
    ats_provider_detected: str | None = None
    ats_slug_detected: str | None = None
    board_url: str | None = None
    total_open_roles: int = 0
    department_breakdown: dict[str, int] = Field(default_factory=dict)
    recurring_skills: list[SkillFrequency] = Field(default_factory=list)
    jobs: list[DiscoveredJob] = Field(default_factory=list)
    note: str = ""


class PriorityAction(BaseModel):
    """High-impact action item ranked for the job seeker."""

    title: str
    impact: Literal["high", "medium", "low"] = "high"
    action: str
    evidence_gap: str = ""


class AtsSubscores(BaseModel):
    """Granular readiness dimensions (0-100)."""

    jd_keyword_alignment: int = Field(ge=0, le=100)
    company_hiring_fit: int = Field(ge=0, le=100)
    impact_quantification: int = Field(ge=0, le=100)
    ats_parseability: int = Field(ge=0, le=100)


class AtsKeywordGap(BaseModel):
    """ATS keyword, requirement coverage, and formatting audit."""

    overall_match_score: int = Field(ge=0, le=100)
    subscores: AtsSubscores
    matched_must_haves: list[str] = Field(default_factory=list)
    missing_must_haves: list[str] = Field(default_factory=list)
    missing_company_trend_skills: list[str] = Field(default_factory=list)
    matched_nice_to_haves: list[str] = Field(default_factory=list)
    parseability_warnings: list[str] = Field(default_factory=list)


class CompanyHiringPulse(BaseModel):
    """Live company hiring patterns backed by ATS feeds & grounded web search."""

    company_name: str
    confidence: Literal["high", "partial", "jd_only"] = "partial"
    ats_provider_detected: str | None = None
    board_url: str | None = None
    total_open_roles: int = 0
    department_breakdown: dict[str, int] = Field(default_factory=dict)
    related_open_roles: list[DiscoveredJob] = Field(default_factory=list)
    recurring_skills: list[SkillFrequency] = Field(default_factory=list)
    company_needs_summary: list[str] = Field(default_factory=list)
    hiring_focus_areas: list[str] = Field(default_factory=list)
    citations: list[SourceCitation] = Field(default_factory=list)
    data_limitations_note: str | None = None


class BulletRewrite(BaseModel):
    """Truthful resume bullet rewrite anchored to target role & company needs."""

    section: str = "Experience"
    original_bullet: str
    rewritten_bullet: str
    why_it_helps: str
    needs_metric_input: bool = False
    metric_prompt: str | None = None


class LinkedInAudit(BaseModel):
    """Profile optimization feedback when LinkedIn PDF or text is supplied."""

    headline_feedback: str
    suggested_headlines: list[str] = Field(default_factory=list)
    about_feedback: str
    consistency_alerts: list[str] = Field(default_factory=list)
    discoverability_keywords_to_add: list[str] = Field(default_factory=list)


class PrepQuestion(BaseModel):
    """Tailored interview question grounded in candidate gaps and company needs."""

    question: str
    why_they_ask_this: str
    suggested_story_angle: str


class InterviewPrepPack(BaseModel):
    """Targeted prep guidance for interviews at the target company."""

    targeted_questions: list[PrepQuestion] = Field(default_factory=list)
    questions_to_ask_interviewer: list[str] = Field(default_factory=list)


class JobSeekerAnalysisResult(BaseModel):
    """Complete frontend-ready Job Seeker analysis payload."""

    analysis_id: str
    candidate_name: str
    target_role: str
    target_company: str
    evaluated_at: str
    engine_label: str
    jd_source_mode: Literal["provided_jd", "company_openings_benchmark", "hybrid"] = "provided_jd"
    has_linkedin_input: bool = False
    top_priorities: list[PriorityAction] = Field(default_factory=list)
    ats_match: AtsKeywordGap
    company_hiring_pulse: CompanyHiringPulse
    bullet_rewrites: list[BulletRewrite] = Field(default_factory=list)
    linkedin_audit: LinkedInAudit | None = None
    interview_prep: InterviewPrepPack
