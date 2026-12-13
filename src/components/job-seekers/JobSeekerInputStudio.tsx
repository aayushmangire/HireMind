import { useEffect, useMemo, useRef, useState } from 'react';
import { extractTextFromFile } from '../../utils/fileParser';
import { JOB_SEEKER_TEST_SAMPLES, JobSeekerSamplePreset } from '../../data/testSamples';
import {
  CompanyDiscoveryResponse,
  DiscoveredJob,
  JobSeekerAnalysisResult,
} from '../../types/jobSeeker';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  FileText,
  FlaskConical,
  Globe,
  History,
  Linkedin,
  Loader2,
  Radar,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

interface JobSeekerInputStudioProps {
  resumeFile: File | null;
  resumeText: string;
  linkedinFile: File | null;
  linkedinText: string;
  linkedinUrl: string;
  companyName: string;
  careersOrAtsUrl: string;
  targetRole: string;
  jobDescription: string;
  discoveryResult: CompanyDiscoveryResponse | null;
  discoveryError: string | null;
  isDiscovering: boolean;
  isAnalyzing: boolean;
  analysisStage: string;
  analysisProgress: number;
  formError: string | null;
  history: JobSeekerAnalysisResult[];
  onResumeFileChange: (file: File | null, extractedText: string) => void;
  onResumeTextChange: (text: string) => void;
  onLinkedinFileChange: (file: File | null, extractedText: string) => void;
  onLinkedinTextChange: (text: string) => void;
  onLinkedinUrlChange: (val: string) => void;
  onCompanyNameChange: (val: string) => void;
  onCareersUrlChange: (val: string) => void;
  onTargetRoleChange: (val: string) => void;
  onJobDescriptionChange: (val: string) => void;
  onScanCompany: () => void;
  onPickDiscoveredJob: (job: DiscoveredJob) => void;
  onRunAnalysis: () => void;
  onLoadSamplePreset: (preset: JobSeekerSamplePreset) => void;
  onResetAll: () => void;
  onOpenHistoryItem: (item: JobSeekerAnalysisResult) => void;
  onDeleteHistoryItem: (analysisId: string) => void;
  onClearHistory: () => void;
}

export default function JobSeekerInputStudio({
  resumeFile,
  resumeText,
  linkedinFile,
  linkedinText,
  linkedinUrl,
  companyName,
  careersOrAtsUrl,
  targetRole,
  jobDescription,
  discoveryResult,
  discoveryError,
  isDiscovering,
  isAnalyzing,
  analysisStage,
  analysisProgress,
  formError,
  history,
  onResumeFileChange,
  onResumeTextChange,
  onLinkedinFileChange,
  onLinkedinTextChange,
  onLinkedinUrlChange,
  onCompanyNameChange,
  onCareersUrlChange,
  onTargetRoleChange,
  onJobDescriptionChange,
  onScanCompany,
  onPickDiscoveredJob,
  onRunAnalysis,
  onLoadSamplePreset,
  onResetAll,
  onOpenHistoryItem,
  onDeleteHistoryItem,
  onClearHistory,
}: JobSeekerInputStudioProps) {
  const [resumeMode, setResumeMode] = useState<'upload' | 'paste'>('upload');
  const [isDraggingResume, setIsDraggingResume] = useState(false);
  const [showLinkedinBoost, setShowLinkedinBoost] = useState(
    Boolean(linkedinFile || linkedinText.trim() || linkedinUrl.trim())
  );
  const [parseError, setParseError] = useState<string | null>(null);
  const [activeSampleId, setActiveSampleId] = useState<string | null>(null);

  useEffect(() => {
    if (linkedinFile || linkedinText.trim() || linkedinUrl.trim()) {
      setShowLinkedinBoost(true);
    }
  }, [linkedinFile, linkedinText, linkedinUrl]);

  const resumeInputRef = useRef<HTMLInputElement>(null);
  const linkedinInputRef = useRef<HTMLInputElement>(null);

  const resumeWords = useMemo(() => {
    const t = resumeText.trim();
    return t ? t.split(/\s+/).length : 0;
  }, [resumeText]);

  const hasResumeReady = Boolean(resumeFile || resumeText.trim().length >= 25);
  const hasTargetReady = Boolean(companyName.trim() || jobDescription.trim());

  const handleResumeUpload = async (file: File) => {
    setParseError(null);
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!['pdf', 'docx', 'txt', 'md', 'markdown'].includes(ext)) {
      setParseError('Unsupported resume format. Please upload PDF, DOCX, TXT, or MD.');
      return;
    }

    if (ext === 'docx') {
      // Parsed cleanly server-side by python-docx
      onResumeFileChange(file, '');
      return;
    }

    try {
      const text = await extractTextFromFile(file);
      onResumeFileChange(file, text);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Failed to parse uploaded resume.');
    }
  };

  const handleLinkedinUpload = async (file: File) => {
    setParseError(null);
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!['pdf', 'txt', 'md'].includes(ext)) {
      setParseError('Please upload LinkedIn "Save to PDF" export (.pdf) or a .txt/.md summary.');
      return;
    }
    try {
      const text = await extractTextFromFile(file);
      onLinkedinFileChange(file, text);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Failed to parse LinkedIn PDF.');
    }
  };

  const handleDropResume = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingResume(false);
    const file = e.dataTransfer.files?.[0];
    if (file) await handleResumeUpload(file);
  };

  return (
    <div className="space-y-6">
      {/* Temporary QA Samples Bar */}
      <div className="p-3.5 rounded-lg bg-card border border-border flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-2 text-xs">
          <FlaskConical className="w-4 h-4 text-accent-foreground flex-shrink-0 mt-0.5 sm:mt-0" />
          <div>
            <span className="font-semibold text-foreground">Quick Test Samples</span>
            <span className="text-muted-foreground ml-1.5">
              — pre-fills inputs only; always runs live ATS boards + Google Search + Gemini AI.
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {JOB_SEEKER_TEST_SAMPLES.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                onLoadSamplePreset(preset);
                setActiveSampleId(preset.id);
              }}
              title={preset.summary}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                activeSampleId === preset.id
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-muted/60 text-foreground border-border hover:bg-accent hover:text-accent-foreground'
              }`}
            >
              <span>{preset.label}</span>
              <span className="text-[10px] opacity-75">({preset.badge})</span>
            </button>
          ))}
        </div>
      </div>

      {/* Top 2-Column Main Studio */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Column 1: Resume Card */}
        <div
          className={`lg:col-span-5 p-5 rounded-lg border bg-card transition-all ${
            isDraggingResume
              ? 'border-primary ring-2 ring-ring/25'
              : hasResumeReady
              ? 'border-primary/50 shadow-2xs'
              : 'border-border'
          }`}
        >
          <div className="flex items-start justify-between gap-2 mb-3">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-9 h-9 rounded-md flex items-center justify-center ${
                  hasResumeReady ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground'
                }`}
              >
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h2 className="font-semibold text-sm text-foreground">Your Resume</h2>
                  <span className="text-[10px] font-semibold text-destructive bg-red-50 px-1.5 py-0.5 rounded">
                    Required
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  PDF, DOCX, TXT, MD or pasted resume text
                </p>
              </div>
            </div>

            {hasResumeReady && (
              <button
                type="button"
                onClick={() => onResumeFileChange(null, '')}
                aria-label="Clear resume"
                className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="inline-flex items-center p-0.5 bg-muted rounded-md border border-border text-[11px] font-medium mb-3">
            <button
              type="button"
              onClick={() => setResumeMode('upload')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded cursor-pointer transition-all ${
                resumeMode === 'upload'
                  ? 'bg-card text-foreground shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Upload className="w-3 h-3" />
              <span>Upload File</span>
            </button>
            <button
              type="button"
              onClick={() => setResumeMode('paste')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded cursor-pointer transition-all ${
                resumeMode === 'paste'
                  ? 'bg-card text-foreground shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <ClipboardPaste className="w-3 h-3" />
              <span>Paste Text</span>
            </button>
          </div>

          {resumeMode === 'upload' ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingResume(true);
              }}
              onDragLeave={() => setIsDraggingResume(false)}
              onDrop={handleDropResume}
              onClick={() => resumeInputRef.current?.click()}
              className="border border-dashed border-input hover:border-primary/60 rounded-lg p-6 text-center cursor-pointer bg-muted/40 transition-colors min-h-[210px] flex flex-col items-center justify-center gap-2"
            >
              <input
                ref={resumeInputRef}
                type="file"
                accept=".pdf,.docx,.txt,.md,.markdown"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleResumeUpload(file);
                  e.target.value = '';
                }}
              />
              {resumeFile ? (
                <>
                  <CheckCircle2 className="w-7 h-7 text-accent-foreground" />
                  <p className="text-sm font-semibold text-foreground break-all">{resumeFile.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {resumeWords > 0
                      ? `${resumeWords} words extracted · Click to replace`
                      : 'Ready for backend document parsing · Click to replace'}
                  </p>
                </>
              ) : resumeText.trim() ? (
                <>
                  <CheckCircle2 className="w-7 h-7 text-accent-foreground" />
                  <p className="text-sm font-semibold text-foreground">Pasted resume active</p>
                  <p className="text-xs text-muted-foreground">
                    {resumeWords} words · Drop a file to replace or edit in Paste Text
                  </p>
                </>
              ) : (
                <>
                  <Upload className="w-7 h-7 text-muted-foreground" />
                  <p className="text-xs font-semibold text-foreground">
                    Drop resume here or click to browse
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Supports .pdf, .docx, .txt, .md (up to 10MB)
                  </p>
                </>
              )}
            </div>
          ) : (
            <textarea
              value={resumeText}
              onChange={(e) => onResumeTextChange(e.target.value)}
              rows={9}
              placeholder="Paste your resume text here (experience bullets, skills, education)..."
              className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/40 resize-y"
            />
          )}

          {resumeWords > 0 && (
            <div className="mt-2.5 flex items-center justify-between text-[11px] text-muted-foreground">
              <span>{resumeWords} words ready for ATS &amp; bullet audit</span>
              {resumeFile?.name.toLowerCase().endsWith('.pdf') && resumeWords < 80 && (
                <span className="text-amber-700 font-medium">Low word count — check PDF text layer</span>
              )}
            </div>
          )}
        </div>

        {/* Column 2: Target Company + Live ATS Discovery + Target JD */}
        <div className="lg:col-span-7 p-5 rounded-lg border border-border bg-card space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-md bg-secondary text-secondary-foreground flex items-center justify-center">
                <Building2 className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-semibold text-sm text-foreground">Target Company &amp; Role</h2>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Scan live open jobs (Greenhouse, Lever, Ashby) + recent hiring signals via Google Search
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-foreground mb-1">
                Target Company
              </label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => onCompanyNameChange(e.target.value)}
                placeholder="e.g., Stripe, Vercel, Anthropic, Figma"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-foreground mb-1">
                Careers or ATS URL <span className="text-muted-foreground font-normal">(Optional)</span>
              </label>
              <input
                type="text"
                value={careersOrAtsUrl}
                onChange={(e) => onCareersUrlChange(e.target.value)}
                placeholder="e.g., boards.greenhouse.io/acme or company.com"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[200px]">
              <label className="block text-[11px] font-semibold text-foreground mb-1">
                Target Role <span className="text-muted-foreground font-normal">(Optional)</span>
              </label>
              <input
                type="text"
                value={targetRole}
                onChange={(e) => onTargetRoleChange(e.target.value)}
                placeholder="e.g., Senior Backend Engineer, Staff Product Designer"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
              />
            </div>

            <button
              type="button"
              onClick={onScanCompany}
              disabled={!companyName.trim() || isDiscovering || isAnalyzing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-border bg-muted hover:bg-accent hover:text-accent-foreground text-xs font-semibold text-foreground transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isDiscovering ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Scanning Openings...</span>
                </>
              ) : (
                <>
                  <Radar className="w-3.5 h-3.5" />
                  <span>Scan Live Openings</span>
                </>
              )}
            </button>
          </div>

          {/* Live ATS Discovery Tray */}
          {discoveryError && (
            <div className="p-3 rounded-md bg-muted border border-border text-xs text-muted-foreground flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <span>{discoveryError}</span>
            </div>
          )}

          {discoveryResult && (
            <div className="p-3.5 rounded-lg bg-accent/65 border border-emerald-200/80 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-accent-foreground">
                  <Globe className="w-3.5 h-3.5" />
                  {discoveryResult.total_open_roles > 0 ? (
                    <span>
                      {discoveryResult.total_open_roles} live openings via{' '}
                      {(discoveryResult.ats_provider_detected || 'ATS').toUpperCase()} — click a role to autofill JD
                    </span>
                  ) : (
                    <span>{discoveryResult.note}</span>
                  )}
                </div>
                {discoveryResult.board_url && (
                  <a
                    href={discoveryResult.board_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-accent-foreground hover:underline"
                  >
                    <span>Open Board</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </a>
                )}
              </div>

              {discoveryResult.recurring_skills.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-accent-foreground/80">
                    Hot skills:
                  </span>
                  {discoveryResult.recurring_skills.slice(0, 6).map((s) => (
                    <span
                      key={s.skill}
                      className="px-2 py-0.5 rounded bg-card border border-emerald-200 text-[10px] font-medium text-foreground"
                    >
                      {s.skill} ({s.job_count})
                    </span>
                  ))}
                </div>
              )}

              {discoveryResult.jobs.length > 0 && (
                <div className="max-h-36 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 pr-1">
                  {discoveryResult.jobs.slice(0, 10).map((job) => (
                    <button
                      key={job.id || job.url}
                      type="button"
                      onClick={() => onPickDiscoveredJob(job)}
                      className="text-left p-2 rounded-md bg-card hover:bg-primary/20 border border-border transition-colors cursor-pointer"
                    >
                      <div className="text-[11px] font-semibold text-foreground line-clamp-1">
                        {job.title}
                      </div>
                      <div className="text-[10px] text-muted-foreground line-clamp-1">
                        {[job.department, job.work_mode || job.location].filter(Boolean).join(' · ') || 'Open Role'}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-semibold text-foreground">
                Target Job Description{' '}
                <span className="text-muted-foreground font-normal">
                  (Paste JD, autofill above, or leave blank to benchmark against live company roles)
                </span>
              </label>
              {jobDescription.trim() && (
                <button
                  type="button"
                  onClick={() => onJobDescriptionChange('')}
                  className="text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  Clear JD
                </button>
              )}
            </div>
            <textarea
              value={jobDescription}
              onChange={(e) => onJobDescriptionChange(e.target.value)}
              rows={5}
              placeholder="Paste the target Job Description here (or click Scan Live Openings above to pull one automatically)..."
              className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/40 resize-y"
            />
          </div>
        </div>
      </div>

      {/* Collapsible Optional LinkedIn Boost Accordion */}
      <div className="rounded-lg border border-border bg-card overflow-hidden">
        <button
          type="button"
          onClick={() => setShowLinkedinBoost((v) => !v)}
          className="w-full px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-muted/40 transition-colors cursor-pointer text-left"
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-md bg-muted text-foreground flex items-center justify-center">
              <Linkedin className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-foreground">
                  LinkedIn Profile Boost &amp; Consistency Audit
                </span>
                <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-muted text-muted-foreground">
                  Optional
                </span>
                {(linkedinFile || linkedinText.trim()) && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-accent text-accent-foreground">
                    LinkedIn attached
                  </span>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground">
                Attach your LinkedIn &ldquo;Save to PDF&rdquo; export or paste your Headline &amp; About for Careerflow-style discoverability checks
              </p>
            </div>
          </div>
          {showLinkedinBoost ? (
            <ChevronUp className="w-4 h-4 text-muted-foreground flex-shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" />
          )}
        </button>

        {showLinkedinBoost && (
          <div className="px-5 pb-5 pt-2 border-t border-border grid grid-cols-1 md:grid-cols-12 gap-4 bg-muted/20">
            <div className="md:col-span-5 space-y-2.5">
              <div className="p-3 rounded-md bg-card border border-border text-[11px] text-muted-foreground leading-relaxed">
                <strong className="text-foreground">How to export safely in 5 seconds:</strong> On your LinkedIn profile, click{' '}
                <strong className="text-foreground">Resources / More → Save to PDF</strong>, then upload that PDF here.
              </div>

              <div
                onClick={() => linkedinInputRef.current?.click()}
                className="border border-dashed border-input hover:border-primary/60 rounded-lg p-4 text-center cursor-pointer bg-card transition-colors flex flex-col items-center justify-center gap-1.5"
              >
                <input
                  ref={linkedinInputRef}
                  type="file"
                  accept=".pdf,.txt,.md"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleLinkedinUpload(file);
                    e.target.value = '';
                  }}
                />
                {linkedinFile ? (
                  <div className="flex items-center gap-2 text-xs font-semibold text-accent-foreground">
                    <CheckCircle2 className="w-4 h-4" />
                    <span className="break-all">{linkedinFile.name}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onLinkedinFileChange(null, '');
                      }}
                      className="p-0.5 rounded hover:bg-muted text-muted-foreground"
                      aria-label="Remove LinkedIn PDF"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <>
                    <Upload className="w-5 h-5 text-muted-foreground" />
                    <span className="text-xs font-medium text-foreground">
                      Upload LinkedIn Profile PDF
                    </span>
                  </>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-foreground mb-1">
                  LinkedIn Profile URL <span className="text-muted-foreground font-normal">(Context label only)</span>
                </label>
                <input
                  type="text"
                  value={linkedinUrl}
                  onChange={(e) => onLinkedinUrlChange(e.target.value)}
                  placeholder="https://www.linkedin.com/in/your-handle"
                  className="w-full rounded-md border border-input bg-card px-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
                />
              </div>
            </div>

            <div className="md:col-span-7">
              <label className="block text-[11px] font-semibold text-foreground mb-1">
                Or Paste LinkedIn Headline, About &amp; Experience Snippets
              </label>
              <textarea
                value={linkedinText}
                onChange={(e) => onLinkedinTextChange(e.target.value)}
                rows={7}
                placeholder="Paste your LinkedIn Headline, About summary, or Experience descriptions to audit recruiter search visibility and resume consistency..."
                className="w-full rounded-lg border border-input bg-card px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/40 resize-y"
              />
            </div>
          </div>
        )}
      </div>

      {/* Errors + Progress + Primary Submit */}
      {(parseError || formError) && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-destructive flex items-start gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>{parseError || formError}</span>
        </div>
      )}

      {isAnalyzing && (
        <div className="p-4 rounded-lg bg-card border border-primary/50 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-foreground">
            <span className="flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-accent-foreground" />
              {analysisStage}
            </span>
            <span>{analysisProgress}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-muted overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-500"
              style={{ width: `${analysisProgress}%` }}
            />
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <button
          type="button"
          onClick={() => {
            setActiveSampleId(null);
            onResetAll();
          }}
          disabled={isAnalyzing}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-border bg-card hover:bg-muted text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer disabled:opacity-50"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Workspace</span>
        </button>

        <button
          type="button"
          onClick={onRunAnalysis}
          disabled={!hasResumeReady || !hasTargetReady || isAnalyzing}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:brightness-95 transition-all shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isAnalyzing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Analyzing Career Fit...</span>
            </>
          ) : (
            <>
              <span>Analyze Resume &amp; Company Fit</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </div>

      {/* Isolated Saved Job Seeker History */}
      {history.length > 0 && (
        <div className="pt-4 border-t border-border space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <History className="w-3.5 h-3.5" />
              <span>Recent Job Seeker Reports ({history.length})</span>
            </div>
            <button
              type="button"
              onClick={onClearHistory}
              className="text-[11px] font-medium text-muted-foreground hover:text-destructive cursor-pointer"
            >
              Clear history
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {history.map((item) => (
              <div
                key={item.analysis_id}
                className="p-3.5 rounded-lg bg-card border border-border hover:border-primary/60 transition-all flex items-start justify-between gap-2"
              >
                <button
                  type="button"
                  onClick={() => onOpenHistoryItem(item)}
                  className="text-left flex-1 cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-secondary text-secondary-foreground text-[11px] font-bold">
                      {item.ats_match.overall_match_score}/100
                    </span>
                    <span className="text-[11px] text-muted-foreground truncate">
                      {item.target_company}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-foreground mt-1.5 line-clamp-1">
                    <Briefcase className="w-3 h-3 inline mr-1 text-muted-foreground" />
                    {item.target_role}
                  </div>
                  <div className="text-[10px] text-muted-foreground mt-1">
                    {new Date(item.evaluated_at).toLocaleDateString()} · {item.company_hiring_pulse.confidence.toUpperCase()}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onDeleteHistoryItem(item.analysis_id)}
                  aria-label="Delete saved report"
                  className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-destructive cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
