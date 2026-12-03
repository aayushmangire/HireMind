"""Job Seekers Router — live ATS role discovery and tailored Resume/LinkedIn/Company fit analysis."""

from __future__ import annotations

import logging
import os
from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from pydantic import BaseModel
from ..config import settings
from ..schemas.job_seeker import CompanyDiscoveryResponse
from ..services.ats_fetcher import fetch_company_ats_jobs
from ..services.job_seeker_analyzer import analyze_job_seeker_fit
from ..services.parser import extract_text

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/job-seekers", tags=["job-seekers"])


class DiscoverCompanyRequest(BaseModel):
    """JSON payload for live ATS open-role discovery."""

    company_name: str
    careers_or_ats_url: str = ""
    target_role: str = ""
    resume_text: str = ""


@router.post("/discover-company", response_model=CompanyDiscoveryResponse)
async def discover_company_openings(payload: DiscoverCompanyRequest):
    """Scan live Greenhouse, Lever, or Ashby public boards for open roles at a company."""
    company = payload.company_name.strip()
    if not company:
        raise HTTPException(status_code=400, detail="company_name is required for discovery.")

    ats = await fetch_company_ats_jobs(
        company_name=company,
        careers_or_ats_url=payload.careers_or_ats_url.strip(),
        target_role=payload.target_role.strip(),
        resume_text=payload.resume_text.strip(),
    )

    return CompanyDiscoveryResponse(
        company_name=company,
        ats_provider_detected=ats.provider,
        ats_slug_detected=ats.slug,
        board_url=ats.board_url,
        total_open_roles=ats.total_open_roles,
        department_breakdown=ats.department_breakdown,
        recurring_skills=ats.recurring_skills,
        jobs=ats.jobs[:20],
        note=ats.note,
    )


async def _read_optional_upload(upload: UploadFile | None, label: str) -> str:
    if upload is None:
        return ""
    if upload.size and upload.size > settings.max_file_size_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"{label} file too large. Maximum: {settings.max_file_size_mb}MB",
        )
    raw_bytes = await upload.read()
    if not raw_bytes:
        return ""
    try:
        return extract_text(raw_bytes, upload.filename or f"{label.lower()}.txt")
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/analyze")
async def analyze_job_seeker(
    resume_file: UploadFile | None = File(None, description="Candidate resume (PDF, DOCX, TXT, MD)"),
    linkedin_pdf: UploadFile | None = File(None, description="Optional LinkedIn Save-to-PDF export"),
    resume_text: str = Form("", description="Raw candidate resume text"),
    company_name: str = Form("", description="Target company name"),
    target_role: str = Form("", description="Target role title"),
    job_description: str = Form("", description="Target job description text"),
    careers_or_ats_url: str = Form("", description="Optional company careers or ATS URL"),
    linkedin_text: str = Form("", description="Optional pasted LinkedIn profile text"),
    linkedin_url: str = Form("", description="Optional public LinkedIn URL for disambiguation"),
    candidate_name: str = Form("", description="Optional candidate name override"),
    api_key: str = Form("", description="Optional Gemini API key override"),
    model: str = Form("", description="Optional Gemini model override"),
):
    """Analyze candidate Resume (+ optional LinkedIn) against target JD and live company hiring signals."""
    extracted_resume = resume_text.strip()
    if resume_file is not None:
        file_resume = await _read_optional_upload(resume_file, "Resume")
        if file_resume:
            extracted_resume = file_resume

    extracted_linkedin = linkedin_text.strip()
    if linkedin_pdf is not None:
        file_linkedin = await _read_optional_upload(linkedin_pdf, "LinkedIn PDF")
        if file_linkedin:
            extracted_linkedin = (
                f"{file_linkedin}\n\n{extracted_linkedin}".strip()
                if extracted_linkedin
                else file_linkedin
            )

    if not extracted_resume or len(extracted_resume.strip()) < 25:
        raise HTTPException(
            status_code=400,
            detail="Please provide a readable resume file or paste at least a short resume summary.",
        )

    clean_company = company_name.strip()
    clean_jd = job_description.strip()
    if not clean_company and not clean_jd:
        raise HTTPException(
            status_code=400,
            detail="Please provide a Target Company Name, a Target Job Description, or both.",
        )

    effective_key = (
        api_key.strip()
        or settings.gemini_api_key
        or os.getenv("GEMINI_API_KEY", "")
        or os.getenv("GOOGLE_API_KEY", "")
    ).strip()

    if not effective_key:
        raise HTTPException(
            status_code=400,
            detail="GEMINI_API_KEY is not configured on the server.",
        )

    try:
        return await analyze_job_seeker_fit(
            resume_text=extracted_resume,
            company_name=clean_company,
            target_role=target_role,
            job_description=clean_jd,
            careers_or_ats_url=careers_or_ats_url,
            linkedin_text=extracted_linkedin,
            linkedin_url=linkedin_url,
            candidate_name=candidate_name,
            api_key=effective_key,
            model=model,
        )
    except Exception as exc:
        logger.error(f"Job seeker analysis failed: {exc}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Job seeker analysis failed: {exc}")
