import { JobSeekerAnalysisResult } from '../types/jobSeeker';

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'report'
  );
}

export function downloadJobSeekerJson(result: JobSeekerAnalysisResult): void {
  const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `hiremind-job-seeker-${slugify(result.target_company)}-${slugify(result.target_role)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadJobSeekerMarkdown(result: JobSeekerAnalysisResult): void {
  const { ats_match, company_hiring_pulse, top_priorities, bullet_rewrites, linkedin_audit, interview_prep } = result;
  const lines: string[] = [
    `# HireMind Job Seeker Action Plan — ${result.target_role} @ ${result.target_company}`,
    ``,
    `- **Candidate:** ${result.candidate_name}`,
    `- **Generated:** ${new Date(result.evaluated_at).toLocaleString()}`,
    `- **Engine:** ${result.engine_label}`,
    `- **Overall Readiness Score:** ${ats_match.overall_match_score}/100`,
    `  - JD Keyword Alignment: ${ats_match.subscores.jd_keyword_alignment}/100`,
    `  - Company Hiring Fit: ${ats_match.subscores.company_hiring_fit}/100`,
    `  - Impact Quantification: ${ats_match.subscores.impact_quantification}/100`,
    `  - ATS Parseability: ${ats_match.subscores.ats_parseability}/100`,
    ``,
    `## Top Priorities Before Applying`,
    ...top_priorities.map(
      (p, i) => `${i + 1}. **[${p.impact.toUpperCase()}] ${p.title}** — ${p.action}${p.evidence_gap ? ` *(Gap: ${p.evidence_gap})*` : ''}`
    ),
    ``,
    `## ATS & Keyword Breakdown`,
    `- **Matched Must-Haves:** ${ats_match.matched_must_haves.join(', ') || 'None detected'}`,
    `- **Missing Must-Haves:** ${ats_match.missing_must_haves.join(', ') || 'None'}`,
    `- **Rising Skills Across Company Openings:** ${ats_match.missing_company_trend_skills.join(', ') || 'None'}`,
    `- **Parseability Warnings:** ${ats_match.parseability_warnings.join(' | ') || 'None detected'}`,
    ``,
    `## Company Hiring Pulse (${company_hiring_pulse.confidence.toUpperCase()})`,
    company_hiring_pulse.data_limitations_note ? `> Note: ${company_hiring_pulse.data_limitations_note}` : '',
    ...company_hiring_pulse.company_needs_summary.map((item) => `- ${item}`),
    ``,
    `### Verified Sources`,
    ...company_hiring_pulse.citations.map((c) => `- [${c.title}](${c.url}) (${c.source_type})`),
    ``,
    `## Truthful Resume Bullet Rewrites`,
    ...bullet_rewrites.flatMap((b, i) => [
      `### ${i + 1}. ${b.section}`,
      `- **Before:** ${b.original_bullet}`,
      `- **Suggested:** ${b.rewritten_bullet}`,
      `- **Why:** ${b.why_it_helps}`,
      b.needs_metric_input && b.metric_prompt ? `- **Metric Prompt:** ${b.metric_prompt}` : '',
      ``,
    ]),
  ];

  if (linkedin_audit) {
    lines.push(
      `## LinkedIn Profile Optimization`,
      `- **Headline Feedback:** ${linkedin_audit.headline_feedback}`,
      `- **Headline Options:** ${linkedin_audit.suggested_headlines.join(' / ')}`,
      `- **About Feedback:** ${linkedin_audit.about_feedback}`,
      `- **Discoverability Keywords to Add:** ${linkedin_audit.discoverability_keywords_to_add.join(', ') || 'None'}`,
      `- **Consistency Alerts:** ${linkedin_audit.consistency_alerts.join(' | ') || 'None'}`,
      ``
    );
  }

  lines.push(
    `## Tailored Interview Prep`,
    ...interview_prep.targeted_questions.flatMap((q, i) => [
      `### Q${i + 1}: ${q.question}`,
      `- **Why they ask this:** ${q.why_they_ask_this}`,
      `- **Story angle:** ${q.suggested_story_angle}`,
      ``,
    ]),
    `### Smart Questions to Ask ${result.target_company}`,
    ...interview_prep.questions_to_ask_interviewer.map((q) => `- ${q}`)
  );

  const blob = new Blob([lines.filter((l) => l !== undefined).join('\n')], {
    type: 'text/markdown;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `hiremind-action-plan-${slugify(result.target_company)}-${slugify(result.target_role)}.md`;
  a.click();
  URL.revokeObjectURL(url);
}
