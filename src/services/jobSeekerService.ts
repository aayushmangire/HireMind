import { DEFAULT_BACKEND_URL } from './llmService';
import { loadWorkspaceSettings } from './settingsStorage';
import { CompanyDiscoveryResponse, JobSeekerAnalysisResult } from '../types/jobSeeker';
import { generateOfflineJobSeekerAnalysis } from './jobSeekerOfflineEngine';

function resolveBackendBase(): string {
  const settings = loadWorkspaceSettings();
  const url = settings.backendUrl?.trim() || DEFAULT_BACKEND_URL;
  return url.replace(/\/+$/, '');
}

/**
 * Quietly wakes Render free-tier API when user visits /job-seekers.
 */
export function warmupBackendHealth(): void {
  try {
    const base = resolveBackendBase();
    fetch(`${base}/health`, { method: 'GET' }).catch(() => {
      // Silent best-effort warmup
    });
  } catch {
    // Ignore
  }
}

/**
 * Queries live Greenhouse, Lever, or Ashby boards for open roles at the target company.
 */
export async function discoverCompanyOpenings(params: {
  companyName: string;
  careersOrAtsUrl?: string;
  targetRole?: string;
  resumeText?: string;
}): Promise<CompanyDiscoveryResponse> {
  const base = resolveBackendBase();
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 25000);

  try {
    const response = await fetch(`${base}/job-seekers/discover-company`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        company_name: params.companyName.trim(),
        careers_or_ats_url: params.careersOrAtsUrl?.trim() || '',
        target_role: params.targetRole?.trim() || '',
        resume_text: params.resumeText?.trim() || '',
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`Discovery failed (${response.status}): ${detail}`);
    }

    return (await response.json()) as CompanyDiscoveryResponse;
  } finally {
    clearTimeout(timeoutId);
  }
}

export interface RunJobSeekerAnalysisParams {
  resumeFile?: File | null;
  resumeText: string;
  linkedinFile?: File | null;
  linkedinText: string;
  linkedinUrl?: string;
  companyName: string;
  careersOrAtsUrl?: string;
  targetRole: string;
  jobDescription: string;
  candidateName?: string;
}

/**
 * Calls FastAPI `/job-seekers/analyze` (supports PDF/DOCX/TXT/MD + LinkedIn Save-to-PDF).
 * Preserves input validation errors (4xx) and falls back cleanly to local lexical diagnostics on network/5xx outage.
 */
export async function runJobSeekerAnalysis(
  params: RunJobSeekerAnalysisParams
): Promise<JobSeekerAnalysisResult> {
  const base = resolveBackendBase();
  const settings = loadWorkspaceSettings();

  const formData = new FormData();
  if (params.resumeFile) {
    formData.append('resume_file', params.resumeFile);
  }
  formData.append('resume_text', params.resumeText || '');

  if (params.linkedinFile) {
    formData.append('linkedin_pdf', params.linkedinFile);
  }
  formData.append('linkedin_text', params.linkedinText || '');
  formData.append('linkedin_url', params.linkedinUrl?.trim() || '');
  formData.append('company_name', params.companyName.trim());
  formData.append('careers_or_ats_url', params.careersOrAtsUrl?.trim() || '');
  formData.append('target_role', params.targetRole.trim());
  formData.append('job_description', params.jobDescription.trim());
  formData.append('candidate_name', params.candidateName?.trim() || '');

  if (settings.nvidiaApiKey?.trim()) {
    formData.append('api_key', settings.nvidiaApiKey.trim());
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 150000);

  try {
    const response = await fetch(`${base}/job-seekers/analyze`, {
      method: 'POST',
      body: formData,
      signal: controller.signal,
    });

    if (response.status >= 400 && response.status < 500) {
      let msg = `Invalid request (${response.status})`;
      try {
        const errJson = await response.json();
        if (errJson?.detail) msg = String(errJson.detail);
      } catch {
        const txt = await response.text();
        if (txt) msg = txt;
      }
      throw new Error(msg);
    }

    if (!response.ok) {
      const txt = await response.text();
      throw new Error(`Server error (${response.status}): ${txt}`);
    }

    const result = (await response.json()) as JobSeekerAnalysisResult;
    return {
      ...result,
      isOfflineFallback: false,
    };
  } catch (err) {
    // Re-throw explicit 4xx validation issues rather than masking them behind fallback
    const rawMsg = err instanceof Error ? err.message : String(err);
    const isAbort = err instanceof Error && err.name === 'AbortError';
    const message = isAbort
      ? 'Request timed out after 150s (Render cold start or model congestion)'
      : rawMsg;
    const isClientValidationError =
      /Invalid request|Please provide|Unsupported file type|file too large|GEMINI_API_KEY is not configured/i.test(
        message
      );

    if (isClientValidationError) {
      throw err;
    }

    // If user uploaded .docx without client-extracted text, instruct clearly rather than returning empty offline report
    if (!params.resumeText.trim()) {
      throw new Error(
        `Backend analysis unavailable (${message}). If you uploaded a .docx resume, please retry or upload PDF/TXT/MD or paste text.`
      );
    }

    console.warn('[HireMind Job Seekers] Backend unavailable, switching to Offline Lexical Fallback:', err);
    return generateOfflineJobSeekerAnalysis({
      resumeText: params.resumeText,
      companyName: params.companyName,
      targetRole: params.targetRole,
      jobDescription: params.jobDescription,
      linkedinText: params.linkedinText,
      candidateName: params.candidateName,
      fallbackReason: `Backend unavailable (${message}). Showing deterministic offline resume-vs-JD diagnostics.`,
    });
  } finally {
    clearTimeout(timeoutId);
  }
}
