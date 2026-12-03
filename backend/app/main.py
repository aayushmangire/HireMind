"""HireMind — Multi-Agent Candidate Evaluation API."""

import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from .config import settings
from .routers import health, evaluate, job_seekers

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)-7s | %(name)s | %(message)s",
    datefmt="%H:%M:%S",
)

app = FastAPI(
    title="HireMind — Multi-Agent Candidate Evaluation API",
    description=(
        "AI-powered candidate evaluation using 4 independent Gemini agents, "
        "hiring decision guidance, and weighted adjudication."
    ),
    version="2.0.0",
)


@app.exception_handler(Exception)
async def global_exception_handler(request, exc: Exception):
    logging.error(f"Unhandled error: {exc}", exc_info=True)
    return JSONResponse(
        status_code=500,
        content={"detail": f"Internal error: {str(exc)}"},
    )


allow_wildcard = "*" in settings.cors_origin_list
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if allow_wildcard else settings.cors_origin_list,
    allow_credentials=not allow_wildcard,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(evaluate.router)
app.include_router(job_seekers.router)


@app.get("/")
async def root():
    """Service metadata endpoint."""
    return {
        "service": "HireMind Evaluation API",
        "status": "ok",
        "default_model": settings.llm_model,
    }
