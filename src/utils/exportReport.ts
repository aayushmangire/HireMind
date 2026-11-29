import { EvaluationResult } from '../types/evaluation';

function sanitizeFileSlug(name: string): string {
  return (name || 'candidate')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'candidate';
}

export function buildMarkdownReport(result: EvaluationResult): string {
  const { candidate_profile, agent_evaluations, debate_rounds, final_decision } = result;
  const lines: string[] = [];

  lines.push(`# HireMind Evaluation Dossier — ${candidate_profile.name}`);
  lines.push('');
  lines.push(`- **Evaluated:** ${result.evaluated_at ? new Date(result.evaluated_at).toLocaleString() : new Date().toLocaleString()}`);
  lines.push(`- **Recommendation:** ${final_decision.recommendation.replace(/_/g, ' ')}`);
  lines.push(`- **Overall Weighted Score:** ${final_decision.overall_score} / 100`);
  lines.push(`- **Confidence:** ${Math.round(final_decision.confidence <= 1 ? final_decision.confidence * 100 : final_decision.confidence)}%`);
  if (result.job_description) {
    lines.push(`- **Target Role / JD:** ${result.job_description.split('\n')[0].slice(0, 140)}`);
  }
  lines.push('');
  lines.push('## Executive Summary');
  lines.push(final_decision.summary);
  lines.push('');
  lines.push('### Weighted Adjudication Reasoning');
  lines.push(final_decision.reasoning);
  lines.push('');

  lines.push('## Strengths');
  final_decision.strengths.forEach((s) => lines.push(`- ${s}`));
  lines.push('');

  lines.push('## Risks & Concerns');
  final_decision.concerns.forEach((c) => lines.push(`- ${c}`));
  lines.push('');

  lines.push('## 4-Agent Panel Breakdown');
  agent_evaluations.forEach((agent) => {
    lines.push(`### ${agent.agent_name} — ${agent.score}/100 (${agent.recommendation.replace(/_/g, ' ')})`);
    lines.push(`- **Focus:** ${agent.role}`);
    lines.push(`- **Confidence:** ${Math.round(agent.confidence <= 1 ? agent.confidence * 100 : agent.confidence)}%`);
    lines.push(`- **Reasoning:** ${agent.reasoning}`);
    if (agent.evidence.length > 0) {
      lines.push(`- **Evidence:** ${agent.evidence.map((e) => `${e.fact_or_quote} (${e.source})`).join(' | ')}`);
    }
    lines.push('');
  });

  lines.push('## Debate Transcript');
  debate_rounds.forEach((round) => {
    lines.push(`### Round ${round.round_number}: ${round.theme}`);
    round.messages.forEach((msg) => {
      const target = msg.target_agent ? ` → ${msg.target_agent}` : '';
      lines.push(`- **${msg.agent_name}${target}** (${msg.message_type}): ${msg.content}`);
    });
    lines.push('');
  });

  if (result.follow_up_questions && result.follow_up_questions.length > 0) {
    lines.push('## Recommended Follow-Up Interview Questions');
    result.follow_up_questions.forEach((q, idx) => lines.push(`${idx + 1}. ${q}`));
    lines.push('');
  }

  return lines.join('\n');
}

function triggerDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadEvaluationMarkdown(result: EvaluationResult): void {
  const md = buildMarkdownReport(result);
  const slug = sanitizeFileSlug(result.candidate_profile.name);
  triggerDownload(md, `${slug}-hiremind-report.md`, 'text/markdown;charset=utf-8');
}

export function downloadEvaluationJson(result: EvaluationResult): void {
  const slug = sanitizeFileSlug(result.candidate_profile.name);
  triggerDownload(JSON.stringify(result, null, 2), `${slug}-hiremind-report.json`, 'application/json;charset=utf-8');
}
