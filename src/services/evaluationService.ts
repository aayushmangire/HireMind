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
  const hasExternalConfig = Boolean(
    overrideApiKey?.trim() ||
      settings.nvidiaApiKey ||
      settings.backendUrl ||
      import.meta.env.VITE_NVIDIA_API_KEY ||
      import.meta.env.VITE_BACKEND_URL
  );

  let result: EvaluationResult;

  if (hasExternalConfig) {
    try {
      result = await evaluateCandidateWithLLM(
        resumeText,
        transcriptText,
        candidateName,
        jobDescription,
        overrideApiKey
      );
    } catch (err) {
      console.warn('[HireMind] External LLM evaluation unavailable, using dynamic document analyzer:', err);
      result = generateDynamicEvaluation(
        resumeText,
        transcriptText,
        candidateName,
        jobDescription,
        effectiveWeights
      );
    }
  } else {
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
