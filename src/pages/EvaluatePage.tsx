import { useState, useRef, useMemo, useCallback, useEffect } from "react";
import { extractTextFromFile, extractCandidateNameFromResume } from "../utils/fileParser";
import { EvaluationResult, WorkspaceSettings } from "../types/evaluation";
import { warmupBackendHealth } from "../services/jobSeekerService";
import { RECRUITER_TEST_SAMPLES, RecruiterSamplePreset } from "../data/testSamples";
import {
  ArrowRight,
  Upload,
  FileText,
  CheckCircle2,
  Loader2,
  Briefcase,
  X,
  RotateCcw,
  ClipboardPaste,
  AlertCircle,
  History,
  Trash2,
  GitCompare,
  ArrowUpRight,
  ArrowLeft,
  FlaskConical,
} from "lucide-react";

interface DossierInputCardProps {
  id: string;
  label: string;
  description: string;
  icon: any;
  textValue: string;
  fileName: string | null;
  required?: boolean;
  placeholder: string;
  onTextChange: (val: string) => void;
  onFileSelect: (file: File) => void;
  onClear: () => void;
}

function DossierInputCard({
  id,
  label,
  description,
  icon: Icon,
  textValue,
  fileName,
  required = false,
  placeholder,
  onTextChange,
  onFileSelect,
  onClear,
}: DossierInputCardProps) {
  const [inputMode, setInputMode] = useState<"upload" | "paste">("upload");
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const wordCount = useMemo(() => {
    const trimmed = textValue.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [textValue]);

  const hasContent = Boolean(textValue.trim());

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFileSelect(file);
  };

  return (
    <div
      className={`p-5 rounded-lg border transition-all flex flex-col justify-between min-h-[290px] bg-card ${
        isDragging
          ? "border-primary ring-2 ring-ring/20"
          : hasContent
          ? "border-primary/50 shadow-2xs"
          : "border-border hover:border-primary/40"
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-md flex items-center justify-center flex-shrink-0 ${
                hasContent ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"
              }`}
            >
              <Icon className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h4 className="font-semibold text-sm text-foreground">{label}</h4>
                {required ? (
                  <span className="text-[10px] font-semibold text-destructive bg-red-50 px-1.5 py-0.5 rounded">
                    Required
                  </span>
                ) : (
                  <span className="text-[10px] font-medium text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                    Optional
                  </span>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">{description}</p>
            </div>
          </div>

          {hasContent && (
            <button
              type="button"
              onClick={onClear}
              aria-label={`Clear ${label}`}
              className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="inline-flex items-center p-0.5 bg-muted rounded-md border border-border text-[11px] font-medium mb-3">
          <button
            type="button"
            onClick={() => setInputMode("upload")}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded transition-all cursor-pointer ${
              inputMode === "upload" ? "bg-card text-foreground shadow-2xs" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Upload className="w-3 h-3" />
            <span>Upload File</span>
          </button>
          <button
            type="button"
            onClick={() => setInputMode("paste")}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded transition-all cursor-pointer ${
              inputMode === "paste" ? "bg-card text-foreground shadow-2xs" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <ClipboardPaste className="w-3 h-3" />
            <span>Paste Text</span>
          </button>
        </div>
      </div>

      {inputMode === "upload" ? (
        <div
          role="button"
          tabIndex={0}
          aria-label={`Upload ${label} file`}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setIsDragging(false);
          }}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`flex-1 flex flex-col justify-between p-4 rounded-md border border-dashed transition-colors cursor-pointer ${
            hasContent
              ? "border-primary/40 bg-accent/40"
              : "border-border bg-muted/40 hover:border-primary/50 hover:bg-muted/70"
          }`}
        >
          <input
            ref={fileInputRef}
            id={id}
            type="file"
            accept=".pdf,.txt,.md"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onFileSelect(file);
              e.target.value = "";
            }}
          />

          {hasContent ? (
            <div className="space-y-2 my-auto">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground truncate">
                  {fileName || "Pasted Text"}
                </span>
                <span className="text-[11px] font-semibold text-accent-foreground whitespace-nowrap">
                  {wordCount} words
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground line-clamp-4 bg-card p-2.5 rounded-md border border-border">
                {textValue.slice(0, 260)}
              </p>
              <div className="text-[11px] text-muted-foreground">Click or drop another file to replace</div>
            </div>
          ) : (
            <div className="m-auto text-center space-y-1.5 py-4">
              <Upload className="w-5 h-5 text-muted-foreground mx-auto" />
              <div className="text-xs font-medium text-foreground">
                Drop `.pdf`, `.txt`, or `.md` here
              </div>
              <div className="text-[11px] text-muted-foreground">or click to browse</div>
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 flex flex-col">
          <textarea
            id={`${id}-textarea`}
            value={textValue}
            onChange={(e) => onTextChange(e.target.value)}
            placeholder={placeholder}
            rows={7}
            className="w-full flex-1 p-3 rounded-md border border-input bg-card text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
          />
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
            <span>{hasContent ? `${wordCount} words ready` : "Paste plain text"}</span>
            {hasContent && <span className="text-accent-foreground font-semibold">Loaded</span>}
          </div>
        </div>
      )}
    </div>
  );
}

interface EvaluatePageProps {
  settings: WorkspaceSettings;
  history: EvaluationResult[];
  isEvaluating: boolean;
  evaluationStage: string;
  evaluationProgress: number;
  onRunEvaluation: (params: {
    resumeText: string;
    transcriptText: string;
    candidateName: string;
    jobDescription: string;
  }) => Promise<void>;
  onOpenSettings: () => void;
  onOpenResult: (result: EvaluationResult) => void;
  onDeleteHistoryItem: (id: string) => void;
  onClearHistory: () => void;
  onOpenCompare: () => void;
  onBackHome: () => void;
}

export default function EvaluatePage({
  settings,
  history,
  isEvaluating,
  evaluationStage,
  evaluationProgress,
  onRunEvaluation,
  onOpenSettings,
  onOpenResult,
  onDeleteHistoryItem,
  onClearHistory,
  onOpenCompare,
  onBackHome,
}: EvaluatePageProps) {
  const [resumeText, setResumeText] = useState("");
  const [transcriptText, setTranscriptText] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [candidateName, setCandidateName] = useState("");

  const [resumeFileName, setResumeFileName] = useState<string | null>(null);
  const [transcriptFileName, setTranscriptFileName] = useState<string | null>(null);
  const [jobDescFileName, setJobDescFileName] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [activeSampleId, setActiveSampleId] = useState<string | null>(null);

  useEffect(() => {
    warmupBackendHealth();
  }, []);

  const handleClearAll = useCallback(() => {
    setResumeText("");
    setTranscriptText("");
    setJobDescription("");
    setCandidateName("");
    setResumeFileName(null);
    setTranscriptFileName(null);
    setJobDescFileName(null);
    setValidationError(null);
    setActiveSampleId(null);
  }, []);

  const handleLoadSample = useCallback((sample: RecruiterSamplePreset) => {
    setCandidateName(sample.candidateName);
    setJobDescription(sample.jobDescription);
    setResumeText(sample.resumeText);
    setTranscriptText(sample.transcriptText);
    setResumeFileName(`Sample: ${sample.candidateName} Resume`);
    setTranscriptFileName(`Sample: ${sample.candidateName} Transcript`);
    setJobDescFileName("Sample: Senior Backend JD");
    setValidationError(null);
    setActiveSampleId(sample.id);
  }, []);

  const handleFileUpload = useCallback(
    async (
      file: File,
      setText: (t: string) => void,
      setFileName: (n: string | null) => void,
      isResume: boolean = false
    ) => {
      const ext = file.name.split(".").pop()?.toLowerCase();
      if (ext !== "pdf" && ext !== "txt" && ext !== "md") {
        setValidationError(
          "Unsupported file type. Please upload a .pdf, .txt, or .md file (or switch to Paste Text)."
        );
        return;
      }

      setValidationError(null);
      try {
        setFileName(`${file.name} (Extracting...)`);
        const normalizedFile =
          ext === "md" ? new File([file], file.name.replace(/\.md$/i, ".txt"), { type: "text/plain" }) : file;
        const text = await extractTextFromFile(normalizedFile);
        setText(text);
        setFileName(file.name);

        if (isResume && !candidateName.trim()) {
          const detectedName = extractCandidateNameFromResume(text);
          if (detectedName) setCandidateName(detectedName);
        }
      } catch (err: any) {
        setFileName(null);
        setValidationError(err?.message || `Failed to extract text from ${file.name}.`);
      }
    },
    [candidateName]
  );

  const handleSubmit = async () => {
    if (!resumeText.trim() || !transcriptText.trim()) {
      setValidationError(
        "Please provide both a Resume / CV and an Interview Transcript (upload a file or paste text)."
      );
      return;
    }

    setValidationError(null);
    const resolvedName =
      candidateName.trim() || extractCandidateNameFromResume(resumeText) || "Candidate";
    if (!candidateName.trim()) setCandidateName(resolvedName);

    try {
      await onRunEvaluation({
        resumeText,
        transcriptText,
        candidateName: resolvedName,
        jobDescription,
      });
    } catch (err: any) {
      setValidationError(err?.message || "Unexpected error during candidate evaluation.");
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-5 py-8 md:py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Overview</span>
        </button>

        {history.length > 0 && (
          <button
            type="button"
            onClick={() => onOpenResult(history[0])}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-accent-foreground hover:underline cursor-pointer"
          >
            <span>View Latest Evaluated Results</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Submission Card */}
      <div className="p-6 md:p-8 rounded-lg bg-card border border-border shadow-xs space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-border">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Candidate Evaluation Workspace
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-foreground mt-0.5">
              Submit Candidate Dossier
            </h1>
            <p className="text-xs text-muted-foreground mt-1">
              Upload files (.PDF, .TXT, .MD) or switch any card to Paste Text. Results open on a dedicated report page.
            </p>
          </div>

          {(resumeText || transcriptText || jobDescription || candidateName) && (
            <button
              type="button"
              onClick={handleClearAll}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-border hover:bg-red-50 hover:border-red-200 hover:text-destructive text-xs font-medium text-muted-foreground transition-colors cursor-pointer self-start md:self-auto"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear Inputs</span>
            </button>
          )}
        </div>

        {/* Temporary QA Samples Bar */}
        <div className="p-3.5 rounded-md bg-muted/60 border border-border flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2 text-xs">
            <FlaskConical className="w-4 h-4 text-accent-foreground flex-shrink-0 mt-0.5 sm:mt-0" />
            <div>
              <span className="font-semibold text-foreground">Quick Test Samples</span>
              <span className="text-muted-foreground ml-1.5">
                — fills dossier inputs only; evaluation still runs live on Gemini AI.
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {RECRUITER_TEST_SAMPLES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => handleLoadSample(sample)}
                title={sample.summary}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                  activeSampleId === sample.id
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-card text-foreground border-border hover:bg-accent hover:text-accent-foreground"
                }`}
              >
                <span>{sample.label}</span>
                <span className="text-[10px] opacity-75">({sample.badge})</span>
              </button>
            ))}
          </div>
        </div>

        {/* Candidate Name & Mode */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
          <div>
            <label htmlFor="candidate-name-input" className="block text-xs font-medium text-foreground mb-1.5">
              Candidate Name <span className="text-muted-foreground font-normal">(auto-detected from resume if left blank)</span>
            </label>
            <input
              id="candidate-name-input"
              type="text"
              value={candidateName}
              onChange={(e) => setCandidateName(e.target.value)}
              placeholder="e.g. Jordan Taylor"
              className="w-full px-3.5 py-2 rounded-md border border-input bg-card text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          <div className="flex items-center justify-between p-3 rounded-md bg-muted border border-border text-xs">
            <span className="text-muted-foreground">
              Active mode:{" "}
              <strong className="text-foreground font-semibold">
                {settings.backendUrl
                  ? `Custom API (${settings.backendUrl})`
                  : "Gemini 4 Panel (Server-Side)"}
              </strong>
            </span>
            <button
              type="button"
              onClick={onOpenSettings}
              className="font-medium text-accent-foreground hover:underline cursor-pointer"
            >
              Configure
            </button>
          </div>
        </div>

        {/* 3 Dossier Input Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <DossierInputCard
            id="jd-input"
            label="Job Description"
            description="Role requirements & target skills"
            icon={Briefcase}
            textValue={jobDescription}
            fileName={jobDescFileName}
            placeholder="Paste target job description, required skills, and seniority expectations..."
            onTextChange={(val) => {
              setJobDescription(val);
              setJobDescFileName(null);
            }}
            onFileSelect={(file) =>
              handleFileUpload(file, setJobDescription, setJobDescFileName, false)
            }
            onClear={() => {
              setJobDescription("");
              setJobDescFileName(null);
            }}
          />

          <DossierInputCard
            id="resume-input"
            label="Resume / CV"
            description="Work history, skills & education"
            icon={FileText}
            required
            textValue={resumeText}
            fileName={resumeFileName}
            placeholder="Paste candidate resume text here..."
            onTextChange={(val) => {
              setResumeText(val);
              setResumeFileName(null);
              setValidationError(null);
              if (!candidateName.trim()) {
                const detected = extractCandidateNameFromResume(val);
                if (detected) setCandidateName(detected);
              }
            }}
            onFileSelect={(file) =>
              handleFileUpload(file, setResumeText, setResumeFileName, true)
            }
            onClear={() => {
              setResumeText("");
              setResumeFileName(null);
            }}
          />

          <DossierInputCard
            id="transcript-input"
            label="Interview Transcript"
            description="Q&A dialogue or interview notes"
            icon={Upload}
            required
            textValue={transcriptText}
            fileName={transcriptFileName}
            placeholder="Paste interview transcript or Q&A notes here..."
            onTextChange={(val) => {
              setTranscriptText(val);
              setTranscriptFileName(null);
              setValidationError(null);
            }}
            onFileSelect={(file) =>
              handleFileUpload(file, setTranscriptText, setTranscriptFileName, false)
            }
            onClear={() => {
              setTranscriptText("");
              setTranscriptFileName(null);
            }}
          />
        </div>

        {validationError && (
          <div
            role="alert"
            className="p-3.5 rounded-md bg-red-50 border border-red-200 flex items-center gap-2.5 text-xs font-medium text-destructive"
          >
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{validationError}</span>
          </div>
        )}

        <div className="pt-4 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-xs flex items-center gap-2">
            {resumeText.trim() && transcriptText.trim() ? (
              <span className="inline-flex items-center gap-1.5 text-accent-foreground font-semibold">
                <CheckCircle2 className="w-4 h-4" />
                Dossier ready for {candidateName.trim() || "Candidate"}
              </span>
            ) : (
              <span className="text-muted-foreground">
                Provide both a Resume and Interview Transcript to run the 4-agent evaluation.
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={isEvaluating}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:brightness-95 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-xs cursor-pointer"
          >
            {isEvaluating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Evaluating Candidate...</span>
              </>
            ) : (
              <>
                <span>Run 4-Agent Evaluation</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>

        {isEvaluating && (
          <div className="p-4 rounded-lg bg-accent border border-emerald-200 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium flex items-center gap-2 text-accent-foreground">
                <Loader2 className="w-4 h-4 animate-spin text-accent-foreground" />
                {evaluationStage}
              </span>
              <span className="font-semibold text-accent-foreground">{evaluationProgress}%</span>
            </div>
            <div className="w-full bg-white rounded-full h-2 overflow-hidden border border-emerald-200">
              <div
                className="bg-primary h-full rounded-full transition-all duration-300"
                style={{ width: `${evaluationProgress}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Recent Evaluations History */}
      {history.length > 0 && (
        <div className="p-6 rounded-lg bg-card border border-border space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-muted-foreground" />
              <h2 className="text-sm font-semibold text-foreground">
                Recent Evaluations ({history.length})
              </h2>
            </div>

            <div className="flex items-center gap-2">
              {history.length >= 2 && (
                <button
                  type="button"
                  onClick={onOpenCompare}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:brightness-95 cursor-pointer"
                >
                  <GitCompare className="w-3.5 h-3.5" />
                  <span>Compare All</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClearHistory}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-border text-xs font-medium text-muted-foreground hover:text-destructive hover:border-red-200 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear History</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {history.map((item) => (
              <div
                key={item.id || item.candidate_profile.name}
                className="p-3.5 rounded-md bg-muted/50 border border-border flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-foreground truncate">
                    {item.candidate_profile.name}
                  </div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">
                    {item.final_decision.recommendation.replace(/_/g, " ")} •{" "}
                    {item.final_decision.overall_score}/100
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenResult(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-card border border-border text-[11px] font-medium hover:bg-primary hover:text-primary-foreground hover:border-primary transition-colors cursor-pointer"
                  >
                    <span>Open</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                  {item.id && (
                    <button
                      type="button"
                      onClick={() => onDeleteHistoryItem(item.id!)}
                      aria-label={`Delete ${item.candidate_profile.name} from history`}
                      className="p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
