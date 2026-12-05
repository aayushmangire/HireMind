/**
 * Temporary sample dossiers & target roles for manual QA testing.
 * Filling a sample populates form inputs ONLY — all analytics are still computed
 * dynamically by the live Gemini AI backend & public ATS/Google Search pipelines.
 */

export interface RecruiterSamplePreset {
  id: string;
  label: string;
  badge: string;
  summary: string;
  candidateName: string;
  jobDescription: string;
  resumeText: string;
  transcriptText: string;
}

export interface JobSeekerSamplePreset {
  id: string;
  label: string;
  badge: string;
  summary: string;
  companyName: string;
  careersOrAtsUrl: string;
  targetRole: string;
  jobDescription: string;
  resumeText: string;
  linkedinText: string;
  linkedinUrl: string;
}

const SHARED_BACKEND_JD = `Senior Backend & AI Platform Engineer
Location: Remote / Hybrid
Responsibilities:
- Architect high-throughput Python (FastAPI) and PostgreSQL microservices handling 15,000+ req/sec.
- Design caching and async job pipelines using Redis and Docker/Kubernetes on AWS.
- Build reliable LLM evaluation, retrieval, and guardrails workflows with observable latency and quality metrics.
- Lead root-cause postmortems, schema migrations, and pragmatic engineering trade-offs across cross-functional teams.

Requirements:
- 4+ years building production backend APIs (Python/Go) and relational data stores (PostgreSQL query optimization).
- Hands-on ownership of container orchestration, CI/CD pipelines, and production observability.
- Demonstrated ability to diagnose bottlenecks and mentor teammates with concrete execution examples.`;

export const RECRUITER_TEST_SAMPLES: RecruiterSamplePreset[] = [
  {
    id: 'maya-strong-fit',
    label: 'Strong Fit — Maya Patel',
    badge: 'Verified Impact',
    summary: 'Metrics-backed backend engineer with verifiable systems depth & honest trade-off discussion.',
    candidateName: 'Maya Patel',
    jobDescription: SHARED_BACKEND_JD,
    resumeText: `Maya Patel
maya.patel@example.com | San Francisco, CA | github.com/mayapatel-dev

SUMMARY
Senior Backend Engineer with 5+ years scaling Python/FastAPI APIs, PostgreSQL data layers, and production LLM evaluation workflows.

EXPERIENCE
Senior Software Engineer — FinLedger Systems (2022–Present)
- Architected FastAPI ledger ingestion services serving 18,400 peak RPS at 99.98% availability on AWS EKS.
- Cut PostgreSQL settlement p99 latency by 44% (from 310ms to 174ms) using composite partial indexes and Redis read-through caching.
- Built an automated LLM extraction QA harness evaluating 12,000+ weekly invoices with deterministic JSON schema validation and human audit sampling.
- Led zero-downtime Postgres migration of a 420GB transactions table using expand-and-contract dual writes.

Software Engineer — PulseData Analytics (2020–2022)
- Developed asynchronous Python data pipelines with Docker and Redis streams processing 4.5M daily telemetry events.
- Reduced AWS compute spend by 26% by right-sizing ECS tasks and consolidating redundant polling workers.

EDUCATION
B.S. Computer Science — University of California, Davis (2020)

SKILLS
Python, FastAPI, PostgreSQL, Redis, Docker, Kubernetes (EKS), AWS, SQL Optimization, Prometheus, OpenTelemetry, GitHub Actions, LLM Evaluation`,
    transcriptText: `Interviewer: Walk us through the toughest latency or reliability bottleneck you personally owned at FinLedger.
Maya Patel: In Q3 last year our merchant payout webhook workers backed up during Friday settlements. Analyzing pg_stat_statements showed a sequential scan on a multi-column status filter plus connection pool exhaustion in FastAPI. I added a concurrent partial index covering unsettled payouts, moved burst retries into Redis Streams with bounded exponential backoff, and tuned SQLAlchemy pool overflow limits. P99 API response dropped from 310ms to 174ms cleanly.

Interviewer: Tell us about a production mistake or architectural trade-off that didn't go perfectly.
Maya Patel: Earlier in that project, I underestimated lock acquisition time during an index build and didn't specify CONCURRENTLY in a staging script someone copied over. We caught heavy lock waits in canary within four minutes, aborted the DDL statement immediately, and instituted an automated linter check in GitHub Actions blocking unflagged index operations on tables over 1M rows.

Interviewer: How do you evaluate reliability when integrating LLMs into backend workflows?
Maya Patel: We treat prompts and schemas like code. Every extraction runs behind strict Pydantic validation plus a golden test suite of 400 historical invoices tracked before any prompt or model bump ships to production.`,
  },
  {
    id: 'devon-risk-audit',
    label: 'High Risk — Devon Brooks',
    badge: 'Evasive Answers',
    summary: 'Bold resume buzzwords paired with thin hands-on proof & blame-shifting in interview.',
    candidateName: 'Devon Brooks',
    jobDescription: SHARED_BACKEND_JD,
    resumeText: `Devon Brooks
devon.brooks@example.com | Austin, TX

EXPERIENCE
Principal Cloud & AI Architect — NovaScale Startup (2023–Present)
- Spearheaded global multi-region Kubernetes mesh powering high-scale microservices and enterprise AI agents.
- Revolutionized backend performance and cut cloud bills substantially across core infrastructure.
- Owned executive roadmap alignment and hyper-growth platform transformation.

Backend Developer — QuickCart (2021–2023)
- Contributed to Python web endpoints and database features for e-commerce store.
- Assisted engineering team with cloud migrations and agile sprint rituals.

EDUCATION
B.A. Business Administration — Texas State University (2021)

SKILLS
Python, Kubernetes, Multi-Region Mesh, Enterprise AI Agents, Microservices, Strategy, PostgreSQL`,
    transcriptText: `Interviewer: Your resume mentions spearheading a global multi-region Kubernetes mesh at NovaScale. Can you walk us through how cross-region traffic failover and Postgres replication worked?
Devon Brooks: Yeah, so at NovaScale I drove the vision side and vendor evaluations for that. Honestly, an external DevOps contractor wrote the actual Terraform and Kubernetes manifests, and our CTO handled the database replication config, so I don't recall the exact YAML or failover mechanics off the top of my head.

Interviewer: On the Python APIs you worked on at QuickCart, how did you profile or fix slow SQL queries?
Devon Brooks: We mostly relied on restarting instances when alerts fired because the legacy codebase was messy and nobody before me documented it. I usually focused more on sprint ceremonies and roadmap decks rather than query plans.

Interviewer: What concrete metrics improved from your cloud cost work?
Devon Brooks: It felt a lot faster overall—I don't have exact percentages or dollar figures handy, and finance never shared the final bill breakdown with engineering.`,
  },
];

export const JOB_SEEKER_TEST_SAMPLES: JobSeekerSamplePreset[] = [
  {
    id: 'stripe-backend-with-linkedin',
    label: 'Stripe · Backend (+ LinkedIn)',
    badge: 'Greenhouse Live + LinkedIn',
    summary: 'Tests live Greenhouse ATS role discovery, company needs, bullet rewrites & LinkedIn consistency audit.',
    companyName: 'Stripe',
    careersOrAtsUrl: 'https://boards.greenhouse.io/stripe',
    targetRole: 'Backend Engineer',
    jobDescription: `About the role:
We are looking for Backend Engineers to build highly reliable payment ledger APIs, idempotent transaction pipelines, and scalable developer financial infrastructure.

What you'll do:
- Design fault-tolerant distributed services in Go, Python, or Java handling high-volume financial workflows.
- Partner with product and infrastructure teams to guarantee data correctness, observability, and low p99 latency.
- Improve database schemas, event-driven processing (Kafka), and API reliability across global traffic.

Requirements:
- 3+ years shipping production backend systems with relational databases (PostgreSQL) and distributed messaging.
- Strong debugging, testing, and clear technical communication across teams.`,
    resumeText: `Alex Rivera
alex.rivera@example.com | Seattle, WA

EXPERIENCE
Software Engineer — PayGrid Commerce (2022–Present)
- Built Python and FastAPI payment checkout and subscription webhook APIs serving online merchants.
- Optimized slow PostgreSQL billing queries by adding covering indexes and Redis caching, cutting p95 latency by 38%.
- Implemented automated Stripe Checkout and refund reconciliation jobs across daily settlement batches.
- Collaborated with frontend engineers on merchant dashboard instrumentation.

Junior Software Engineer — NorthStar Apps (2020–2022)
- Maintained REST endpoints in Python and Docker containers on AWS ECS.
- Wrote unit and integration tests to improve deployment confidence during weekly releases.

EDUCATION
B.S. Computer Science — University of Washington (2020)

SKILLS
Python, FastAPI, PostgreSQL, Redis, REST APIs, Docker, AWS, Git`,
    linkedinUrl: 'https://www.linkedin.com/in/alex-rivera-example',
    linkedinText: `HEADLINE
Software Engineer | Python & Web Applications

ABOUT
Full-stack friendly engineer building web backends and APIs for startups. Passionate about clean code, teamwork, and shipping customer-facing features.

EXPERIENCE
Full Stack Developer at PayGrid Commerce (2022–Present)
Worked on Python web backends, internal admin panels, and database updates.`,
  },
  {
    id: 'linear-company-only',
    label: 'Linear · Fullstack (Company-Only Mode)',
    badge: 'Ashby Live · No JD Needed',
    summary: 'Leaves Target JD empty to benchmark resume strictly against Linear’s live Ashby open roles & web search intel.',
    companyName: 'Linear',
    careersOrAtsUrl: 'https://jobs.ashbyhq.com/linear',
    targetRole: 'Product Engineer',
    jobDescription: '',
    resumeText: `Jordan Kim
jordan.kim@example.com | New York, NY

EXPERIENCE
Frontend & Product Engineer — TaskFlow Studio (2022–Present)
- Built collaborative project planning views in TypeScript and React with optimistic UI updates.
- Reduced initial dashboard bundle load time by 34% via route-level code splitting and memoization.
- Designed GraphQL mutations and Node.js backend endpoints backed by PostgreSQL.
- Partnered directly with product designers to refine keyboard shortcuts and drag-and-drop interactions.

Software Engineer — CraftLabs (2020–2022)
- Shipped customer-facing billing and onboarding flows in React, TypeScript, and Tailwind CSS.
- Improved automated end-to-end test reliability across core sign-up journeys.

EDUCATION
B.S. Software Engineering — Rochester Institute of Technology (2020)

SKILLS
TypeScript, React, Node.js, GraphQL, PostgreSQL, Tailwind CSS, Vite, REST APIs`,
    linkedinUrl: '',
    linkedinText: '',
  },
];
