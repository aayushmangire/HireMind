import {
  BulletRewrite,
  JobSeekerAnalysisResult,
  LinkedInAudit,
  PriorityAction,
} from '../types/jobSeeker';
import { extractCandidateNameFromResume } from '../utils/fileParser';

const DOMAIN_TERMS: string[] = [
  'Python',
  'TypeScript',
  'JavaScript',
  'React',
  'Next.js',
  'Node.js',
  'Go',
  'Rust',
  'Java',
  'C++',
  'SQL',
  'PostgreSQL',
  'MongoDB',
  'Redis',
  'GraphQL',
  'REST API',
  'FastAPI',
  'Django',
  'AWS',
  'GCP',
  'Azure',
  'Kubernetes',
  'Docker',
  'Terraform',
  'CI/CD',
  'Kafka',
  'Spark',
  'Airflow',
  'dbt',
  'Snowflake',
  'BigQuery',
  'PyTorch',
  'TensorFlow',
  'Machine Learning',
  'LLM',
  'RAG',
  'System Design',
  'Microservices',
  'Observability',
  'Tailwind',
  'Figma',
  'Product Strategy',
  'A/B Testing',
  'Agile',
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasTerm(haystackLower: string, term: string): boolean {
  const rx = new RegExp(`\\b${escapeRegex(term.toLowerCase())}\\b`, 'i');
  return rx.test(haystackLower);
}

function extractBullets(resumeText: string): string[] {
  return resumeText
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => /^(?:[-*•▪●]|\d+\.)\s+/.test(line))
    .map((line) => line.replace(/^(?:[-*•▪●]|\d+\.)\s+/, '').trim())
    .filter((line) => line.length >= 22 && line.length <= 240);
}

export function generateOfflineJobSeekerAnalysis(params: {
  resumeText: string;
  companyName: string;
  targetRole: string;
  jobDescription: string;
  linkedinText?: string;
  candidateName?: string;
  fallbackReason?: string;
}): JobSeekerAnalysisResult {
  const {
    resumeText,
    companyName,
    targetRole,
    jobDescription,
    linkedinText = '',
    candidateName = '',
    fallbackReason,
  } = params;

  const cleanCompany = companyName.trim() || 'Target Company (JD Mode)';
  const cleanRole = targetRole.trim() || 'Target Role';
  const resumeLower = resumeText.toLowerCase();
  const jdLower = jobDescription.toLowerCase();

  // Real lexical scan against user-provided JD and resume — zero static fake results
  const jdTerms = DOMAIN_TERMS.filter((term) => hasTerm(jdLower, term));
  const matchedMustHaves = jdTerms.filter((term) => hasTerm(resumeLower, term));
  const missingMustHaves = jdTerms.filter((term) => !hasTerm(resumeLower, term));

  // Add raw capitalized technical keywords present in JD if few known terms matched
  if (jdTerms.length < 4 && jobDescription.trim()) {
    const extraTokens = Array.from(
      new Set(
        (jobDescription.match(/\b[A-Z][A-Za-z0-9.+#/-]{2,20}\b/g) || []).filter(
          (tok) => !['The', 'And', 'For', 'With', 'You', 'Our', 'Your', 'About', 'Team', 'Role'].includes(tok)
        )
      )
    ).slice(0, 10);

    for (const tok of extraTokens) {
      if (hasTerm(resumeLower, tok)) {
        if (!matchedMustHaves.includes(tok)) matchedMustHaves.push(tok);
      } else if (!missingMustHaves.includes(tok)) {
        missingMustHaves.push(tok);
      }
    }
  }

  const jdAlignment =
    jdTerms.length > 0
      ? Math.round((matchedMustHaves.length / Math.max(matchedMustHaves.length + missingMustHaves.length, 1)) * 100)
      : jobDescription.trim()
      ? 62
      : 55;

  // Deterministic parseability check
  const parseWarnings: string[] = [];
  let parseScore = 90;
  const wordCount = resumeText.trim().split(/\s+/).filter(Boolean).length;
  if (wordCount < 140) {
    parseWarnings.push('Resume text is short (<140 words); ensure PDF text wasn’t flattened as an image.');
    parseScore -= 20;
  }
  if (!/experience|employment|work history/i.test(resumeText)) {
    parseWarnings.push("Missing a standard 'Experience' section header.");
    parseScore -= 10;
  }
  if (!/skills|technologies|stack/i.test(resumeText)) {
    parseWarnings.push("Missing an explicit 'Skills' section header for ATS indexing.");
    parseScore -= 8;
  }
  if (!/[\w.+-]+@[\w-]+\.[\w.-]+/.test(resumeText)) {
    parseWarnings.push('No readable email detected in extracted text.');
    parseScore -= 8;
  }

  // Quantification check on bullets
  const bullets = extractBullets(resumeText);
  const quantifiedBullets = bullets.filter((b) => /\d+%|\$\d+|\d+x|\b\d{2,}\b/i.test(b));
  const impactScore =
    bullets.length > 0
      ? Math.min(95, Math.max(35, Math.round((quantifiedBullets.length / bullets.length) * 85 + 25)))
      : 45;

  const overallScore = Math.round(jdAlignment * 0.48 + parseScore * 0.25 + impactScore * 0.27);

  const bulletRewrites: BulletRewrite[] = bullets
    .filter((b) => !/\d+%|\$\d+|\d+x/i.test(b))
    .slice(0, 4)
    .map((orig) => {
      const topGap = missingMustHaves[0] || matchedMustHaves[0] || 'core workflow performance';
      return {
        section: 'Experience',
        original_bullet: orig,
        rewritten_bullet: `${orig.replace(/\.$/, '')}, driving [add metric: e.g. X% faster delivery or $Y cost savings] aligned with ${topGap}.`,
        why_it_helps: 'Keeps your factual experience intact while prompting quantified impact and target role alignment.',
        needs_metric_input: true,
        metric_prompt: 'Replace the bracketed placeholder with an authentic number (latency %, users served, or revenue/time saved).',
      };
    });

  if (bulletRewrites.length === 0 && bullets.length > 0) {
    bulletRewrites.push({
      section: 'Experience',
      original_bullet: bullets[0],
      rewritten_bullet: bullets[0],
      why_it_helps: 'Strong quantified bullet already present; consider moving it higher under your most recent role.',
      needs_metric_input: false,
      metric_prompt: null,
    });
  }

  const hasLinkedinInput = Boolean(linkedinText.trim());
  let linkedinAudit: LinkedInAudit | null = null;
  if (hasLinkedinInput) {
    const liLower = linkedinText.toLowerCase();
    const missingFromLi = jdTerms.filter((t) => !hasTerm(liLower, t)).slice(0, 6);
    linkedinAudit = {
      headline_feedback:
        'Offline diagnostic checked your pasted/uploaded LinkedIn text against JD terminology.',
      suggested_headlines: [
        `${cleanRole} | ${matchedMustHaves.slice(0, 3).join(' · ') || 'Full-Stack Builder'}`,
        `Helping teams scale ${matchedMustHaves[0] || 'production systems'} | ${cleanRole}`,
      ],
      about_feedback:
        linkedinText.trim().length < 180
          ? 'Your extracted LinkedIn text appears brief — consider adding a 3-sentence About summary rich in target domain keywords.'
          : 'Lead the first two lines of your About section with domain specialization and 1-2 verified metrics.',
      consistency_alerts:
        missingFromLi.length > 0
          ? [`Add missing JD keywords visible on your resume to improve LinkedIn recruiter search ranking: ${missingFromLi.join(', ')}.`]
          : ['No obvious keyword gaps detected offline between your JD terms and LinkedIn text.'],
      discoverability_keywords_to_add: missingFromLi,
    };
  }

  const topPriorities: PriorityAction[] = [
    missingMustHaves.length > 0
      ? {
          title: `Bridge ${missingMustHaves.length} missing JD terms authentically`,
          impact: 'high',
          action: `Where true to your experience, weave exact terminology (${missingMustHaves.slice(0, 4).join(', ')}) into your Skills and top Experience bullets.`,
          evidence_gap: `Not found in extracted resume text.`,
        }
      : {
          title: 'Reconnect live backend for real-time company hiring pulse',
          impact: 'medium',
          action: 'Run this analysis while connected to the HireMind backend to inspect live Greenhouse/Lever/Ashby openings and Google Search hiring signals.',
          evidence_gap: 'Offline mode only compares your resume against pasted JD text.',
        },
    {
      title: 'Quantify non-metric resume bullets',
      impact: 'high',
      action: `${quantifiedBullets.length} of ${Math.max(bullets.length, 1)} detected bullets contain numbers; add scale, latency, or business outcomes to your remaining bullets.`,
      evidence_gap: 'Unquantified bullets score lower with hiring managers.',
    },
    parseWarnings.length > 0
      ? {
          title: 'Fix ATS structural formatting warnings',
          impact: 'medium',
          action: parseWarnings[0],
          evidence_gap: `${parseWarnings.length} parseability signal(s) flagged.`,
        }
      : {
          title: 'Tailor interview stories to missing skills',
          impact: 'medium',
          action: 'Prepare concrete production stories covering the top 3 requirements from the Job Description.',
          evidence_gap: 'Proactive gap framing boosts hiring manager confidence.',
        },
  ];

  return {
    analysis_id: `js-offline-${Date.now().toString(36)}`,
    candidate_name: candidateName.trim() || extractCandidateNameFromResume(resumeText) || 'Candidate',
    target_role: cleanRole,
    target_company: cleanCompany,
    evaluated_at: new Date().toISOString(),
    engine_label: 'Offline Local Lexical Fallback (No Live Company Intel)',
    jd_source_mode: 'provided_jd',
    has_linkedin_input: hasLinkedinInput,
    isOfflineFallback: true,
    top_priorities: topPriorities,
    ats_match: {
      overall_match_score: Math.max(20, Math.min(96, overallScore)),
      subscores: {
        jd_keyword_alignment: jdAlignment,
        company_hiring_fit: jdAlignment,
        impact_quantification: impactScore,
        ats_parseability: Math.max(25, Math.min(100, parseScore)),
      },
      matched_must_haves: matchedMustHaves,
      missing_must_haves: missingMustHaves,
      missing_company_trend_skills: [],
      matched_nice_to_haves: [],
      parseability_warnings: parseWarnings,
    },
    company_hiring_pulse: {
      company_name: cleanCompany,
      confidence: 'jd_only',
      ats_provider_detected: null,
      board_url: null,
      total_open_roles: 0,
      department_breakdown: {},
      related_open_roles: [],
      recurring_skills: [],
      company_needs_summary: [
        'Live company hiring intelligence requires backend connectivity to query Greenhouse/Lever/Ashby boards and Gemini Search grounding.',
      ],
      hiring_focus_areas: jdTerms.slice(0, 5).map((t) => `JD prioritizes ${t}`),
      citations: [],
      data_limitations_note:
        fallbackReason ||
        'Running in Offline Fallback Mode because the HireMind backend was unreachable. No live company postings or web citations were retrieved.',
    },
    bullet_rewrites: bulletRewrites,
    linkedin_audit: linkedinAudit,
    interview_prep: {
      targeted_questions: [
        {
          question: `Walk through your strongest project involving ${matchedMustHaves[0] || cleanRole} and the toughest architectural trade-off you made.`,
          why_they_ask_this: 'Validates depth behind your highest-matched keyword rather than surface familiarity.',
          suggested_story_angle: 'Use Situation → Constraint → Decision → Measured Result.',
        },
        ...(missingMustHaves.length > 0
          ? [
              {
                question: `This role calls for ${missingMustHaves.slice(0, 2).join(' and ')}. How does your adjacent experience transfer?`,
                why_they_ask_this: 'Directly addresses keyword gaps identified between your resume and JD.',
                suggested_story_angle: 'Bridge adjacent tools/patterns honestly and highlight rapid ramp-up examples.',
              },
            ]
          : []),
      ],
      questions_to_ask_interviewer: [
        `What are the most critical milestones the ${cleanRole} hire needs to deliver in their first 90 days at ${cleanCompany}?`,
        'Which engineering or cross-functional bottlenecks is the hiring team prioritizing right now?',
      ],
    },
  };
}
