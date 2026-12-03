"""Unit and integration tests for HireMind Job Seekers backend services & router."""

from __future__ import annotations

import json
import types
import unittest
from unittest.mock import AsyncMock, patch
from fastapi.testclient import TestClient

from app.main import app
from app.services.ats_fetcher import (
    derive_slug_candidates,
    detect_ats_from_url,
    extract_recurring_skills,
    fetch_company_ats_jobs,
)
from app.services.company_intel import gather_company_intelligence
from app.services.gemini_client import GroundedSearchResponse
from app.services.job_seeker_analyzer import audit_resume_parseability


class AtsFetcherTests(unittest.IsolatedAsyncioTestCase):
    def test_detect_ats_urls(self):
        self.assertEqual(detect_ats_from_url("https://boards.greenhouse.io/stripe/jobs/123"), ("greenhouse", "stripe"))
        self.assertEqual(detect_ats_from_url("https://job-boards.greenhouse.io/embed/acme"), ("greenhouse", "acme"))
        self.assertEqual(detect_ats_from_url("https://jobs.lever.co/vercel/abc"), ("lever", "vercel"))
        self.assertEqual(detect_ats_from_url("https://jobs.ashbyhq.com/linear/xyz"), ("ashby", "linear"))
        self.assertIsNone(detect_ats_from_url("https://example.com/careers"))
        # Path sanitization rejects unsafe traversal strings
        self.assertIsNone(detect_ats_from_url("https://boards.greenhouse.io/../"))

    def test_derive_slug_candidates(self):
        slugs = derive_slug_candidates("Acme Robotics, Inc.", "https://acmerobotics.com/careers")
        self.assertIn("acmerobotics", slugs)
        self.assertIn("acme-robotics", slugs)

    def test_extract_recurring_skills_from_jobs(self):
        jobs = [
            types.SimpleNamespace(
                title="Senior Backend Engineer",
                content_text="We build Python, FastAPI, PostgreSQL, and Kubernetes microservices on AWS.",
                snippet="",
            ),
            types.SimpleNamespace(
                title="Platform Engineer",
                content_text="Own AWS infrastructure with Terraform, Kubernetes, and Docker plus Python tooling.",
                snippet="",
            ),
        ]
        skills = extract_recurring_skills(jobs, resume_text="Built Python and AWS backend services.")  # type: ignore[arg-type]
        by_name = {s.skill: s for s in skills}
        self.assertEqual(by_name["Python"].job_count, 2)
        self.assertTrue(by_name["Python"].in_candidate_resume)
        self.assertEqual(by_name["Kubernetes"].job_count, 2)
        self.assertFalse(by_name["Kubernetes"].in_candidate_resume)


class ParseabilityTests(unittest.TestCase):
    def test_audit_parseability_flags_and_passes(self):
        short_score, short_warnings = audit_resume_parseability("Short text")
        self.assertLess(short_score, 75)
        self.assertGreaterEqual(len(short_warnings), 3)

        solid_resume = """
        Priya Nair
        priya.nair@example.com
        Experience
        Senior Software Engineer — CloudScale (2022–2025)
        - Built distributed Python and FastAPI microservices handling 18k RPS with 99.98% uptime.
        - Reduced PostgreSQL query latency by 42% through partial indexes and Redis caching.
        - Automated AWS EKS deployments via Terraform and GitHub Actions CI/CD pipelines.
        Software Engineer — DevForge (2020–2022)
        - Developed React and TypeScript customer analytics dashboards used by 25k weekly teams.
        Education
        B.S. Computer Science, University of Illinois (2020)
        Skills
        Python, FastAPI, PostgreSQL, Redis, AWS, Kubernetes, Docker, React, TypeScript, Terraform
        """ * 2
        good_score, good_warnings = audit_resume_parseability(solid_resume)
        self.assertGreaterEqual(good_score, 80)
        self.assertEqual(good_warnings, [])


class CompanyIntelAndApiTests(unittest.IsolatedAsyncioTestCase):
    async def test_company_intel_followup_ats_and_jd_only_guard(self):
        # Empty company yields honest jd_only mode with zero fabricated data
        empty_intel = await gather_company_intelligence(client=None, company_name="")
        self.assertEqual(empty_intel.confidence, "jd_only")
        self.assertEqual(empty_intel.citations, [])

        # Follow-up ATS discovery when search uncovers an explicit Greenhouse board URL
        from app.services.ats_fetcher import AtsFetchResult
        from app.schemas.job_seeker import DiscoveredJob

        empty_ats = AtsFetchResult(note="miss")
        discovered_ats = AtsFetchResult(
            provider="greenhouse",
            slug="acmehq",
            board_url="https://boards.greenhouse.io/acmehq",
            total_open_roles=1,
            jobs=[
                DiscoveredJob(
                    id="1",
                    title="Staff Backend Engineer",
                    department="Engineering",
                    location="Remote",
                    work_mode="Remote",
                    url="https://boards.greenhouse.io/acmehq/jobs/1",
                    ats_provider="greenhouse",
                    snippet="Python and Distributed Systems",
                    content_text="Python FastAPI Kubernetes",
                )
            ],
        )
        fake_search = GroundedSearchResponse(
            text="Acme recently expanded its core platform engineering team hiring on boards.greenhouse.io/acmehq.",
            model_used="gemini-4-hydrogen",
            citations=[
                {"title": "Acme Greenhouse Board", "url": "https://boards.greenhouse.io/acmehq"},
                {"title": "Acme Engineering Blog", "url": "https://acme.example/blog"},
            ],
        )

        with (
            patch("app.services.company_intel.fetch_company_ats_jobs", side_effect=[empty_ats, discovered_ats]),
            patch("app.services.company_intel.run_grounded_search_interaction", new=AsyncMock(return_value=fake_search)),
        ):
            bundle = await gather_company_intelligence(
                client=object(),  # type: ignore[arg-type]
                company_name="Acme",
                target_role="Backend Engineer",
            )

        self.assertEqual(bundle.confidence, "high")
        self.assertEqual(bundle.ats.provider, "greenhouse")
        self.assertEqual(bundle.ats.total_open_roles, 1)
        self.assertTrue(any(c.url == "https://boards.greenhouse.io/acmehq" for c in bundle.citations))


class JobSeekersRouterTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_existing_health_endpoint_intact(self):
        resp = self.client.get("/health")
        self.assertEqual(resp.status_code, 200)

    def test_validation_rejects_missing_resume_or_target(self):
        resp = self.client.post("/job-seekers/analyze", data={"resume_text": "", "company_name": "Stripe"})
        self.assertEqual(resp.status_code, 400)

        resp2 = self.client.post(
            "/job-seekers/analyze",
            data={
                "resume_text": "Jane Doe\njane@example.com\nExperience\nBuilt Python systems at Startup Co for 3 years.",
                "company_name": "",
                "job_description": "",
            },
        )
        self.assertEqual(resp2.status_code, 400)

    def test_discover_company_endpoint_returns_live_schema(self):
        from app.services.ats_fetcher import AtsFetchResult
        from app.schemas.job_seeker import DiscoveredJob, SkillFrequency

        mock_ats = AtsFetchResult(
            provider="lever",
            slug="demo",
            board_url="https://jobs.lever.co/demo",
            total_open_roles=2,
            jobs=[
                DiscoveredJob(
                    id="j1",
                    title="Full Stack Engineer",
                    department="Product",
                    location="Remote",
                    work_mode="Remote",
                    url="https://jobs.lever.co/demo/j1",
                    ats_provider="lever",
                    snippet="TypeScript and React",
                )
            ],
            department_breakdown={"Product": 2},
            recurring_skills=[
                SkillFrequency(skill="TypeScript", job_count=2, total_postings_analyzed=2, in_candidate_resume=True)
            ],
            note="Live public job board synced via Lever (2 active openings).",
        )
        with patch("app.routers.job_seekers.fetch_company_ats_jobs", new=AsyncMock(return_value=mock_ats)):
            resp = self.client.post(
                "/job-seekers/discover-company",
                json={"company_name": "DemoCo", "target_role": "Engineer"},
            )
        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertEqual(body["ats_provider_detected"], "lever")
        self.assertEqual(body["total_open_roles"], 2)
        self.assertEqual(body["jobs"][0]["title"], "Full Stack Engineer")

    def test_analyze_endpoint_preserves_citations_and_linkedin_null_rule(self):
        from app.services.ats_fetcher import AtsFetchResult
        from app.schemas.job_seeker import DiscoveredJob, SkillFrequency, SourceCitation
        from app.services.company_intel import CompanyIntelBundle

        sample_bundle = CompanyIntelBundle(
            company_name="Stripe",
            ats=AtsFetchResult(
                provider="greenhouse",
                slug="stripe",
                board_url="https://boards.greenhouse.io/stripe",
                total_open_roles=4,
                jobs=[
                    DiscoveredJob(
                        id="s1",
                        title="Backend Engineer, Payments",
                        department="Payments",
                        location="San Francisco",
                        work_mode="Hybrid",
                        url="https://boards.greenhouse.io/stripe/jobs/s1",
                        ats_provider="greenhouse",
                        snippet="Go Python Distributed Systems",
                        content_text="Build reliable payment ledgers using Go, Python, and Kafka.",
                    )
                ],
                department_breakdown={"Payments": 4},
                recurring_skills=[
                    SkillFrequency(skill="Python", job_count=4, total_postings_analyzed=4, in_candidate_resume=True)
                ],
            ),
            grounded_brief="Stripe continues hiring platform and ledger reliability engineers.",
            confidence="high",
            search_model_used="gemini-4-hydrogen",
        )
        sample_bundle.citations = [
            SourceCitation(
                title="Stripe Job Board",
                url="https://boards.greenhouse.io/stripe",
                source_type="ats_board",
            )
        ]

        mock_draft = {
            "candidate_name": "Alex Rivera",
            "target_role": "Backend Engineer",
            "top_priorities": [
                {
                    "title": "Highlight distributed payments scale",
                    "impact": "high",
                    "action": "Add idempotency & TPS metrics to your top payment API bullet.",
                    "evidence_gap": "Missing TPS numbers",
                }
            ],
            "ats_match": {
                "overall_match_score": 79,
                "subscores": {
                    "jd_keyword_alignment": 80,
                    "company_hiring_fit": 82,
                    "impact_quantification": 74,
                    "ats_parseability": 88,
                },
                "matched_must_haves": ["Python", "PostgreSQL"],
                "missing_must_haves": ["Kafka"],
                "missing_company_trend_skills": ["Go"],
                "matched_nice_to_haves": ["Docker"],
                "parseability_warnings": [],
            },
            "company_needs_summary": ["Ledger correctness and low-latency payment processing."],
            "hiring_focus_areas": ["Payments Infrastructure"],
            "bullet_rewrites": [
                {
                    "section": "Experience",
                    "original_bullet": "Built REST APIs in Python.",
                    "rewritten_bullet": "Engineered Python REST APIs for billing workflows handling [add metric: e.g. X requests/sec].",
                    "why_it_helps": "Connects your Python stack directly to Stripe's reliability bar.",
                    "needs_metric_input": True,
                    "metric_prompt": "Insert peak RPS or p99 latency improvement.",
                }
            ],
            # Intentionally test that backend strips hallucinated linkedin_audit when no LinkedIn input sent
            "linkedin_audit": {
                "headline_feedback": "Should be stripped",
                "suggested_headlines": [],
                "about_feedback": "Should be stripped",
                "consistency_alerts": [],
                "discoverability_keywords_to_add": [],
            },
            "interview_prep": {
                "targeted_questions": [
                    {
                        "question": "How do you prevent double-charges on retries?",
                        "why_they_ask_this": "Core payments idempotency requirement.",
                        "suggested_story_angle": "Walk through your idempotency key storage schema.",
                    }
                ],
                "questions_to_ask_interviewer": ["How does your team test ledger invariants?"],
            },
        }

        with (
            patch("app.services.job_seeker_analyzer.build_gemini_client", return_value=object()),
            patch("app.services.job_seeker_analyzer.gather_company_intelligence", new=AsyncMock(return_value=sample_bundle)),
            patch(
                "app.services.job_seeker_analyzer.run_structured_interaction",
                new=AsyncMock(return_value=(mock_draft, "gemini-4-hydrogen")),
            ),
        ):
            resp = self.client.post(
                "/job-seekers/analyze",
                data={
                    "resume_text": (
                        "Alex Rivera\nalex@example.com\nExperience\n"
                        "Software Engineer\n- Built REST APIs in Python and PostgreSQL for checkout systems.\n"
                        "Education\nB.S. Computer Science\nSkills\nPython, PostgreSQL, Docker"
                    ),
                    "company_name": "Stripe",
                    "target_role": "Backend Engineer",
                    "job_description": "Seeking Backend Engineer with Python, Kafka, and PostgreSQL.",
                    "api_key": "test-key",
                },
            )

        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertFalse(body["has_linkedin_input"])
        self.assertIsNone(body["linkedin_audit"])
        self.assertEqual(body["company_hiring_pulse"]["confidence"], "high")
        self.assertEqual(body["company_hiring_pulse"]["total_open_roles"], 4)
        self.assertEqual(body["company_hiring_pulse"]["citations"][0]["url"], "https://boards.greenhouse.io/stripe")
        self.assertEqual(body["company_hiring_pulse"]["related_open_roles"][0]["content_text"], "")

        # Verify linkedin_audit IS preserved when LinkedIn text is provided
        with (
            patch("app.services.job_seeker_analyzer.build_gemini_client", return_value=object()),
            patch("app.services.job_seeker_analyzer.gather_company_intelligence", new=AsyncMock(return_value=sample_bundle)),
            patch(
                "app.services.job_seeker_analyzer.run_structured_interaction",
                new=AsyncMock(return_value=(mock_draft, "gemini-4-hydrogen")),
            ),
        ):
            resp_li = self.client.post(
                "/job-seekers/analyze",
                data={
                    "resume_text": (
                        "Alex Rivera\nalex@example.com\nExperience\n"
                        "Software Engineer\n- Built REST APIs in Python and PostgreSQL for checkout systems.\n"
                        "Education\nB.S. Computer Science\nSkills\nPython, PostgreSQL, Docker"
                    ),
                    "linkedin_text": "Senior Backend Engineer | Python, Distributed Systems, Payments",
                    "company_name": "Stripe",
                    "api_key": "test-key",
                },
            )
        self.assertEqual(resp_li.status_code, 200)
        self.assertTrue(resp_li.json()["has_linkedin_input"])
        self.assertIsNotNone(resp_li.json()["linkedin_audit"])


if __name__ == "__main__":
    unittest.main()
