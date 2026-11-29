export interface TempSampleCandidate {
  id: string;
  label: string;
  badge: string;
  name: string;
  jobDescription: string;
  resume: string;
  transcript: string;
}

export const TEMP_SAMPLE_CANDIDATES: TempSampleCandidate[] = [
  {
    id: 'strong-backend',
    label: 'Strong JD Match',
    badge: 'Expected: Hire / Strong Hire',
    name: 'Maya Lin',
    jobDescription:
      'Staff Backend & Distributed Systems Engineer — Python, FastAPI, Kafka, PostgreSQL, Redis, Kubernetes, OpenTelemetry, AWS, and high-throughput microservices.',
    resume: `Maya Lin
maya.lin@example.dev | +1 (415) 555-0148
B.S. in Computer Science, UC Berkeley, 2018

EXPERIENCE
Staff Backend Engineer | StreamPulse | 2022 - Present
- Architected Python and FastAPI microservices consuming 45k events/sec over Kafka with 32ms p99 latency.
- Tuned PostgreSQL partitioning and Redis read-through caching, cutting database CPU load by 42% and AWS spend by 28%.
- Rolled out OpenTelemetry tracing across 14 Kubernetes services, reducing incident MTTR from 90 minutes to 12 minutes.
- Mentored 4 mid-level engineers through design reviews and load-testing drills.

Senior Software Engineer | FinLedger | 2019 - 2022
- Built idempotent payment settlement workers in Python and PostgreSQL processing $12M daily volume with 99.99% uptime.

SKILLS
Python, FastAPI, Kafka, PostgreSQL, Redis, Kubernetes, Docker, AWS, OpenTelemetry, Distributed Systems, CI/CD`,
    transcript: `Interviewer: Walk me through how you scaled your Kafka and FastAPI pipeline at StreamPulse.
Maya: I designed the partitioning strategy and bounded backpressure queues in Python and FastAPI so our Kafka consumers stayed under 32ms p99 latency even at 45k events/sec. We paired that with Redis caching and PostgreSQL table partitioning, which dropped database CPU by 42% and saved 28% on AWS infrastructure.

Interviewer: Tell me about a technical disagreement with a teammate.
Maya: A staff peer wanted to introduce a new distributed cache cluster across every Kubernetes service. Instead of arguing opinions, we ran a two-day benchmark comparing Redis read-through caching against a simpler local cache. The team aligned around the empirical latency numbers and avoided extra operational complexity.

Interviewer: What is a mistake you made recently and what did you learn?
Maya: Early on at StreamPulse I shipped an aggressive retry policy without jitter, which amplified a transient outage. I owned the post-mortem, added exponential backoff with jitter and OpenTelemetry alerts, and changed our rollout checklist.`,
  },
  {
    id: 'mixed-frontend',
    label: 'Mixed / Borderline',
    badge: 'Expected: Lean Hire / Hire',
    name: 'Devon Brooks',
    jobDescription:
      'Senior Frontend & Design Systems Engineer — React, TypeScript, Next.js, Design Systems, WCAG Accessibility, GraphQL, and Core Web Vitals optimization.',
    resume: `Devon Brooks
devon.brooks@example.dev
B.A. in Interactive Media, 2020

EXPERIENCE
Frontend Engineer | PixelCraft | 2021 - Present
- Built reusable React and TypeScript UI components for internal admin dashboards.
- Migrated legacy jQuery forms to React and Tailwind CSS, improving developer velocity across 2 squads.
- Collaborated with designers in Figma to standardize button and modal styles.

SKILLS
React, TypeScript, JavaScript, Figma, Design Systems, Next.js, GraphQL`,
    transcript: `Interviewer: How have you approached WCAG accessibility and Core Web Vitals in Next.js?
Devon: At PixelCraft we mostly focused on React component consistency and Tailwind styling with our Figma design team. I used semantic buttons in a few dialogs, though we did not run formal WCAG accessibility audits or measure Core Web Vitals numbers in production.

Interviewer: How do you work with GraphQL and cross-functional stakeholders?
Devon: I worked closely with product managers and backend engineers to consume GraphQL queries for our dashboard views. When requirements changed mid-sprint, I synced with the team to reprioritize UI tickets constructively.`,
  },
  {
    id: 'weak-redflag',
    label: 'Weak / Red Flags',
    badge: 'Expected: No Hire',
    name: 'Chris Mercer',
    jobDescription:
      'Senior Cloud & Distributed Systems Engineer — Kubernetes, Terraform, AWS, Go, Python, Kafka, PostgreSQL, Zero-Trust security, and production incident response.',
    resume: `Chris Mercer
chris.mercer@example.dev

EXPERIENCE
Systems Consultant | Freelance | 2023 - Present
- Assisted with website updates and basic cloud dashboard checks.

SKILLS
Kubernetes, Terraform, Kafka, Go, Zero-Trust`,
    transcript: `Interviewer: Your resume lists Kubernetes, Terraform, Kafka, and Zero-Trust. Can you walk through a production incident you owned?
Chris: I do not remember the exact details because someone else handled the Kubernetes cluster and Terraform scripts. I mostly watched the dashboard and have no experience debugging Kafka or PostgreSQL directly.

Interviewer: How did you handle disagreements or mistakes on that project?
Chris: That was not my job really, the senior engineer forgot to document it so I didn't really touch Go or AWS.`,
  },
];
