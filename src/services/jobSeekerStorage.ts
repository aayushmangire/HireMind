import { JobSeekerAnalysisResult } from '../types/jobSeeker';

const JOB_SEEKER_HISTORY_KEY = 'hiremind_job_seeker_history_v1';

export function loadJobSeekerHistory(): JobSeekerAnalysisResult[] {
  try {
    const raw = localStorage.getItem(JOB_SEEKER_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveJobSeekerToHistory(result: JobSeekerAnalysisResult): JobSeekerAnalysisResult[] {
  const existing = loadJobSeekerHistory();
  const next = [result, ...existing.filter((item) => item.analysis_id !== result.analysis_id)].slice(0, 12);
  try {
    localStorage.setItem(JOB_SEEKER_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Ignore localStorage quota overflow
  }
  return next;
}

export function removeJobSeekerFromHistory(analysisId: string): JobSeekerAnalysisResult[] {
  const existing = loadJobSeekerHistory();
  const next = existing.filter((item) => item.analysis_id !== analysisId);
  try {
    localStorage.setItem(JOB_SEEKER_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage write error
  }
  return next;
}

export function clearJobSeekerHistory(): JobSeekerAnalysisResult[] {
  try {
    localStorage.removeItem(JOB_SEEKER_HISTORY_KEY);
  } catch {
    // Ignore storage error
  }
  return [];
}
