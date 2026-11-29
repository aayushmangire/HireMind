import {
  EvaluationResult,
  CandidateProfile,
  SkillItem,
  ExperienceItem,
  EducationItem,
  ClaimItem,
  TranscriptHighlight,
  AgentEvaluation,
  DebateRound,
  RecommendationLevel,
  UnresolvedDisagreement,
  AgentWeights,
} from '../types/evaluation';
import { DEFAULT_AGENT_WEIGHTS, normalizeWeights } from './settingsStorage';

const KNOWN_SKILL_TAXONOMY = [
  // Software & Infrastructure
  'Python', 'Go', 'Rust', 'TypeScript', 'JavaScript', 'C++', 'Java', 'C#', 'SQL',
  'React', 'Next.js', 'Vue', 'Angular', 'Node.js', 'FastAPI', 'Django', 'Flask', 'Spring Boot',
  'PyTorch', 'TensorFlow', 'CUDA', 'vLLM', 'TensorRT', 'Ray', 'DeepSpeed', 'HuggingFace', 'LangChain',
  'Kafka', 'RabbitMQ', 'Redis', 'PostgreSQL', 'MySQL', 'MongoDB', 'DynamoDB', 'Elasticsearch', 'Snowflake',
  'Kubernetes', 'Docker', 'AWS', 'GCP', 'Azure', 'Terraform', 'CI/CD', 'GraphQL', 'REST',
  'Microservices', 'Distributed Systems', 'OpenTelemetry', 'Prometheus', 'Grafana', 'WebAssembly',
  // Product, Design, Data & Business
  'Product Strategy', 'Roadmapping', 'A/B Testing', 'User Research', 'Figma', 'Design Systems',
  'Accessibility', 'WCAG', 'Data Analysis', 'Machine Learning', 'NLP', 'LLM', 'RAG',
  'Agile', 'Scrum', 'Stakeholder Management', 'P&L', 'SQL Analytics', 'Tableau', 'Power BI',
  'Security', 'Zero-Trust', 'OAuth', 'SOC 2', 'GDPR', 'Incident Response',
];

const STOP_WORDS = new Set([
  'about', 'above', 'after', 'again', 'against', 'all', 'also', 'among', 'and', 'any', 'are', 'because',
  'been', 'before', 'being', 'below', 'between', 'both', 'build', 'building', 'but', 'can', 'candidate',
  'company', 'could', 'cross', 'data', 'deep', 'demonstrated', 'design', 'develop', 'developing', 'driven',
  'each', 'engineer', 'engineering', 'ensure', 'equivalent', 'experience', 'experienced', 'fast', 'for',
  'from', 'full', 'good', 'great', 'have', 'having', 'help', 'high', 'highly', 'hiring', 'including',
  'into', 'job', 'knowledge', 'large', 'lead', 'leading', 'like', 'looking', 'make', 'manage', 'managing',
  'more', 'most', 'must', 'need', 'needs', 'nice', 'our', 'out', 'over', 'own', 'ownership', 'part',
  'people', 'plus', 'preferred', 'problem', 'problems', 'product', 'production', 'proven', 'quality',
  'requirements', 'responsibilities', 'role', 'scale', 'seeking', 'senior', 'should', 'skills', 'some',
  'staff', 'strong', 'such', 'support', 'system', 'systems', 'team', 'teams', 'technical', 'technologies',
  'technology', 'that', 'the', 'their', 'them', 'then', 'there', 'these', 'they', 'this', 'those',
  'through', 'time', 'tools', 'understanding', 'using', 'very', 'want', 'well', 'what', 'when', 'where',
  'which', 'while', 'who', 'will', 'with', 'work', 'working', 'would', 'year', 'years', 'your',
]);

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

function scoreToRecommendation(score: number): RecommendationLevel {
  if (score >= 85) return 'STRONG_HIRE';
  if (score >= 74) return 'HIRE';
  if (score >= 62) return 'LEAN_HIRE';
  if (score >= 48) return 'LEAN_NO_HIRE';
  if (score >= 34) return 'NO_HIRE';
  return 'STRONG_NO_HIRE';
}

/**
 * Dynamic, input-driven candidate evaluation engine.
 * Computes scores, evidence citations, debate tensions, and follow-up questions
 * directly from the uploaded/pasted Resume, Transcript, and Job Description.
 */
export function generateDynamicEvaluation(
  resumeText: string,
  transcriptText: string,
  candidateNameInput?: string,
  jobDescriptionInput?: string,
  customWeights?: AgentWeights
): EvaluationResult {
  const weights = normalizeWeights(customWeights || DEFAULT_AGENT_WEIGHTS);
  const jdText = (jobDescriptionInput || '').trim();

  const profile = extractDynamicProfile(resumeText, transcriptText, jdText, candidateNameInput);
  const analysis = analyzeDocumentSignals(resumeText, transcriptText, jdText, profile);
  const evaluations = generateIndependentAgentEvaluations(profile, analysis);
  const debateRounds = generateStructuredDebateRounds(profile, evaluations, analysis);
  const finalDecision = synthesizeFinalDecision(profile, evaluations, debateRounds, weights, analysis, jdText);
  const followUpQuestions = buildFollowUpQuestions(profile, analysis, jdText);

  return {
    candidate_profile: profile,
    agent_evaluations: evaluations,
    debate_rounds: debateRounds,
    final_decision: finalDecision,
    follow_up_questions: followUpQuestions,
    evaluation_mode: 'heuristic',
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. PROFILE EXTRACTION (Strictly grounded in provided text — no fake fallbacks)
// ─────────────────────────────────────────────────────────────────────────────

function extractJdKeywords(jdText: string): string[] {
  if (!jdText) return [];
  const matchedKnown = KNOWN_SKILL_TAXONOMY.filter((skill) => {
    try {
      return new RegExp(`\\b${escapeRegex(skill)}\\b`, 'i').test(jdText);
    } catch {
      return false;
    }
  });

  // Also capture domain keywords that appear prominently in the JD
  const tokenCounts = new Map<string, number>();
  const words = jdText.match(/[A-Za-z][A-Za-z0-9+.#/-]{2,}/g) || [];
  for (const w of words) {
    const lower = w.toLowerCase();
    if (STOP_WORDS.has(lower) || /^\d+$/.test(w)) continue;
    tokenCounts.set(lower, (tokenCounts.get(lower) || 0) + 1);
  }

  const topTokens = Array.from(tokenCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 14)
    .map(([token]) => token);

  const combined = new Set<string>([...matchedKnown]);
  for (const tok of topTokens) {
    if (!Array.from(combined).some((k) => k.toLowerCase() === tok)) {
      combined.add(tok.length <= 4 ? tok.toUpperCase() : tok.charAt(0).toUpperCase() + tok.slice(1));
    }
  }
  return Array.from(combined).slice(0, 18);
}

function extractSentences(text: string): string[] {
  if (!text) return [];
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.replace(/^[A-Za-z\s]+:\s*/, '').trim())
    .filter((s) => s.length >= 25 && s.length <= 280);
}

function findBestSentence(text: string, keywords: string[]): string | null {
  const sentences = extractSentences(text);
  let bestSentence: string | null = null;
  let bestHits = 0;

  for (const sentence of sentences) {
    let hits = 0;
    for (const kw of keywords) {
      try {
        if (new RegExp(`\\b${escapeRegex(kw)}\\b`, 'i').test(sentence)) hits++;
      } catch {
        // skip invalid keyword pattern
      }
    }
    if (hits > bestHits) {
      bestHits = hits;
      bestSentence = sentence;
    }
  }

  if (bestSentence) {
    return `"${bestSentence.replace(/^["'\s]+|["'\s]+$/g, '')}"`;
  }
  return null;
}

function extractEducation(resumeLines: string[]): EducationItem[] {
  const items: EducationItem[] = [];
  const degreePattern =
    /\b(B\.?S\.?|B\.?A\.?|B\.?Tech|B\.?E\.?|M\.?S\.?|M\.?A\.?|M\.?Tech|MBA|Ph\.?D\.?|Bachelor(?:'s)?(?:\s+(?:of|in|degree))?|Master(?:'s)?(?:\s+(?:of|in|degree))?|Doctorate|Associate(?:'s)?\s+(?:of|in|degree)|Diploma\s+in)\b/i;

  for (const line of resumeLines) {
    if (degreePattern.test(line) && line.length < 180) {
      const yearMatch = line.match(/\b(19|20)\d{2}\b/);
      const parts = line.split(/\||—|–|,/).map((p) => p.trim()).filter(Boolean);
      items.push({
        degree: parts[0] || line,
        institution: parts[1] || 'Listed in Resume',
        year: yearMatch ? yearMatch[0] : undefined,
      });
    }
  }
  return items.slice(0, 4);
}

function extractExperience(resumeLines: string[]): ExperienceItem[] {
  const experience: ExperienceItem[] = [];
  const expHeaders = /^(experience|work\s+history|employment|professional\s+experience|career\s+history)/i;
  const stopHeaders = /^(education|skills|technical\s+skills|certifications|projects|publications|awards)/i;

  let inExp = false;
  let current: ExperienceItem | null = null;

  for (const line of resumeLines) {
    if (expHeaders.test(line) && line.length < 40) {
      inExp = true;
      continue;
    }
    if (stopHeaders.test(line) && line.length < 40) {
      if (current) experience.push(current);
      current = null;
      inExp = false;
      continue;
    }

    if (inExp) {
      const looksLikeHeader =
        line.includes('|') ||
        line.includes('—') ||
        line.includes('–') ||
        (/\b(19|20)\d{2}\b/.test(line) && !line.startsWith('-') && !line.startsWith('•'));

      if (looksLikeHeader && line.length < 140) {
        if (current) experience.push(current);
        const parts = line.split(/\||—|–/).map((p) => p.trim()).filter(Boolean);
        current = {
          role: parts[0] || line,
          company: parts[1] || 'Listed in Resume',
          duration: parts[2] || (line.match(/((19|20)\d{2}\s*[-–—to]+\s*((19|20)\d{2}|present|current))/i)?.[0] || ''),
          key_achievements: [],
        };
      } else if (current && (line.startsWith('-') || line.startsWith('•') || line.startsWith('*') || line.length > 24)) {
        current.key_achievements.push(line.replace(/^[-•*]\s*/, ''));
      }
    }
  }
  if (current) experience.push(current);

  return experience.slice(0, 6);
}

function extractTranscriptHighlights(transcriptText: string): TranscriptHighlight[] {
  const lines = transcriptText.split('\n').map((l) => l.trim()).filter(Boolean);
  const highlights: TranscriptHighlight[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.endsWith('?') && line.length > 15 && line.length < 220) {
      const nextAnswer = lines[i + 1] && !lines[i + 1].endsWith('?') ? lines[i + 1] : '';
      if (nextAnswer) {
        highlights.push({
          question: line.replace(/^[A-Za-z\s]+:\s*/, ''),
          answer_summary: nextAnswer.replace(/^[A-Za-z\s]+:\s*/, '').slice(0, 260),
          relevant_claims: [],
        });
      }
    }
    if (highlights.length >= 4) break;
  }

  if (highlights.length === 0) {
    const sentences = extractSentences(transcriptText).slice(0, 3);
    sentences.forEach((s, idx) => {
      highlights.push({
        question: `Transcript Excerpt ${idx + 1}`,
        answer_summary: s,
        relevant_claims: [],
      });
    });
  }

  return highlights;
}

const NEGATIVE_OR_EVASIVE_LINE =
  /\b(do not remember|don't remember|not sure|someone else|they handled|no experience|didn't really|did not|didn't|forgot|not my job|never used)\b/i;

function getPositiveTranscriptText(transcriptText: string): string {
  return transcriptText
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s && !s.endsWith('?') && !NEGATIVE_OR_EVASIVE_LINE.test(s))
    .join(' ');
}

function extractDynamicProfile(
  resumeText: string,
  transcriptText: string,
  jdText: string,
  nameOverride?: string
): CandidateProfile {
  const resumeLines = resumeText.split('\n').map((l) => l.trim()).filter(Boolean);

  let name = nameOverride?.trim();
  if (!name || name === 'Candidate') {
    for (let i = 0; i < Math.min(6, resumeLines.length); i++) {
      const line = resumeLines[i].replace(/^(Name\s*:\s*|Candidate\s*:\s*|Resume\s*of\s*:?\s*)/i, '').trim();
      if (!/^(resume|curriculum|cv|contact|summary|profile|email|phone|objective|experience|skills|education)/i.test(line)) {
        const parts = line.split(/[\s,]+/);
        if (parts.length >= 2 && parts.length <= 4 && line.length >= 4 && line.length <= 36 && !/[0-9@/:;{}[\]()_+=*&^%$#]/.test(line)) {
          name = parts.map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()).join(' ');
          break;
        }
      }
    }
    if (!name) name = 'Candidate';
  }

  const emailMatch = resumeText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = resumeText.match(/(\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/);

  const positiveTranscript = getPositiveTranscriptText(transcriptText);
  const candidateSkillPool = Array.from(new Set([...KNOWN_SKILL_TAXONOMY, ...extractJdKeywords(jdText)]));
  const foundSkills: SkillItem[] = [];

  for (const skill of candidateSkillPool) {
    try {
      const pattern = new RegExp(`\\b${escapeRegex(skill)}\\b`, 'i');
      const inResume = pattern.test(resumeText);
      const inTranscript = pattern.test(positiveTranscript);

      if (inResume || inTranscript) {
        const source: 'resume' | 'transcript' | 'both' =
          inResume && inTranscript ? 'both' : inResume ? 'resume' : 'transcript';
        foundSkills.push({
          name: skill,
          proficiency: source === 'both' ? 'expert' : source === 'transcript' ? 'advanced' : 'intermediate',
          source,
        });
      }
    } catch {
      // skip invalid pattern
    }
  }

  const experience = extractExperience(resumeLines);
  const education = extractEducation(resumeLines);
  const transcriptHighlights = extractTranscriptHighlights(transcriptText);

  const claims: ClaimItem[] = [];
  const claimSeeds = [
    {
      label: 'Quantified Outcomes & Execution',
      keywords: ['%', 'latency', 'throughput', 'revenue', 'reduced', 'improved', 'increased', 'users', 'million', 'ms'],
    },
    {
      label: 'Architecture, Methodology & Problem Solving',
      keywords: ['designed', 'architected', 'built', 'implemented', 'debugged', 'tradeoff', 'benchmark', 'migrated', 'led'],
    },
    {
      label: 'Collaboration, Conflict & Ownership',
      keywords: ['team', 'disagreed', 'conflict', 'mentored', 'stakeholder', 'mistake', 'learned', 'feedback', 'aligned'],
    },
  ];

  for (const seed of claimSeeds) {
    const transcriptQuote = findBestSentence(transcriptText, seed.keywords);
    const resumeQuote = findBestSentence(resumeText, seed.keywords);
    if (transcriptQuote || resumeQuote) {
      claims.push({
        claim: seed.label,
        source: transcriptQuote && resumeQuote ? 'both' : transcriptQuote ? 'transcript' : 'resume',
        quote: transcriptQuote || resumeQuote || '',
      });
    }
  }

  return {
    name,
    email: emailMatch ? emailMatch[0] : undefined,
    phone: phoneMatch ? phoneMatch[0] : undefined,
    skills: foundSkills,
    experience,
    education,
    claims,
    transcript_highlights: transcriptHighlights,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. SIGNAL ANALYSIS (Measures real fit, depth, gaps, and red flags)
// ─────────────────────────────────────────────────────────────────────────────

interface DocumentAnalysis {
  resumeWords: number;
  transcriptWords: number;
  jdSkills: string[];
  matchedJdSkills: string[];
  missingJdSkills: string[];
  jdCoverageRatio: number;
  verifiedSkills: string[];
  resumeOnlySkills: string[];
  metricMatches: number;
  collaborationSignals: number;
  evasiveCount: number;
  redFlagSignals: string[];
  techQuote: string;
  hrQuote: string;
  businessQuote: string;
  skepticQuote: string;
}

function analyzeDocumentSignals(
  resumeText: string,
  transcriptText: string,
  jdText: string,
  profile: CandidateProfile
): DocumentAnalysis {
  const resumeWords = resumeText.trim() ? resumeText.trim().split(/\s+/).length : 0;
  const transcriptWords = transcriptText.trim() ? transcriptText.trim().split(/\s+/).length : 0;

  const jdSkills = extractJdKeywords(jdText);
  const positiveTranscript = getPositiveTranscriptText(transcriptText);
  const combinedCandidateText = `${resumeText}\n${positiveTranscript}`;

  const matchedJdSkills: string[] = [];
  const missingJdSkills: string[] = [];

  for (const req of jdSkills) {
    try {
      const re = new RegExp(`\\b${escapeRegex(req)}\\b`, 'i');
      if (re.test(combinedCandidateText)) {
        matchedJdSkills.push(req);
      } else {
        missingJdSkills.push(req);
      }
    } catch {
      // ignore
    }
  }

  const jdCoverageRatio = jdSkills.length > 0 ? matchedJdSkills.length / jdSkills.length : 0.65;
  const verifiedSkills = profile.skills.filter((s) => s.source === 'both').map((s) => s.name);
  const resumeOnlySkills = profile.skills.filter((s) => s.source === 'resume').map((s) => s.name);

  const metricRegex = /\b\d+(?:\.\d+)?%|\b\d+\s*(?:ms|s|x|k|m|b|users|requests|engineers|months|years)\b|\$\d+/gi;
  const metricMatches = (combinedCandidateText.match(metricRegex) || []).length;

  const collabRegex = /\b(team|collaborat|mentor|feedback|disagree|conflict|benchmark|stakeholder|cross-functional|learned|mistake|accountab|ownership)\b/gi;
  const collaborationSignals = (transcriptText.match(collabRegex) || []).length;

  const redFlagSignals: string[] = [];
  if (transcriptWords < 40) {
    redFlagSignals.push(`Very brief interview transcript (${transcriptWords} words) limits behavioral and technical verification.`);
  }
  if (resumeWords < 40) {
    redFlagSignals.push(`Sparse resume content (${resumeWords} words) lacks sufficient project history.`);
  }
  if (jdSkills.length >= 3 && jdCoverageRatio < 0.35) {
    redFlagSignals.push(
      `Low Job Description match (${matchedJdSkills.length}/${jdSkills.length} key JD terms detected; missing ${missingJdSkills.slice(0, 4).join(', ')}).`
    );
  }
  if (resumeOnlySkills.length >= 4 && verifiedSkills.length <= 1) {
    redFlagSignals.push(
      `Multiple resume skills (${resumeOnlySkills.slice(0, 4).join(', ')}) were never discussed or verified in the interview transcript.`
    );
  }
  if (metricMatches === 0) {
    redFlagSignals.push('No quantified impact metrics (%, latency, revenue, scale, or team scope) detected in resume or transcript.');
  }

  const evasiveRegex = /\b(do not remember|don't remember|not sure|someone else|they handled|no experience|didn't really|forgot|not my job|never used)\b/gi;
  const evasiveHits = transcriptText.match(evasiveRegex) || [];
  if (evasiveHits.length > 0) {
    redFlagSignals.push(`Detected ${evasiveHits.length} evasive or low-ownership phrase(s) in transcript (${Array.from(new Set(evasiveHits)).slice(0, 3).join(', ')}).`);
  }

  const firstTranscriptLine = extractSentences(transcriptText)[0];
  const fallbackTranscriptRef = firstTranscriptLine
    ? `"${firstTranscriptLine}"`
    : 'No substantive transcript quote extracted from uploaded text.';

  const techQuote =
    findBestSentence(transcriptText, ['architecture', 'system', 'latency', 'scale', 'database', 'api', 'build', 'design', 'model', 'code', ...matchedJdSkills]) ||
    fallbackTranscriptRef;
  const hrQuote =
    findBestSentence(transcriptText, ['team', 'disagree', 'conflict', 'mentor', 'feedback', 'mistake', 'learned', 'culture', 'stakeholder']) ||
    fallbackTranscriptRef;
  const businessQuote =
    findBestSentence(transcriptText, ['impact', 'deliver', 'revenue', 'cost', 'users', 'growth', 'shipped', 'improved', 'reduced', '%']) ||
    findBestSentence(resumeText, ['%', 'reduced', 'improved', 'increased', 'launched', 'led']) ||
    fallbackTranscriptRef;
  const skepticQuote =
    findBestSentence(transcriptText, ['mistake', 'fail', 'issue', 'bottleneck', 'challenge', 'forgot', 'not sure', 'someone else', 'limitation']) ||
    fallbackTranscriptRef;

  return {
    resumeWords,
    transcriptWords,
    jdSkills,
    matchedJdSkills,
    missingJdSkills,
    jdCoverageRatio,
    verifiedSkills,
    resumeOnlySkills,
    metricMatches,
    collaborationSignals,
    evasiveCount: evasiveHits.length,
    redFlagSignals,
    techQuote,
    hrQuote,
    businessQuote,
    skepticQuote,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. INDEPENDENT 4-AGENT EVALUATIONS
// ─────────────────────────────────────────────────────────────────────────────

function generateIndependentAgentEvaluations(
  profile: CandidateProfile,
  analysis: DocumentAnalysis
): AgentEvaluation[] {
  const depthBonus = Math.min(20, analysis.verifiedSkills.length * 4 + Math.min(6, analysis.metricMatches) * 2.5);
  const transcriptDepthFactor = Math.min(1, analysis.transcriptWords / 140);

  // 1. Technical / Domain Evaluator
  const techRaw =
    36 +
    analysis.jdCoverageRatio * 32 +
    depthBonus +
    transcriptDepthFactor * 12 -
    analysis.evasiveCount * 9 -
    (analysis.jdSkills.length > 0 && analysis.matchedJdSkills.length === 0 ? 15 : 0);
  const techScore = clamp(techRaw, 18, 96);
  const techConf = Number(Math.min(0.95, 0.55 + transcriptDepthFactor * 0.35).toFixed(2));

  const techStrengths: string[] = [];
  if (analysis.verifiedSkills.length > 0) {
    techStrengths.push(`Verified across both resume and transcript: ${analysis.verifiedSkills.slice(0, 5).join(', ')}.`);
  }
  if (analysis.matchedJdSkills.length > 0) {
    techStrengths.push(`Covers ${analysis.matchedJdSkills.length} requirement(s) from the target Job Description (${analysis.matchedJdSkills.slice(0, 4).join(', ')}).`);
  }
  if (analysis.metricMatches > 0) {
    techStrengths.push(`Supports technical claims with ${analysis.metricMatches} quantified metric(s) or concrete scale indicators.`);
  }
  if (techStrengths.length === 0) {
    techStrengths.push('Submitted resume/transcript contains minimal verifiable domain competencies.');
  }

  const techFlags: string[] = [];
  if (analysis.missingJdSkills.length > 0) {
    techFlags.push(`Missing explicit evidence for JD requirements: ${analysis.missingJdSkills.slice(0, 4).join(', ')}.`);
  }
  if (analysis.resumeOnlySkills.length > 0) {
    techFlags.push(`Skills listed on resume without interview verification: ${analysis.resumeOnlySkills.slice(0, 4).join(', ')}.`);
  }
  if (techFlags.length === 0) {
    techFlags.push('Recommend a targeted live deep-dive on edge-case failure modes during final loop.');
  }

  // 2. HR & Culture Analyst
  const hrRaw =
    42 +
    Math.min(28, analysis.collaborationSignals * 6) +
    transcriptDepthFactor * 18 -
    (analysis.redFlagSignals.some((f) => f.includes('evasive')) ? 20 : 0) -
    (analysis.transcriptWords < 40 ? 14 : 0);
  const hrScore = clamp(hrRaw, 22, 95);
  const hrConf = Number(Math.min(0.94, 0.52 + transcriptDepthFactor * 0.35).toFixed(2));

  const hrStrengths: string[] = [];
  if (analysis.collaborationSignals >= 2) {
    hrStrengths.push(`Demonstrates ${analysis.collaborationSignals} behavioral/collaboration indicators (teamwork, conflict resolution, learning, or ownership).`);
  }
  if (analysis.transcriptWords >= 120) {
    hrStrengths.push(`Substantive interview communication (${analysis.transcriptWords} words) allowing clear evaluation of thought process.`);
  }
  if (hrStrengths.length === 0) {
    hrStrengths.push('Insufficient behavioral detail in transcript to strongly validate collaboration style.');
  }

  const hrFlags: string[] = [];
  if (analysis.collaborationSignals < 2) {
    hrFlags.push('Limited behavioral examples covering conflict resolution, feedback, or cross-team alignment.');
  }
  if (analysis.redFlagSignals.some((f) => f.includes('evasive'))) {
    hrFlags.push('Evasive or low-ownership phrasing detected when discussing responsibilities.');
  }
  if (hrFlags.length === 0) {
    hrFlags.push('Verify long-term role motivation and onboarding support preferences.');
  }

  // 3. Hiring Manager
  const hmRaw =
    34 +
    analysis.jdCoverageRatio * 36 +
    Math.min(20, analysis.metricMatches * 4) +
    transcriptDepthFactor * 10 -
    analysis.evasiveCount * 8;
  const hmScore = clamp(hmRaw, 20, 95);
  const hmConf = Number(Math.min(0.94, 0.55 + (analysis.jdSkills.length > 0 ? 0.15 : 0) + transcriptDepthFactor * 0.22).toFixed(2));

  const hmStrengths: string[] = [];
  if (analysis.metricMatches > 0) {
    hmStrengths.push(`Demonstrates outcome-focused execution with ${analysis.metricMatches} concrete delivery/impact signal(s).`);
  }
  if (profile.experience.length > 0) {
    hmStrengths.push(`Parsed ${profile.experience.length} structured role(s) (${profile.experience.map((e) => e.role).slice(0, 2).join(', ')}).`);
  }
  if (analysis.jdSkills.length > 0 && analysis.jdCoverageRatio >= 0.5) {
    hmStrengths.push(`Strong JD alignment (${Math.round(analysis.jdCoverageRatio * 100)}% of detected JD requirements covered).`);
  }
  if (hmStrengths.length === 0) {
    hmStrengths.push('Minimal measurable business outcomes or JD-aligned experience detected.');
  }

  const hmFlags: string[] = [];
  if (analysis.missingJdSkills.length > 0) {
    hmFlags.push(`Ramp-up risk on unverified JD areas: ${analysis.missingJdSkills.slice(0, 4).join(', ')}.`);
  }
  if (analysis.metricMatches === 0) {
    hmFlags.push('Lack of quantified business ROI or delivery metrics makes seniority calibration difficult.');
  }

  // 4. Skeptic Analyst (explicitly penalizes red flags & unverified claims)
  const skepticPenalty =
    analysis.redFlagSignals.length * 10 +
    (analysis.resumeOnlySkills.length > analysis.verifiedSkills.length ? 8 : 0) +
    (analysis.jdSkills.length > 0 && analysis.jdCoverageRatio < 0.4 ? 12 : 0);
  const skepticRaw = 78 + Math.min(12, analysis.verifiedSkills.length * 2) - skepticPenalty;
  const skepticScore = clamp(skepticRaw, 15, 90);
  const skepticConf = Number(Math.min(0.93, 0.58 + Math.min(0.32, analysis.redFlagSignals.length * 0.08 + transcriptDepthFactor * 0.2)).toFixed(2));

  const skepticStrengths: string[] = [];
  if (analysis.verifiedSkills.length > 0) {
    skepticStrengths.push(`${analysis.verifiedSkills.length} skill(s) appear consistently across both resume and interview dialogue.`);
  } else {
    skepticStrengths.push('No cross-verified skill claims survived transcript cross-referencing.');
  }

  const skepticFlags =
    analysis.redFlagSignals.length > 0
      ? analysis.redFlagSignals
      : ['No severe contradictions detected; recommend validating individual vs. team contribution scope.'];

  return [
    {
      agent_name: 'Technical Evaluator',
      role: 'Domain Depth, Architecture & Verification',
      score: techScore,
      confidence: techConf,
      recommendation: scoreToRecommendation(techScore),
      key_strengths: techStrengths,
      red_flags: techFlags,
      evidence: [
        {
          fact_or_quote: analysis.techQuote,
          source: 'transcript',
          relevance: `Assesses depth across ${profile.skills.slice(0, 4).map((s) => s.name).join(', ') || 'core domain competencies'}.`,
        },
      ],
      reasoning: `Evaluated ${profile.name} across ${profile.skills.length} extracted skills (${analysis.verifiedSkills.length} cross-verified in transcript) and ${analysis.jdSkills.length > 0 ? `${Math.round(analysis.jdCoverageRatio * 100)}% JD skill coverage` : 'overall technical substance'}.`,
    },
    {
      agent_name: 'HR & Culture Analyst',
      role: 'Communication, Teamwork & Accountability',
      score: hrScore,
      confidence: hrConf,
      recommendation: scoreToRecommendation(hrScore),
      key_strengths: hrStrengths,
      red_flags: hrFlags,
      evidence: [
        {
          fact_or_quote: analysis.hrQuote,
          source: 'transcript',
          relevance: `Evaluates behavioral clarity (${analysis.collaborationSignals} collaboration markers across ${analysis.transcriptWords} transcript words).`,
        },
      ],
      reasoning: `Analyzed ${analysis.transcriptWords} words of interview dialogue for ownership, constructive conflict handling, and communication clarity.`,
    },
    {
      agent_name: 'Hiring Manager',
      role: 'Role Fit, Execution Impact & Velocity',
      score: hmScore,
      confidence: hmConf,
      recommendation: scoreToRecommendation(hmScore),
      key_strengths: hmStrengths,
      red_flags: hmFlags.length > 0 ? hmFlags : ['Confirm alignment on immediate 90-day deliverables.'],
      evidence: [
        {
          fact_or_quote: analysis.businessQuote,
          source: 'transcript',
          relevance: `Measures concrete outcomes (${analysis.metricMatches} quantified metrics) against target role expectations.`,
        },
      ],
      reasoning: `Calibrated business readiness based on ${analysis.metricMatches} impact metrics, ${profile.experience.length} parsed roles, and ${analysis.jdSkills.length > 0 ? `${analysis.matchedJdSkills.length}/${analysis.jdSkills.length} JD requirements matched` : 'resume track record'}.`,
    },
    {
      agent_name: 'Skeptic Analyst',
      role: 'Contradictions, Gaps & Risk Assessment',
      score: skepticScore,
      confidence: skepticConf,
      recommendation: scoreToRecommendation(skepticScore),
      key_strengths: skepticStrengths,
      red_flags: skepticFlags,
      evidence: [
        {
          fact_or_quote: analysis.skepticQuote,
          source: 'transcript',
          relevance: `Audits ${analysis.redFlagSignals.length} detected risk signal(s) and ${analysis.resumeOnlySkills.length} unverified resume skill(s).`,
        },
      ],
      reasoning: `Cross-checked resume assertions against interview evidence; flagged ${analysis.redFlagSignals.length} risk item(s) and ${analysis.missingJdSkills.length} missing JD keyword(s).`,
    },
  ];
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. STRUCTURED 2-ROUND DEBATE
// ─────────────────────────────────────────────────────────────────────────────

function generateStructuredDebateRounds(
  profile: CandidateProfile,
  evaluations: AgentEvaluation[],
  analysis: DocumentAnalysis
): DebateRound[] {
  const [techEval, hrEval, hmEval, skepticEval] = evaluations;
  const focusTopic =
    analysis.matchedJdSkills.slice(0, 2).join(' & ') ||
    profile.skills.slice(0, 2).map((s) => s.name).join(' & ') ||
    'Role Fit & Evidence Depth';

  const skepticDelta = analysis.verifiedSkills.length >= 2 && analysis.redFlagSignals.length <= 1 ? 4 : -3;
  const revisedSkepticScore = clamp(skepticEval.score + skepticDelta, 12, 92);

  const round1: DebateRound = {
    round_number: 1,
    theme: `Cross-Examination on ${focusTopic}`,
    messages: [
      {
        agent_name: 'Skeptic Analyst',
        round_number: 1,
        message_type: 'challenge',
        target_agent: 'Technical Evaluator',
        content:
          analysis.redFlagSignals.length > 0
            ? `I am challenging ${techEval.score}/100 for ${profile.name}. Key concern: ${analysis.redFlagSignals[0]} ${analysis.resumeOnlySkills.length > 0 ? `Also, ${analysis.resumeOnlySkills.slice(0, 3).join(', ')} appear on the resume without interview depth.` : ''}`
            : `I am probing ${techEval.score}/100 for ${profile.name}. Even with solid evidence, how confident are we that individual ownership is separated from team tooling?`,
        quote_cited: skepticEval.evidence[0]?.fact_or_quote,
        revised_score: skepticEval.score,
        revised_confidence: skepticEval.confidence,
      },
      {
        agent_name: 'Technical Evaluator',
        round_number: 1,
        message_type: 'response',
        target_agent: 'Skeptic Analyst',
        content:
          analysis.verifiedSkills.length > 0
            ? `In the transcript, ${profile.name} explicitly covered ${analysis.verifiedSkills.slice(0, 4).join(', ')} with ${analysis.metricMatches} concrete metric(s). ${analysis.missingJdSkills.length > 0 ? `However, I acknowledge gaps on ${analysis.missingJdSkills.slice(0, 3).join(', ')}.` : 'That backs up the technical score.'}`
            : `I concede the Skeptic's point—the uploaded transcript has very little verified technical depth (${analysis.transcriptWords} words), keeping my technical conviction capped at ${techEval.score}/100.`,
        quote_cited: techEval.evidence[0]?.fact_or_quote,
        revised_score: techEval.score,
        revised_confidence: techEval.confidence,
      },
      {
        agent_name: 'HR & Culture Analyst',
        round_number: 1,
        message_type: 'challenge',
        target_agent: 'Hiring Manager',
        content:
          analysis.collaborationSignals >= 2
            ? `Looking at communication, ${profile.name} showed ${analysis.collaborationSignals} behavioral/collaboration signals across ${analysis.transcriptWords} transcript words. Hiring Manager, does role velocity align with how they work with teams?`
            : `Behavioral evidence is thin (${analysis.collaborationSignals} collaboration markers). Hiring Manager, are we taking on team-dynamics risk if we move forward without a behavioral follow-up?`,
        quote_cited: hrEval.evidence[0]?.fact_or_quote,
        revised_score: hrEval.score,
        revised_confidence: hrEval.confidence,
      },
      {
        agent_name: 'Hiring Manager',
        round_number: 1,
        message_type: 'response',
        target_agent: 'HR & Culture Analyst',
        content:
          hmEval.score >= 70
            ? `With ${Math.round(analysis.jdCoverageRatio * 100)}% JD coverage and ${analysis.metricMatches} outcome metric(s), execution fit looks solid—provided we probe any missing areas before an offer.`
            : `Given only ${Math.round(analysis.jdCoverageRatio * 100)}% JD coverage and ${analysis.metricMatches} quantified outcomes, I cannot justify a strong hire without targeted follow-up proof.`,
        quote_cited: hmEval.evidence[0]?.fact_or_quote,
        revised_score: hmEval.score,
        revised_confidence: hmEval.confidence,
      },
    ],
  };

  const round2: DebateRound = {
    round_number: 2,
    theme: 'Score Calibration & Final Rebuttals',
    messages: [
      {
        agent_name: 'Skeptic Analyst',
        round_number: 2,
        message_type: 'synthesis',
        target_agent: 'Technical Evaluator',
        content:
          skepticDelta > 0
            ? `Cross-referenced evidence holds up well enough to adjust my score +${skepticDelta} pts to ${revisedSkepticScore}/100, though ${analysis.missingJdSkills[0] ? `missing ${analysis.missingJdSkills[0]} coverage` : 'scope clarity'} remains an open watchpoint.`
            : `After rebuttal, unresolved gaps (${analysis.redFlagSignals.length} risk flag(s)) remain unaddressed, so I am lowering my score to ${revisedSkepticScore}/100.`,
        quote_cited: skepticEval.evidence[0]?.fact_or_quote,
        revised_score: revisedSkepticScore,
        revised_confidence: Math.min(0.95, Number((skepticEval.confidence + 0.03).toFixed(2))),
      },
      {
        agent_name: 'Technical Evaluator',
        round_number: 2,
        message_type: 'closing',
        target_agent: 'Hiring Manager',
        content: `Closing technical position at ${techEval.score}/100 (${techEval.recommendation.replace(/_/g, ' ')}). ${analysis.verifiedSkills.length > 0 ? `Verified skills: ${analysis.verifiedSkills.slice(0, 4).join(', ')}.` : 'Insufficient verified technical depth.'}`,
        quote_cited: techEval.evidence[0]?.fact_or_quote,
        revised_score: techEval.score,
        revised_confidence: techEval.confidence,
      },
      {
        agent_name: 'HR & Culture Analyst',
        round_number: 2,
        message_type: 'closing',
        target_agent: 'Technical Evaluator',
        content: `Closing culture & communication score at ${hrEval.score}/100 (${hrEval.recommendation.replace(/_/g, ' ')}).`,
        quote_cited: hrEval.evidence[0]?.fact_or_quote,
        revised_score: hrEval.score,
        revised_confidence: hrEval.confidence,
      },
      {
        agent_name: 'Hiring Manager',
        round_number: 2,
        message_type: 'closing',
        target_agent: 'Skeptic Analyst',
        content: `Closing business fit assessment at ${hmEval.score}/100 (${hmEval.recommendation.replace(/_/g, ' ')}). Ready for weighted panel adjudication.`,
        quote_cited: hmEval.evidence[0]?.fact_or_quote,
        revised_score: hmEval.score,
        revised_confidence: hmEval.confidence,
      },
    ],
  };

  return [round1, round2];
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. WEIGHTED NON-AVERAGED ADJUDICATION & FOLLOW-UP QUESTIONS
// ─────────────────────────────────────────────────────────────────────────────

function synthesizeFinalDecision(
  profile: CandidateProfile,
  evaluations: AgentEvaluation[],
  debateRounds: DebateRound[],
  weights: AgentWeights,
  analysis: DocumentAnalysis,
  jdText: string
) {
  // Use latest revised scores from Round 2 when present
  const round2Scores = new Map<string, number>();
  const lastRound = debateRounds[debateRounds.length - 1];
  if (lastRound) {
    for (const msg of lastRound.messages) {
      if (typeof msg.revised_score === 'number') {
        round2Scores.set(msg.agent_name, msg.revised_score);
      }
    }
  }

  let totalWeightedScore = 0;
  let totalConfidence = 0;
  evaluations.forEach((agent) => {
    const weight = weights[agent.agent_name as keyof AgentWeights] ?? 0.25;
    const effectiveScore = round2Scores.get(agent.agent_name) ?? agent.score;
    totalWeightedScore += effectiveScore * weight;
    totalConfidence += agent.confidence * weight;
  });

  // Unresolved severe red flags apply a small confidence-weighted penalty
  if (analysis.redFlagSignals.length >= 3) {
    totalWeightedScore -= 4;
  }

  const overallScore = clamp(totalWeightedScore, 10, 98);
  const confidence = Number(Math.min(0.96, Math.max(0.45, totalConfidence)).toFixed(2));
  const recommendation = scoreToRecommendation(overallScore);

  const strengths = Array.from(
    new Set(evaluations.flatMap((a) => a.key_strengths).filter(Boolean))
  ).slice(0, 4);

  const concerns = Array.from(
    new Set([...analysis.redFlagSignals, ...evaluations.flatMap((a) => a.red_flags)].filter(Boolean))
  ).slice(0, 4);

  const scores = evaluations.map((e) => round2Scores.get(e.agent_name) ?? e.score);
  const spread = Math.max(...scores) - Math.min(...scores);
  const unresolvedDisagreements: UnresolvedDisagreement[] = [];

  if (spread >= 12 || analysis.missingJdSkills.length > 0) {
    unresolvedDisagreements.push({
      topic:
        analysis.missingJdSkills.length > 0
          ? `Unverified Job Description Requirements (${analysis.missingJdSkills.slice(0, 3).join(', ')})`
          : 'Panel Conviction Spread Across Technical vs. Risk Lenses',
      agents_involved: ['Hiring Manager', 'Skeptic Analyst'],
      summary: `Agent scores span ${spread} points (${Math.min(...scores)}–${Math.max(...scores)}). ${
        analysis.missingJdSkills.length > 0
          ? `The panel noted missing evidence for ${analysis.missingJdSkills.slice(0, 4).join(', ')} in the provided documents.`
          : 'The Skeptic Analyst recommends probing boundary ownership before final sign-off.'
      }`,
    });
  }

  const jdPhrase = jdText
    ? `against the provided Job Description (${Math.round(analysis.jdCoverageRatio * 100)}% requirement coverage)`
    : '(no Job Description provided — evaluated on resume & transcript substance)';

  const summary = `Following 2 rounds of cross-examination for ${profile.name} ${jdPhrase}, the 4-agent panel reached a ${recommendation.replace(/_/g, ' ')} verdict with a weighted score of ${overallScore}/100.`;

  const reasoning = `Weighted adjudication applied custom panel weights (Technical ${Math.round(weights['Technical Evaluator'] * 100)}%, Hiring Manager ${Math.round(weights['Hiring Manager'] * 100)}%, HR & Culture ${Math.round(weights['HR & Culture Analyst'] * 100)}%, Skeptic ${Math.round(weights['Skeptic Analyst'] * 100)}%) over post-debate scores, factoring ${analysis.verifiedSkills.length} cross-verified skills, ${analysis.metricMatches} quantified metrics, and ${analysis.redFlagSignals.length} risk flag(s).`;

  return {
    recommendation,
    overall_score: overallScore,
    confidence,
    summary,
    reasoning,
    agent_weights: weights,
    strengths,
    concerns,
    unresolved_disagreements: unresolvedDisagreements,
  };
}

function buildFollowUpQuestions(
  profile: CandidateProfile,
  analysis: DocumentAnalysis,
  jdText: string
): string[] {
  const questions: string[] = [];

  if (analysis.missingJdSkills.length > 0) {
    questions.push(
      `The Job Description emphasizes ${analysis.missingJdSkills.slice(0, 3).join(', ')}, which wasn't clearly demonstrated. Can ${profile.name} walk through hands-on production experience in those areas?`
    );
  }

  if (analysis.resumeOnlySkills.length > 0) {
    questions.push(
      `Your resume lists ${analysis.resumeOnlySkills.slice(0, 3).join(', ')}, but they didn't come up in the interview transcript. Which concrete project used these and what trade-offs did you own personally?`
    );
  }

  if (analysis.metricMatches === 0) {
    questions.push(
      'What measurable outcomes (latency, reliability, revenue, cost savings, or delivery velocity) changed directly because of your individual work?'
    );
  }

  if (analysis.collaborationSignals < 2) {
    questions.push(
      'Tell us about a time you strongly disagreed with a teammate or stakeholder—how did you resolve it without escalating?'
    );
  }

  if (questions.length < 3) {
    questions.push(
      `In ${jdText ? 'this target role' : 'your most recent project'}, what was a technical or strategic decision you later regretted, and what would you change today?`
    );
  }

  return questions.slice(0, 4);
}
