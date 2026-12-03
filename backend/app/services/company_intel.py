"""Live company hiring intelligence combining public ATS feeds and Google Search grounding."""

from __future__ import annotations

import asyncio
import logging
import re
from dataclasses import dataclass, field
from typing import Literal
from google import genai
from ..schemas.job_seeker import SourceCitation
from .ats_fetcher import AtsFetchResult, detect_ats_from_url, fetch_company_ats_jobs
from .gemini_client import GroundedSearchResponse, run_grounded_search_interaction

logger = logging.getLogger(__name__)

ATS_URL_PATTERN = re.compile(
    r"https?://(?:(?:boards|job-boards)\.greenhouse\.io|jobs\.lever\.co|jobs\.ashbyhq\.com)/[A-Za-z0-9_-]+",
    re.I,
)


@dataclass
class CompanyIntelBundle:
    """Combined non-hardcoded hiring intelligence gathered for a target company."""

    company_name: str
    ats: AtsFetchResult
    grounded_brief: str = ""
    confidence: Literal["high", "partial", "jd_only"] = "jd_only"
    citations: list[SourceCitation] = field(default_factory=list)
    data_limitations_note: str | None = None
    search_model_used: str = ""


def _build_search_prompt(company_name: str, target_role: str, careers_url: str, jd_snippet: str) -> str:
    role_ctx = target_role.strip() or (jd_snippet[:120].replace("\n", " ") if jd_snippet else "software/product/technical roles")
    url_hint = f"\nCompany website/careers hint: {careers_url.strip()}" if careers_url.strip() else ""
    return f"""Research current, publicly verifiable hiring priorities and open roles for the company below using Google Search.
Do NOT guess or fabricate facts. Only report what appears in recent public career pages, engineering/company blogs, public LinkedIn job snippets, or news.

Target Company: {company_name.strip()}
Target Role / Track: {role_ctx}{url_hint}

Provide a concise factual research brief covering:
1. Recent hiring activity & teams expanding (e.g., AI/infra/frontend/GTM, remote vs hybrid, recent initiatives driving hiring).
2. Specific technologies, methodologies, or traits repeatedly emphasized in the company's public job postings or engineering blog.
3. Exact public career page or ATS board URL (Greenhouse, Lever, Ashby, or official careers page) if found.
4. Any explicit unknowns (if the company has limited public hiring information available, state that plainly)."""


def _discover_ats_from_search(search_res: GroundedSearchResponse) -> tuple[str, str] | None:
    candidate_urls: list[str] = [c["url"] for c in search_res.citations if c.get("url")]
    candidate_urls.extend(ATS_URL_PATTERN.findall(search_res.text or ""))
    for url in candidate_urls:
        detected = detect_ats_from_url(url)
        if detected:
            return detected
    return None


def _classify_source_type(url: str) -> Literal["ats_board", "job_posting", "web_search", "company_site"]:
    lower = url.lower()
    if any(host in lower for host in ("greenhouse.io", "lever.co", "ashbyhq.com")):
        return "ats_board"
    if any(word in lower for word in ("careers", "jobs", "/job/")):
        return "job_posting"
    return "web_search"


async def gather_company_intelligence(
    client: genai.Client | None,
    company_name: str,
    careers_or_ats_url: str = "",
    target_role: str = "",
    jd_text: str = "",
    resume_text: str = "",
    preferred_model: str | None = None,
) -> CompanyIntelBundle:
    """Gather live ATS postings and Google Search grounded hiring signals in parallel."""
    clean_company = company_name.strip()
    if not clean_company:
        return CompanyIntelBundle(
            company_name="",
            ats=AtsFetchResult(note="No target company specified."),
            confidence="jd_only",
            data_limitations_note="No target company name was provided; analysis focuses strictly on your Job Description.",
        )

    ats_coro = fetch_company_ats_jobs(
        company_name=clean_company,
        careers_or_ats_url=careers_or_ats_url,
        target_role=target_role,
        jd_text=jd_text,
        resume_text=resume_text,
    )

    search_coro = (
        run_grounded_search_interaction(
            client=client,
            prompt=_build_search_prompt(clean_company, target_role, careers_or_ats_url, jd_text),
            preferred_model=preferred_model,
            timeout_seconds=16.0,
        )
        if client is not None
        else asyncio.sleep(0, result=None)
    )

    ats_res, search_res = await asyncio.gather(ats_coro, search_coro, return_exceptions=True)

    if isinstance(ats_res, Exception):
        logger.warning(f"ATS fetch error for {clean_company}: {ats_res}")
        ats_data = AtsFetchResult(note="Public ATS lookup encountered an error.")
    else:
        ats_data = ats_res

    grounded: GroundedSearchResponse | None = None
    if isinstance(search_res, Exception):
        logger.warning(f"Grounded company search failed for {clean_company}: {search_res}")
    elif isinstance(search_res, GroundedSearchResponse):
        grounded = search_res

    # Second-chance ATS lookup if web search surfaced an explicit Greenhouse/Lever/Ashby slug
    if ats_data.total_open_roles == 0 and grounded is not None:
        discovered_ats = _discover_ats_from_search(grounded)
        if discovered_ats:
            try:
                followup = await fetch_company_ats_jobs(
                    company_name=clean_company,
                    careers_or_ats_url=careers_or_ats_url,
                    target_role=target_role,
                    jd_text=jd_text,
                    resume_text=resume_text,
                    explicit_provider_slug=discovered_ats,
                )
                if followup.total_open_roles > 0:
                    ats_data = followup
            except Exception as exc:
                logger.warning(f"Follow-up ATS lookup failed for {discovered_ats}: {exc}")

    # Collect unique verified citations from ATS board, top roles, and web grounding
    citations: list[SourceCitation] = []
    seen_urls: set[str] = set()

    def _add_citation(title: str, url: str, source_type: Literal["ats_board", "job_posting", "web_search", "company_site"]) -> None:
        clean_url = url.strip()
        if clean_url.startswith("http") and clean_url not in seen_urls:
            seen_urls.add(clean_url)
            citations.append(SourceCitation(title=title.strip() or clean_url, url=clean_url, source_type=source_type))

    if ats_data.board_url:
        _add_citation(
            f"{clean_company} Public Job Board ({(ats_data.provider or 'ATS').title()})",
            ats_data.board_url,
            "ats_board",
        )
    for job in ats_data.jobs[:4]:
        _add_citation(f"{job.title} — {clean_company}", job.url, "job_posting")

    if grounded:
        for cit in grounded.citations[:8]:
            _add_citation(cit["title"], cit["url"], _classify_source_type(cit["url"]))

    # Determine honest confidence tier without fabricating company data
    search_citations_count = len(grounded.citations) if grounded else 0
    has_substantive_search = bool(grounded and len(grounded.text) >= 140)

    limitations: list[str] = []
    if ats_data.total_open_roles > 0 or (search_citations_count >= 2 and has_substantive_search):
        confidence: Literal["high", "partial", "jd_only"] = "high"
    elif has_substantive_search or search_citations_count >= 1:
        confidence = "partial"
        limitations.append(
            f"No public Greenhouse, Lever, or Ashby job feed matched {clean_company}; company hiring signals rely on public web search results."
        )
    else:
        confidence = "jd_only"
        limitations.append(
            f"Limited public hiring data was found for {clean_company}. Recommendations are anchored primarily on your target Job Description."
        )

    if ats_data.total_open_roles == 0 and confidence == "high":
        limitations.append(
            f"{clean_company} does not appear to expose an open Greenhouse/Lever/Ashby JSON feed; open role counts are omitted rather than estimated."
        )

    return CompanyIntelBundle(
        company_name=clean_company,
        ats=ats_data,
        grounded_brief=grounded.text if grounded else "",
        confidence=confidence,
        citations=citations[:10],
        data_limitations_note=" ".join(limitations) if limitations else None,
        search_model_used=grounded.model_used if grounded else "",
    )
