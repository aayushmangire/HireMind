import { AgentWeights, EvaluationResult, WorkspaceSettings } from '../types/evaluation';

export const DEFAULT_AGENT_WEIGHTS: AgentWeights = {
  'Technical Evaluator': 0.35,
  'Hiring Manager': 0.30,
  'HR & Culture Analyst': 0.20,
  'Skeptic Analyst': 0.15,
};

const WEIGHTS_STORAGE_KEY = 'hiremind_agent_weights_v1';
const HISTORY_STORAGE_KEY = 'hiremind_eval_history_v1';
const SESSION_KEYS_STORAGE_KEY = 'hiremind_session_keys_v1';

export function normalizeWeights(weights: Partial<AgentWeights>): AgentWeights {
  const raw: AgentWeights = {
    'Technical Evaluator': Math.max(0, Number(weights['Technical Evaluator'] ?? DEFAULT_AGENT_WEIGHTS['Technical Evaluator'])),
    'Hiring Manager': Math.max(0, Number(weights['Hiring Manager'] ?? DEFAULT_AGENT_WEIGHTS['Hiring Manager'])),
    'HR & Culture Analyst': Math.max(0, Number(weights['HR & Culture Analyst'] ?? DEFAULT_AGENT_WEIGHTS['HR & Culture Analyst'])),
    'Skeptic Analyst': Math.max(0, Number(weights['Skeptic Analyst'] ?? DEFAULT_AGENT_WEIGHTS['Skeptic Analyst'])),
  };

  const sum = Object.values(raw).reduce((acc, v) => acc + v, 0);
  if (sum <= 0) {
    return { ...DEFAULT_AGENT_WEIGHTS };
  }

  return {
    'Technical Evaluator': Number((raw['Technical Evaluator'] / sum).toFixed(4)),
    'Hiring Manager': Number((raw['Hiring Manager'] / sum).toFixed(4)),
    'HR & Culture Analyst': Number((raw['HR & Culture Analyst'] / sum).toFixed(4)),
    'Skeptic Analyst': Number((raw['Skeptic Analyst'] / sum).toFixed(4)),
  };
}

export function loadWorkspaceSettings(): WorkspaceSettings {
  let weights = { ...DEFAULT_AGENT_WEIGHTS };
  let nvidiaApiKey = '';
  let elevenLabsApiKey = '';
  let backendUrl = '';

  try {
    const savedWeights = localStorage.getItem(WEIGHTS_STORAGE_KEY);
    if (savedWeights) {
      weights = normalizeWeights(JSON.parse(savedWeights));
    }
  } catch {
    // ignore storage parse error
  }

  try {
    const sessionKeys = sessionStorage.getItem(SESSION_KEYS_STORAGE_KEY);
    if (sessionKeys) {
      const parsed = JSON.parse(sessionKeys);
      nvidiaApiKey = typeof parsed.nvidiaApiKey === 'string' ? parsed.nvidiaApiKey : '';
      elevenLabsApiKey = typeof parsed.elevenLabsApiKey === 'string' ? parsed.elevenLabsApiKey : '';
      backendUrl = typeof parsed.backendUrl === 'string' ? parsed.backendUrl : '';
    }
  } catch {
    // ignore storage parse error
  }

  return { weights, nvidiaApiKey, elevenLabsApiKey, backendUrl };
}

export function saveWorkspaceSettings(settings: WorkspaceSettings): void {
  try {
    localStorage.setItem(WEIGHTS_STORAGE_KEY, JSON.stringify(normalizeWeights(settings.weights)));
  } catch {
    // ignore storage write error
  }

  try {
    sessionStorage.setItem(
      SESSION_KEYS_STORAGE_KEY,
      JSON.stringify({
        nvidiaApiKey: settings.nvidiaApiKey.trim(),
        elevenLabsApiKey: settings.elevenLabsApiKey.trim(),
        backendUrl: settings.backendUrl.trim(),
      })
    );
  } catch {
    // ignore storage write error
  }
}

export function loadEvaluationHistory(): EvaluationResult[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveEvaluationToHistory(result: EvaluationResult): EvaluationResult[] {
  const existing = loadEvaluationHistory();
  const next = [result, ...existing.filter((item) => item.id !== result.id)].slice(0, 12);
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function removeEvaluationFromHistory(id: string): EvaluationResult[] {
  const existing = loadEvaluationHistory();
  const next = existing.filter((item) => item.id !== id);
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function clearEvaluationHistory(): EvaluationResult[] {
  try {
    localStorage.removeItem(HISTORY_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
  return [];
}
