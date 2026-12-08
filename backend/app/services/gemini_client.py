"""Shared Gemini v1beta Interactions helpers with model cooldown fallback."""

from __future__ import annotations

import asyncio
import json
import logging
import time
from dataclasses import dataclass, field
from typing import Any
from google import genai
from pydantic import BaseModel
from ..config import settings

logger = logging.getLogger(__name__)

FALLBACK_MODELS = ["gemini-3.5-flash-lite", "gemini-4-hydrogen", "gemini-4-carbon"]
_MODEL_COOLDOWN_UNTIL: dict[str, float] = {}


@dataclass
class GroundedSearchResponse:
    """Result from a Google Search grounded Gemini interaction."""

    text: str
    model_used: str
    citations: list[dict[str, str]] = field(default_factory=list)
    search_queries: list[str] = field(default_factory=list)


def resolve_api_key(override_key: str | None = None) -> str:
    """Resolve Gemini API key from explicit override or environment settings."""
    return (override_key or settings.gemini_api_key or "").strip()


def build_gemini_client(api_key: str) -> genai.Client:
    """Construct a v1beta google-genai client."""
    return genai.Client(
        api_key=api_key,
        http_options={"api_version": "v1beta"},
    )


def _candidate_models(preferred_model: str | None = None) -> list[str]:
    """Return ordered active models respecting temporary 429/503 cooldowns."""
    pref = (preferred_model or "gemini-3.5-flash-lite").strip()
    now = time.monotonic()
    candidates: list[str] = []
    for model_name in [pref, *FALLBACK_MODELS, settings.llm_model]:
        if model_name and model_name not in candidates and _MODEL_COOLDOWN_UNTIL.get(model_name, 0.0) <= now:
            candidates.append(model_name)
    if not candidates:
        candidates = [m for m in [pref, *FALLBACK_MODELS] if m]
    return candidates


def _maybe_mark_cooldown(model_name: str, exc: Exception) -> None:
    err_str = str(exc)
    if (
        isinstance(exc, (asyncio.TimeoutError, TimeoutError))
        or "503" in err_str
        or "429" in err_str
        or "unavailable" in err_str.lower()
        or "timed out" in err_str.lower()
    ):
        _MODEL_COOLDOWN_UNTIL[model_name] = time.monotonic() + 120.0


def _strip_markdown_fences(raw_text: str) -> str:
    text = raw_text.strip()
    if text.startswith("```"):
        lines = [line for line in text.splitlines() if not line.strip().startswith("```")]
        text = "\n".join(lines).strip()
    return text


async def run_structured_interaction(
    client: genai.Client,
    prompt: str,
    schema_model: type[BaseModel],
    preferred_model: str | None = None,
    timeout_seconds: float = 35.0,
) -> tuple[dict[str, Any], str]:
    """Execute a structured JSON Gemini interaction with automatic fallback."""
    errors: list[str] = []
    json_schema = schema_model.model_json_schema()

    for model_name in _candidate_models(preferred_model):
        try:
            interaction = await asyncio.wait_for(
                client.aio.interactions.create(
                    model=model_name,
                    input=prompt,
                    response_format=json_schema,
                    response_mime_type="application/json",
                    store=False,
                    timeout=timeout_seconds,
                ),
                timeout=timeout_seconds + 3.0,
            )
            raw_text = _strip_markdown_fences(interaction.output_text or "")
            if not raw_text:
                raise RuntimeError("Empty structured output returned by Gemini")
            return json.loads(raw_text), model_name
        except Exception as exc:
            _maybe_mark_cooldown(model_name, exc)
            msg = f"{model_name}: {type(exc).__name__}: {str(exc)[:220]}"
            errors.append(msg)
            logger.warning(f"Structured Gemini call failed for {msg}")
            continue

    raise RuntimeError(f"All Gemini models failed for structured generation: {' | '.join(errors)}")


def _extract_citations_and_queries(interaction: Any) -> tuple[list[dict[str, str]], list[str]]:
    """Extract verified URL citations and executed search queries from Interaction steps."""
    citations: list[dict[str, str]] = []
    seen_urls: set[str] = set()
    queries: list[str] = []

    steps = getattr(interaction, "steps", None) or []
    for step in steps:
        step_type = getattr(step, "type", "")
        if step_type == "google_search_call":
            args = getattr(step, "arguments", None)
            step_queries = getattr(args, "queries", None) or []
            for q in step_queries:
                q_str = str(q).strip()
                if q_str and q_str not in queries:
                    queries.append(q_str)
        elif step_type == "model_output":
            contents = getattr(step, "content", None) or []
            for block in contents:
                if getattr(block, "type", "") != "text":
                    continue
                annotations = getattr(block, "annotations", None) or []
                for ann in annotations:
                    url = getattr(ann, "url", None)
                    if not url or not isinstance(url, str):
                        continue
                    clean_url = url.strip()
                    if clean_url.startswith("http") and clean_url not in seen_urls:
                        seen_urls.add(clean_url)
                        title = (getattr(ann, "title", None) or clean_url).strip()
                        citations.append({"title": title, "url": clean_url})

    return citations, queries


async def run_grounded_search_interaction(
    client: genai.Client,
    prompt: str,
    preferred_model: str | None = None,
    timeout_seconds: float = 11.0,
) -> GroundedSearchResponse:
    """Run a Google Search grounded interaction and extract text + URL citations."""
    last_error: Exception | None = None

    for model_name in _candidate_models(preferred_model)[:2]:
        try:
            interaction = await asyncio.wait_for(
                client.aio.interactions.create(
                    model=model_name,
                    input=prompt,
                    tools=[{"type": "google_search"}],
                    store=False,
                    timeout=timeout_seconds,
                ),
                timeout=timeout_seconds + 2.0,
            )
            text = (getattr(interaction, "output_text", None) or "").strip()
            citations, queries = _extract_citations_and_queries(interaction)
            return GroundedSearchResponse(
                text=text,
                model_used=model_name,
                citations=citations,
                search_queries=queries,
            )
        except Exception as exc:
            last_error = exc
            _maybe_mark_cooldown(model_name, exc)
            logger.warning(f"Grounded search failed for model={model_name}: {type(exc).__name__}: {exc}")
            continue

    raise RuntimeError(f"All Gemini models failed for grounded search: {last_error}")
