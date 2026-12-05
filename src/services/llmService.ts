import { AgentWeights, EvaluationResult } from '../types/evaluation';
import { loadWorkspaceSettings } from './settingsStorage';

export const DEFAULT_BACKEND_URL =
  (import.meta.env.VITE_BACKEND_URL as string | undefined)?.trim() ||
  'https://hiremind-api-470q.onrender.com';

/**
 * Calls the HireMind FastAPI backend `/evaluate` endpoint.
 */
export async function evaluateWithBackendApi(
  backendUrl: string,
  resumeText: string,
  transcriptText: string,
  candidateName?: string,
  jobDescription?: string,
  weights?: AgentWeights,
  overrideApiKey?: string
): Promise<EvaluationResult> {
  const formData = new FormData();
  formData.append('resume_text', resumeText);
  formData.append('transcript_text', transcriptText);
  formData.append('job_description_text', jobDescription || '');
  formData.append('candidate_name', candidateName || '');
  if (weights) {
    formData.append('weights_json', JSON.stringify(weights));
  }
  if (overrideApiKey?.trim()) {
    formData.append('api_key', overrideApiKey.trim());
  }
  formData.append('demo_mode', 'false');

  const base = backendUrl.replace(/\/+$/, '');
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 110000);

  try {
    const response = await fetch(`${base}/evaluate`, {
      method: 'POST',
      body: formData,
      signal: controller.signal,
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Backend evaluation failed (${response.status}): ${errText}`);
    }

    const parsed: EvaluationResult = await response.json();
    return {
      ...parsed,
      evaluation_mode: 'llm',
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Runs LLM evaluation via the configured HireMind FastAPI + Gemini backend.
 */
export async function evaluateCandidateWithLLM(
  resumeText: string,
  transcriptText: string,
  candidateName?: string,
  jobDescription?: string,
  overrideApiKey?: string,
  weights?: AgentWeights
): Promise<EvaluationResult> {
  const settings = loadWorkspaceSettings();
  const backendUrl = settings.backendUrl?.trim() || DEFAULT_BACKEND_URL;
  const apiKey = overrideApiKey?.trim() || settings.nvidiaApiKey?.trim() || '';

  return evaluateWithBackendApi(
    backendUrl,
    resumeText,
    transcriptText,
    candidateName,
    jobDescription,
    weights,
    apiKey || undefined
  );
}
