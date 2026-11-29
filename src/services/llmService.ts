import { EvaluationResult } from '../types/evaluation';
import { loadWorkspaceSettings } from './settingsStorage';

const ENDPOINTS = [
  '/api/nvidia/v1/chat/completions',
  'https://integrate.api.nvidia.com/v1/chat/completions',
];

const PREFERRED_MODELS = [
  'meta/llama-3.2-11b-vision-instruct',
  'google/gemma-3-12b-it',
];

/**
 * Executes a chat completion request to the NVIDIA NIM LLM endpoint when an API key is provided.
 */
export async function callNvidiaLLM(
  systemPrompt: string,
  userPrompt: string,
  apiKey: string,
  temperature: number = 0.25,
  maxTokens: number = 2400
): Promise<string> {
  if (!apiKey.trim()) {
    throw new Error('NVIDIA API key not configured');
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  try {
    for (const endpoint of ENDPOINTS) {
      for (const model of PREFERRED_MODELS) {
        try {
          const res = await fetch(endpoint, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${apiKey.trim()}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model,
              messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userPrompt },
              ],
              temperature,
              max_tokens: maxTokens,
              response_format: { type: 'json_object' },
            }),
            signal: controller.signal,
          });

          if (res.ok) {
            const data = await res.json();
            const content = data.choices?.[0]?.message?.content;
            if (content) {
              clearTimeout(timeoutId);
              return content;
            }
          }
        } catch {
          // try next endpoint/model
        }
      }
    }
  } finally {
    clearTimeout(timeoutId);
  }

  throw new Error('NVIDIA LLM completion unavailable');
}

/**
 * Calls a configured FastAPI backend `/evaluate` endpoint if provided in workspace settings.
 */
export async function evaluateWithBackendApi(
  backendUrl: string,
  resumeText: string,
  transcriptText: string,
  candidateName?: string
): Promise<EvaluationResult> {
  const formData = new FormData();
  const safeName = (candidateName || 'candidate').replace(/[^a-zA-Z0-9_-]/g, '_');
  formData.append('resume', new Blob([resumeText], { type: 'text/plain' }), `${safeName}_resume.txt`);
  formData.append('transcript', new Blob([transcriptText], { type: 'text/plain' }), `${safeName}_transcript.txt`);
  formData.append('demo_mode', 'false');

  const base = backendUrl.replace(/\/+$/, '');
  const response = await fetch(`${base}/evaluate`, {
    method: 'POST',
    body: formData,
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
}

/**
 * Runs LLM evaluation if a backend URL or NVIDIA API key is configured.
 * Throws if neither is configured so the caller can decide how to proceed.
 */
export async function evaluateCandidateWithLLM(
  resumeText: string,
  transcriptText: string,
  candidateName?: string,
  jobDescription?: string,
  overrideApiKey?: string
): Promise<EvaluationResult> {
  const settings = loadWorkspaceSettings();
  const backendUrl = settings.backendUrl || (import.meta.env.VITE_BACKEND_URL as string | undefined) || '';
  const apiKey =
    overrideApiKey?.trim() ||
    settings.nvidiaApiKey ||
    (import.meta.env.VITE_NVIDIA_API_KEY as string | undefined) ||
    '';

  if (backendUrl) {
    return evaluateWithBackendApi(backendUrl, resumeText, transcriptText, candidateName);
  }

  if (!apiKey) {
    throw new Error('No external LLM key or backend URL configured');
  }

  const systemPrompt = `You are HireMind's autonomous multi-agent candidate evaluation platform.
Return ONLY valid JSON matching the exact schema without markdown fences or commentary.
Never invent credentials, education, or quotes not present in the provided documents.`;

  const userPrompt = `Analyze this candidate dossier across 4 independent AI personas:
Candidate Name: ${candidateName || 'Candidate'}
Job Description: ${jobDescription || 'Not specified'}

RESUME:
${resumeText}

INTERVIEW TRANSCRIPT:
${transcriptText}

Return JSON with keys: candidate_profile, agent_evaluations (4 agents: Technical Evaluator, HR & Culture Analyst, Hiring Manager, Skeptic Analyst), debate_rounds (2 rounds), final_decision (recommendation, overall_score, confidence, summary, reasoning, agent_weights, strengths, concerns, unresolved_disagreements), and follow_up_questions (array of 3-5 targeted questions).`;

  const rawResult = await callNvidiaLLM(systemPrompt, userPrompt, apiKey);
  const cleaned = rawResult.replace(/^```json\s*|```\s*$/g, '').trim();
  const parsed: EvaluationResult = JSON.parse(cleaned);

  if (parsed.candidate_profile && parsed.agent_evaluations && parsed.debate_rounds && parsed.final_decision) {
    return {
      ...parsed,
      evaluation_mode: 'llm',
    };
  }

  throw new Error('LLM returned incomplete evaluation schema');
}
