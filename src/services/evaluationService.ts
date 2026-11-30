import { AgentWeights, EvaluationResult } from '../types/evaluation';
import { generateDynamicEvaluation } from './dynamicEvaluationEngine';
import { evaluateCandidateWithLLM } from './llmService';
import { loadWorkspaceSettings } from './settingsStorage';

export async function runCandidateEvaluation(
  resumeText: string,
  transcriptText: string,
  candidateName?: string,
  jobDescription?: string,
  overrideApiKey?: string,
  customWeights?: AgentWeights
): Promise<EvaluationResult> {
  const settings = loadWorkspaceSettings();
  const effectiveWeights = customWeights || settings.weights;

  let result: EvaluationResult;

  try {
    result = await evaluateCandidateWithLLM(
      resumeText,
      transcriptText,
      candidateName,
      jobDescription,
      overrideApiKey,
      effectiveWeights
    );
  } catch (err) {
    console.warn('[HireMind] Live Gemini backend unavailable, falling back to Document Signal Engine:', err);
    result = generateDynamicEvaluation(
      resumeText,
      transcriptText,
      candidateName,
      jobDescription,
      effectiveWeights
    );
  }

  return {
    ...result,
    id: result.id || `eval_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    evaluated_at: result.evaluated_at || new Date().toISOString(),
    job_description: jobDescription?.trim() || result.job_description,
  };
}
