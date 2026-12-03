"""Public ATS job board fetcher (Greenhouse, Lever, Ashby) with dynamic skill analysis."""

from __future__ import annotations

import asyncio
import html
import logging
import re
from collections import Counter
from dataclasses import dataclass, field
from urllib.parse import urlparse
import httpx
from ..schemas.job_seeker import DiscoveredJob, SkillFrequency

logger = logging.getLogger(__name__)

REQUEST_HEADERS = {
    "User-Agent": "HireMind-JobSeeker-Discovery/1.0 (+https://hiremind-vbgp.onrender.com)",
    "Accept": "application/json",
}

LEGAL_SUFFIXES = {
    "inc",
    "inc.",
    "llc",
    "ltd",
    "ltd.",
    "corp",
    "corp.",
    "corporation",
    "co",
    "co.",
    "company",
    "technologies",
    "technology",
    "labs",
    "ai",
    "io",
}

STOPWORDS = {
    "and",
    "or",
    "the",
    "for",
    "with",
    "to",
    "of",
    "in",
    "a",
    "an",
    "at",
    "on",
    "as",
    "by",
    "is",
    "are",
    "we",
    "you",
    "our",
    "your",
    "will",
    "be",
    "this",
    "that",
    "from",
    "role",
    "team",
    "work",
    "looking",
    "experience",
    "years",
    "strong",
}

# Domain-neutral canonical skill taxonomy matched dynamically against live job text
SKILL_PATTERNS: list[tuple[str, str]] = [
    ("Python", r"\bpython\b"),
    ("TypeScript", r"\btypescript\b"),
    ("JavaScript", r"\bjavascript\b"),
    ("React", r"\breact(?:\.js|js)?\b"),
    ("Next.js", r"\bnext(?:\.js|js)\b"),
    ("Node.js", r"\bnode(?:\.js|js)?\b"),
    ("Go", r"\bgolang\b|\bgo\s+(?:services|backend|microservices)\b"),
    ("Rust", r"\brust\b"),
    ("Java", r"\bjava\b(?!script)"),
    ("C++", r"(?:c\+\+)"),
    ("SQL", r"\bsql\b"),
    ("PostgreSQL", r"\bpostgres(?:ql)?\b"),
    ("MySQL", r"\bmysql\b"),
    ("MongoDB", r"\bmongodb\b"),
    ("Redis", r"\bredis\b"),
    ("GraphQL", r"\bgraphql\b"),
    ("REST APIs", r"\brest(?:ful)?\s+api"),
    ("FastAPI", r"\bfastapi\b"),
    ("Django", r"\bdjango\b"),
    ("AWS", r"\baws\b|amazon web services"),
    ("GCP", r"\bgcp\b|google cloud"),
    ("Azure", r"\bazure\b"),
    ("Kubernetes", r"\bkubernetes\b|\bk8s\b"),
    ("Docker", r"\bdocker\b|containers?"),
    ("Terraform", r"\bterraform\b"),
    ("CI/CD", r"\bci/cd\b|github actions|gitlab ci"),
    ("Kafka", r"\bkafka\b"),
    ("Spark", r"\b(?:apache\s+)?spark\b|\bpyspark\b"),
    ("Airflow", r"\bairflow\b"),
    ("dbt", r"\bdbt\b"),
    ("Snowflake", r"\bsnowflake\b"),
    ("BigQuery", r"\bbigquery\b"),
    ("Databricks", r"\bdatabricks\b"),
    ("PyTorch", r"\bpytorch\b"),
    ("TensorFlow", r"\btensorflow\b"),
    ("LLMs / GenAI", r"\bllms?\b|large language model|generative ai|rag\b|prompt engineering"),
    ("Machine Learning", r"\bmachine learning\b"),
    ("NLP", r"\bnlp\b|natural language processing"),
    ("System Design", r"\bsystem design\b|distributed systems"),
    ("Microservices", r"\bmicroservices?\b"),
    ("Observability", r"\bobservability\b|prometheus|grafana|opentelemetry|datadog"),
    ("Security / Auth", r"\boauth\b|\boidc\b|\bsso\b|iam\b|application security"),
    ("Tailwind CSS", r"\btailwind(?:\s+css)?\b"),
    ("Figma", r"\bfigma\b"),
    ("Product Strategy", r"\bproduct strategy\b|product roadmap"),
    ("A/B Testing", r"\ba/b testing\b|experimentation"),
    ("Agile / Scrum", r"\bagile\b|\bscrum\b"),
    ("Cross-Functional Leadership", r"\bcross[- ]functional\b|stakeholder management"),
]


@dataclass
class AtsFetchResult:
    """Aggregated public ATS job board snapshot for a company."""

    provider: str | None = None
    slug: str | None = None
    board_url: str | None = None
    total_open_roles: int = 0
    jobs: list[DiscoveredJob] = field(default_factory=list)
    department_breakdown: dict[str, int] = field(default_factory=dict)
    recurring_skills: list[SkillFrequency] = field(default_factory=list)
    note: str = ""


def strip_html(raw: str | None) -> str:
    """Convert ATS HTML job descriptions cleanly to plain text."""
    if not raw:
        return ""
    unescaped = html.unescape(raw)
    # Put newlines around block tags before stripping
    with_breaks = re.sub(r"</?(?:p|div|li|br|h[1-6]|tr|ul|ol)[^>]*>", "\n", unescaped, flags=re.I)
    no_tags = re.sub(r"<[^>]+>", " ", with_breaks)
    cleaned = re.sub(r"[ \t]+", " ", no_tags)
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned)
    return cleaned.strip()


def _clean_ats_slug(raw_slug: str) -> str | None:
    cleaned = re.sub(r"[^a-z0-9_-]", "", raw_slug.lower()).strip("-_")
    return cleaned if len(cleaned) >= 2 else None


def detect_ats_from_url(url_or_text: str) -> tuple[str, str] | None:
    """Deterministically detect Greenhouse, Lever, or Ashby provider + board slug from a URL."""
    if not url_or_text:
        return None
    raw = url_or_text.strip()
    if "://" not in raw and ("." in raw or "/" in raw):
        raw = f"https://{raw}"
    try:
        parsed = urlparse(raw)
    except ValueError:
        return None

    host = parsed.netloc.lower()
    parts = [p for p in parsed.path.split("/") if p]
    if not parts:
        return None

    if "greenhouse.io" in host:
        candidate = parts[1] if (parts[0] == "embed" and len(parts) >= 2) else parts[0]
        slug = _clean_ats_slug(candidate)
        return ("greenhouse", slug) if slug else None
    if "lever.co" in host:
        slug = _clean_ats_slug(parts[0])
        return ("lever", slug) if slug else None
    if "ashbyhq.com" in host:
        slug = _clean_ats_slug(parts[0])
        return ("ashby", slug) if slug else None
    return None


def derive_slug_candidates(company_name: str, careers_url: str = "") -> list[str]:
    """Generate clean, non-hardcoded ATS slug candidates from company name or domain."""
    candidates: list[str] = []

    def _add(slug: str) -> None:
        cleaned = re.sub(r"[^a-z0-9-]", "", slug.lower()).strip("-")
        if len(cleaned) >= 2 and cleaned not in candidates:
            candidates.append(cleaned)

    if careers_url.strip():
        detected = detect_ats_from_url(careers_url)
        if detected:
            _add(detected[1])
        try:
            url_str = careers_url.strip()
            if "://" not in url_str:
                url_str = f"https://{url_str}"
            host = urlparse(url_str).netloc.lower()
            host_parts = [p for p in host.split(".") if p and p not in {"www", "careers", "jobs", "apply", "boards"}]
            if host_parts:
                _add(host_parts[0])
        except ValueError:
            pass

    raw_words = [w for w in re.split(r"[^a-zA-Z0-9]+", company_name.lower()) if w]
    trimmed_words = [w for w in raw_words if w not in LEGAL_SUFFIXES]
    base_words = trimmed_words or raw_words

    if base_words:
        _add("".join(base_words))
        if len(base_words) > 1:
            _add("-".join(base_words))
            _add(base_words[0])
    if raw_words and raw_words != base_words:
        _add("".join(raw_words))

    return candidates[:4]


def _tokenize_role(text: str) -> set[str]:
    return {
        tok
        for tok in re.findall(r"[a-z0-9\+\#\.]{2,}", text.lower())
        if tok not in STOPWORDS
    }


TRACK_EXPANSIONS: dict[str, set[str]] = {
    "frontend": {"software", "engineer", "ui", "web", "react", "design", "product"},
    "backend": {"software", "engineer", "systems", "platform", "infrastructure", "distributed", "api"},
    "fullstack": {"software", "engineer", "product", "web", "full"},
    "ml": {"machine", "learning", "ai", "research", "data", "scientist"},
    "ai": {"machine", "learning", "llm", "research", "engineer", "data"},
}


def _compute_role_relevance(title: str, department: str, content: str, target_role: str, jd_text: str) -> float:
    role_tokens = _tokenize_role(target_role)
    jd_tokens = _tokenize_role(jd_text[:1200]) if jd_text else set()
    if not role_tokens and not jd_tokens:
        return 1.0

    title_tokens = _tokenize_role(f"{title} {department}")
    body_tokens = _tokenize_role(content[:1600])

    score = 0.0
    if role_tokens:
        title_overlap = len(role_tokens & title_tokens) / max(len(role_tokens), 1)
        body_overlap = len(role_tokens & body_tokens) / max(len(role_tokens), 1)
        expanded: set[str] = set()
        for tok in role_tokens:
            expanded.update(TRACK_EXPANSIONS.get(tok, set()))
        synonym_boost = (len(expanded & title_tokens) * 8.0) if expanded else 0.0
        score += title_overlap * 70.0 + body_overlap * 20.0 + min(synonym_boost, 24.0)
    if jd_tokens:
        jd_overlap = len(jd_tokens & (title_tokens | body_tokens)) / max(min(len(jd_tokens), 25), 1)
        score += jd_overlap * 30.0
    return round(score, 2)


def _normalize_work_mode(text: str) -> str:
    lower = text.lower()
    if "remote" in lower and "hybrid" in lower:
        return "Hybrid / Remote"
    if "remote" in lower:
        return "Remote"
    if "hybrid" in lower:
        return "Hybrid"
    if lower.strip():
        return "Onsite / Flexible"
    return ""


async def _fetch_greenhouse(client: httpx.AsyncClient, slug: str) -> tuple[str, str, list[DiscoveredJob]] | None:
    url = f"https://boards-api.greenhouse.io/v1/boards/{slug}/jobs?content=true"
    try:
        resp = await client.get(url)
        if resp.status_code != 200:
            return None
        payload = resp.json()
        raw_jobs = payload.get("jobs") or []
        if not raw_jobs:
            return None

        jobs: list[DiscoveredJob] = []
        for item in raw_jobs:
            depts = [d.get("name", "") for d in (item.get("departments") or []) if isinstance(d, dict) and d.get("name")]
            loc = ""
            if isinstance(item.get("location"), dict):
                loc = item["location"].get("name", "") or ""
            plain = strip_html(item.get("content", ""))
            jobs.append(
                DiscoveredJob(
                    id=str(item.get("id", "")),
                    title=str(item.get("title", "Untitled Role")).strip(),
                    department=", ".join(depts),
                    location=loc.strip(),
                    work_mode=_normalize_work_mode(f"{loc} {item.get('title', '')}"),
                    url=str(item.get("absolute_url") or f"https://boards.greenhouse.io/{slug}/jobs/{item.get('id', '')}"),
                    ats_provider="greenhouse",
                    posted_or_updated_at=str(item.get("updated_at") or ""),
                    snippet=plain[:280],
                    content_text=plain[:6000],
                )
            )
        return ("greenhouse", f"https://boards.greenhouse.io/{slug}", jobs)
    except Exception as exc:
        logger.debug(f"Greenhouse fetch miss for {slug}: {exc}")
        return None


async def _fetch_lever(client: httpx.AsyncClient, slug: str) -> tuple[str, str, list[DiscoveredJob]] | None:
    url = f"https://api.lever.co/v0/postings/{slug}?mode=json&limit=40"
    try:
        resp = await client.get(url)
        if resp.status_code != 200:
            return None
        raw_jobs = resp.json()
        if not isinstance(raw_jobs, list) or not raw_jobs:
            return None

        jobs: list[DiscoveredJob] = []
        for item in raw_jobs:
            cats = item.get("categories") or {}
            dept = str(cats.get("team") or cats.get("department") or "").strip()
            loc = str(cats.get("location") or "").strip()
            work_type = str(item.get("workplaceType") or cats.get("commitment") or "")
            lists_text = "\n".join(
                f"{blk.get('text', '')}: {strip_html(blk.get('content', ''))}"
                for blk in (item.get("lists") or [])
                if isinstance(blk, dict)
            )
            plain = "\n\n".join(
                part
                for part in [
                    str(item.get("descriptionPlain") or strip_html(item.get("description", ""))).strip(),
                    lists_text.strip(),
                    str(item.get("additionalPlain") or "").strip(),
                ]
                if part
            )
            jobs.append(
                DiscoveredJob(
                    id=str(item.get("id", "")),
                    title=str(item.get("text", "Untitled Role")).strip(),
                    department=dept,
                    location=loc,
                    work_mode=_normalize_work_mode(f"{work_type} {loc}"),
                    url=str(item.get("hostedUrl") or f"https://jobs.lever.co/{slug}/{item.get('id', '')}"),
                    ats_provider="lever",
                    posted_or_updated_at=str(item.get("createdAt") or ""),
                    snippet=plain[:280],
                    content_text=plain[:6000],
                )
            )
        return ("lever", f"https://jobs.lever.co/{slug}", jobs)
    except Exception as exc:
        logger.debug(f"Lever fetch miss for {slug}: {exc}")
        return None


async def _fetch_ashby(client: httpx.AsyncClient, slug: str) -> tuple[str, str, list[DiscoveredJob]] | None:
    url = f"https://api.ashbyhq.com/posting-api/job-board/{slug}?includeCompensation=true"
    try:
        resp = await client.get(url)
        if resp.status_code != 200:
            return None
        payload = resp.json()
        raw_jobs = payload.get("jobs") or []
        if not isinstance(raw_jobs, list) or not raw_jobs:
            return None

        jobs: list[DiscoveredJob] = []
        for item in raw_jobs:
            loc = str(item.get("location") or "").strip()
            dept = str(item.get("department") or item.get("team") or "").strip()
            is_remote = item.get("isRemote")
            work_mode = "Remote" if is_remote is True else _normalize_work_mode(f"{item.get('workplaceType', '')} {loc}")
            comp = ""
            comp_obj = item.get("compensation")
            if isinstance(comp_obj, dict):
                comp = str(comp_obj.get("compensationTierSummary") or "").strip()
            plain = str(item.get("descriptionPlain") or strip_html(item.get("descriptionHtml", ""))).strip()
            jobs.append(
                DiscoveredJob(
                    id=str(item.get("id", "")),
                    title=str(item.get("title", "Untitled Role")).strip(),
                    department=dept,
                    location=loc,
                    work_mode=work_mode,
                    compensation=comp,
                    url=str(item.get("jobUrl") or f"https://jobs.ashbyhq.com/{slug}/{item.get('id', '')}"),
                    ats_provider="ashby",
                    posted_or_updated_at=str(item.get("publishedAt") or ""),
                    snippet=plain[:280],
                    content_text=plain[:6000],
                )
            )
        return ("ashby", f"https://jobs.ashbyhq.com/{slug}", jobs)
    except Exception as exc:
        logger.debug(f"Ashby fetch miss for {slug}: {exc}")
        return None


def extract_recurring_skills(
    jobs: list[DiscoveredJob],
    resume_text: str = "",
    limit: int = 12,
) -> list[SkillFrequency]:
    """Compute real skill frequencies directly across live fetched ATS job texts."""
    if not jobs:
        return []
    sample = jobs[:30]
    counts: Counter[str] = Counter()
    lower_resume = resume_text.lower()

    compiled = [(label, re.compile(pattern, re.I)) for label, pattern in SKILL_PATTERNS]
    for job in sample:
        haystack = f"{job.title}\n{job.content_text or job.snippet}"
        for label, rx in compiled:
            if rx.search(haystack):
                counts[label] += 1

    results: list[SkillFrequency] = []
    for label, count in counts.most_common(limit):
        pattern = dict(SKILL_PATTERNS)[label]
        in_resume = bool(lower_resume and re.search(pattern, lower_resume, re.I))
        results.append(
            SkillFrequency(
                skill=label,
                job_count=count,
                total_postings_analyzed=len(sample),
                in_candidate_resume=in_resume,
            )
        )
    return results


async def fetch_company_ats_jobs(
    company_name: str,
    careers_or_ats_url: str = "",
    target_role: str = "",
    jd_text: str = "",
    resume_text: str = "",
    explicit_provider_slug: tuple[str, str] | None = None,
) -> AtsFetchResult:
    """Query Greenhouse, Lever, and Ashby public boards concurrently for live open roles."""
    explicit = explicit_provider_slug or detect_ats_from_url(careers_or_ats_url)
    slugs = derive_slug_candidates(company_name, careers_or_ats_url)

    async with httpx.AsyncClient(headers=REQUEST_HEADERS, timeout=6.0, follow_redirects=True) as client:
        match: tuple[str, str, list[DiscoveredJob]] | None = None
        matched_slug: str | None = None

        if explicit:
            prov, slug = explicit
            fetcher = {
                "greenhouse": _fetch_greenhouse,
                "lever": _fetch_lever,
                "ashby": _fetch_ashby,
            }.get(prov)
            if fetcher:
                res = await fetcher(client, slug)
                if res:
                    match = res
                    matched_slug = slug

        if match is None and slugs:
            tasks = []
            task_meta: list[tuple[str, str]] = []
            # Query first 2 slug candidates across all 3 ATS providers concurrently
            for slug in slugs[:2]:
                for prov, fetcher in (("greenhouse", _fetch_greenhouse), ("lever", _fetch_lever), ("ashby", _fetch_ashby)):
                    tasks.append(fetcher(client, slug))
                    task_meta.append((prov, slug))

            responses = await asyncio.gather(*tasks, return_exceptions=True)
            best_jobs_count = -1
            for meta, res in zip(task_meta, responses):
                if isinstance(res, tuple) and len(res[2]) > best_jobs_count:
                    best_jobs_count = len(res[2])
                    match = res
                    matched_slug = meta[1]

    if not match:
        return AtsFetchResult(
            note="No public Greenhouse, Lever, or Ashby board automatically matched this company name/URL."
        )

    provider, board_url, jobs = match
    for job in jobs:
        job.relevance_score = _compute_role_relevance(
            job.title,
            job.department,
            job.content_text or job.snippet,
            target_role,
            jd_text,
        )

    sorted_jobs = sorted(jobs, key=lambda j: j.relevance_score, reverse=True)
    dept_counts: Counter[str] = Counter()
    for job in jobs:
        dept = job.department.strip() or "General / Uncategorized"
        dept_counts[dept] += 1

    skill_slice = sorted_jobs[:20] if (target_role.strip() or jd_text.strip()) else jobs[:25]
    recurring = extract_recurring_skills(skill_slice, resume_text=resume_text, limit=12)

    return AtsFetchResult(
        provider=provider,
        slug=matched_slug,
        board_url=board_url,
        total_open_roles=len(jobs),
        jobs=sorted_jobs,
        department_breakdown=dict(dept_counts.most_common(8)),
        recurring_skills=recurring,
        note=f"Live public job board synced via {provider.title()} ({len(jobs)} active openings).",
    )
