"""Candidate Evaluation Router — supports file uploads and pasted text dossiers."""

import json
import logging
import os
from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from ..config import settings
from ..services.demo_engine import generate_demo_evaluation
from ..services.gemini_evaluator import evaluate_candidate_with_gemini
from ..services.parser import extract_text

logger = logging.getLogger(__name__)
router = APIRouter(tags=["evaluation"])


@router.post("/evaluate")
async def evaluate_candidate(
    resume: UploadFile | None = File(None, description="Resume file (PDF, DOCX, or TXT)"),
    transcript: UploadFile | None = File(None, description="Interview transcript (PDF, DOCX, or TXT)"),
    resume_text: str = Form("", description="Optional raw resume text"),
    transcript_text: str = Form("", description="Optional raw transcript text"),
    job_description_text: str = Form("", description="Optional target job description"),
    candidate_name: str = Form("", description="Optional candidate name"),
    weights_json: str = Form("", description="Optional JSON map of agent weights"),
    api_key: str = Form("", description="Optional Gemini API key override"),
    model: str = Form("", description="Optional Gemini model override"),
    demo_mode: str = Form("false", description="Run in Demo / Simulation mode without LLM calls"),
):
    """Evaluate a candidate dossier using 4 parallel Gemini agents and return frontend-compatible JSON."""
    extracted_resume = resume_text.strip()
    extracted_transcript = transcript_text.strip()

    if resume is not None:
        if resume.size and resume.size > settings.max_file_size_bytes:
            raise HTTPException(
                status_code=413,
                detail=f"Resume file too large. Maximum: {settings.max_file_size_mb}MB",
            )
        resume_bytes = await resume.read()
        extracted_resume = extract_text(resume_bytes, resume.filename or "resume.txt")

    if transcript is not None:
        if transcript.size and transcript.size > settings.max_file_size_bytes:
            raise HTTPException(
                status_code=413,
                detail=f"Transcript file too large. Maximum: {settings.max_file_size_mb}MB",
            )
        transcript_bytes = await transcript.read()
        extracted_transcript = extract_text(transcript_bytes, transcript.filename or "transcript.txt")

    if not extracted_resume and not extracted_transcript:
        raise HTTPException(
            status_code=400,
            detail="Both resume and transcript appear empty. Please provide valid dossier inputs.",
        )

    parsed_weights = None
    if weights_json.strip():
        try:
            parsed_weights = json.loads(weights_json)
        except json.JSONDecodeError:
            parsed_weights = None

    effective_key = (
        api_key.strip()
        or settings.gemini_api_key
        or os.getenv("GEMINI_API_KEY", "")
        or os.getenv("GOOGLE_API_KEY", "")
    ).strip()

    is_demo = str(demo_mode).strip().lower() in ("true", "1", "yes")
    if is_demo:
        return generate_demo_evaluation(extracted_resume, extracted_transcript)

    if not effective_key:
        raise HTTPException(
            status_code=400,
            detail="GEMINI_API_KEY is not configured on the server.",
        )

    try:
        return await evaluate_candidate_with_gemini(
            resume_text=extracted_resume,
            transcript_text=extracted_transcript,
            job_description=job_description_text,
            candidate_name=candidate_name,
            weights=parsed_weights,
            api_key=effective_key,
            model=model.strip() or None,
        )
    except Exception as exc:
        logger.error(f"Gemini evaluation failed: {exc}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Gemini evaluation failed: {exc}")
