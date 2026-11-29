import { useState, useRef, useEffect, useCallback, useMemo, lazy, Suspense } from "react";
import { HandwritingSvg } from "@/components/ui/handwriting-svg";
import SettingsModal from "./components/SettingsModal";
import ComparisonModal from "./components/evaluation/ComparisonModal";
import { runCandidateEvaluation } from "./services/evaluationService";
import { extractTextFromFile, extractCandidateNameFromResume } from "./utils/fileParser";
import {
  clearEvaluationHistory,
  loadEvaluationHistory,
  loadWorkspaceSettings,
  removeEvaluationFromHistory,
  saveEvaluationToHistory,
  saveWorkspaceSettings,
} from "./services/settingsStorage";
import { TEMP_SAMPLE_CANDIDATES, TempSampleCandidate } from "./data/tempSamples";
import { EvaluationResult, WorkspaceSettings } from "./types/evaluation";
import {
  Bot,
  Cpu,
  ShieldCheck,
  Scale,
  ArrowRight,
  Upload,
  FileText,
  CheckCircle2,
  Loader2,
  Briefcase,
  X,
  RotateCcw,
  Sliders,
  ClipboardPaste,
  AlertCircle,
  History,
  Trash2,
  GitCompare,
  ArrowUpRight,
} from "lucide-react";

const EvaluationDashboard = lazy(() => import("./components/evaluation/EvaluationDashboard"));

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
      className={`p-5 rounded-3xl border transition-all flex flex-col justify-between min-h-[290px] bg-white ${
        isDragging
          ? "border-black ring-2 ring-black/10"
          : hasContent
          ? "border-emerald-500/45 shadow-sm"
          : "border-black/10 hover:border-black/25"
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${
                hasContent ? "bg-emerald-600 text-white" : "bg-zinc-100 text-black/75"
              }`}
            >
              <Icon className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h4 className="font-bold text-sm text-[#111111]">{label}</h4>
                {required ? (
                  <span className="text-[10px] font-semibold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded">
                    Required
                  </span>
                ) : (
                  <span className="text-[10px] font-medium text-black/50 bg-zinc-100 px-1.5 py-0.5 rounded">
                    Optional
                  </span>
                )}
              </div>
              <p className="text-[11px] text-black/55 leading-tight mt-0.5">{description}</p>
            </div>
          </div>

          {hasContent && (
            <button
              type="button"
              onClick={onClear}
              aria-label={`Clear ${label}`}
              className="p-1.5 rounded-full hover:bg-black/5 text-black/55 hover:text-black cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Mode Switcher */}
        <div className="inline-flex items-center p-0.5 bg-zinc-100 rounded-full border border-black/5 text-[11px] font-semibold mb-3">
          <button
            type="button"
            onClick={() => setInputMode("upload")}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full transition-all cursor-pointer ${
              inputMode === "upload" ? "bg-white text-black shadow-xs" : "text-black/60 hover:text-black"
            }`}
          >
            <Upload className="w-3 h-3" />
            <span>Upload File</span>
          </button>
          <button
            type="button"
            onClick={() => setInputMode("paste")}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full transition-all cursor-pointer ${
              inputMode === "paste" ? "bg-white text-black shadow-xs" : "text-black/60 hover:text-black"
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
          className={`flex-1 flex flex-col justify-between p-4 rounded-2xl border-2 border-dashed transition-colors cursor-pointer ${
            hasContent
              ? "border-emerald-300 bg-emerald-50/30"
              : "border-black/15 bg-zinc-50/70 hover:border-black/30 hover:bg-zinc-50"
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
                <span className="text-xs font-bold text-emerald-900 truncate">
                  {fileName || "Pasted Text"}
                </span>
                <span className="text-[11px] font-semibold text-emerald-700 whitespace-nowrap">
                  {wordCount} words
                </span>
              </div>
              <p className="text-[11px] text-black/65 line-clamp-4 bg-white/80 p-2.5 rounded-xl border border-black/5">
                {textValue.slice(0, 260)}
              </p>
              <div className="text-[11px] text-black/45">Click or drop another file to replace</div>
            </div>
          ) : (
            <div className="m-auto text-center space-y-1.5 py-4">
              <Upload className="w-5 h-5 text-black/45 mx-auto" />
              <div className="text-xs font-semibold text-black/75">
                Drop `.pdf`, `.txt`, or `.md` here
              </div>
              <div className="text-[11px] text-black/45">or click to browse</div>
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
            className="w-full flex-1 p-3 rounded-2xl border border-black/15 bg-zinc-50/60 text-xs text-[#111111] placeholder:text-black/40 focus:outline-none focus:ring-2 focus:ring-black/20 resize-none"
          />
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-black/50">
            <span>{hasContent ? `${wordCount} words ready` : "Paste plain text"}</span>
            {hasContent && <span className="text-emerald-700 font-semibold">Loaded</span>}
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [resumeText, setResumeText] = useState("");
  const [transcriptText, setTranscriptText] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [candidateName, setCandidateName] = useState("");

  const [resumeFileName, setResumeFileName] = useState<string | null>(null);
  const [transcriptFileName, setTranscriptFileName] = useState<string | null>(null);
  const [jobDescFileName, setJobDescFileName] = useState<string | null>(null);
  const [activeTempSampleId, setActiveTempSampleId] = useState<string | null>(null);

  const [validationError, setValidationError] = useState<string | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [evaluationStage, setEvaluationStage] = useState("");
  const [evaluationProgress, setEvaluationProgress] = useState(0);
  const [evaluationResult, setEvaluationResult] = useState<EvaluationResult | null>(null);

  const [settings, setSettings] = useState<WorkspaceSettings>(() => loadWorkspaceSettings());
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [history, setHistory] = useState<EvaluationResult[]>(() => loadEvaluationHistory());
  const [isCompareOpen, setIsCompareOpen] = useState(false);

  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 12);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollToSection = useCallback((sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  const handleClearAll = useCallback(() => {
    setResumeText("");
    setTranscriptText("");
    setJobDescription("");
    setCandidateName("");
    setResumeFileName(null);
    setTranscriptFileName(null);
    setJobDescFileName(null);
    setActiveTempSampleId(null);
    setValidationError(null);
    setEvaluationResult(null);
  }, []);

  const handleLoadTempSample = useCallback((sample: TempSampleCandidate) => {
    setCandidateName(sample.name);
    setJobDescription(sample.jobDescription);
    setResumeText(sample.resume);
    setTranscriptText(sample.transcript);
    setJobDescFileName(`${sample.name.replace(/\s+/g, "_")}_JD.txt`);
    setResumeFileName(`${sample.name.replace(/\s+/g, "_")}_Resume.txt`);
    setTranscriptFileName(`${sample.name.replace(/\s+/g, "_")}_Transcript.txt`);
    setActiveTempSampleId(sample.id);
    setValidationError(null);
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
        setValidationError("Unsupported file type. Please upload a .pdf, .txt, or .md file (or switch to Paste Text).");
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

  const handleLaunchEvaluation = async () => {
    if (!resumeText.trim() || !transcriptText.trim()) {
      setValidationError("Please provide both a Resume / CV and an Interview Transcript (upload a file or paste text).");
      return;
    }

    setValidationError(null);
    const resolvedName =
      candidateName.trim() ||
      extractCandidateNameFromResume(resumeText) ||
      "Candidate";
    if (!candidateName.trim()) {
      setCandidateName(resolvedName);
    }

    setIsEvaluating(true);
    setEvaluationResult(null);

    try {
      setEvaluationProgress(25);
      setEvaluationStage("Parsing dossier, extracting skills, claims & JD requirements...");
      await new Promise((r) => setTimeout(r, 120));

      setEvaluationProgress(55);
      setEvaluationStage("Running 4 independent persona evaluations (Technical, HR, Manager, Skeptic)...");
      await new Promise((r) => setTimeout(r, 120));

      setEvaluationProgress(80);
      setEvaluationStage("Executing 2-round cross-examination debate & weighted adjudication...");

      const result = await runCandidateEvaluation(
        resumeText,
        transcriptText,
        resolvedName,
        jobDescription,
        undefined,
        settings.weights
      );

      setEvaluationProgress(100);
      setEvaluationStage("Evaluation complete.");
      await new Promise((r) => setTimeout(r, 100));

      setEvaluationResult(result);
      setHistory(saveEvaluationToHistory(result));
      setIsEvaluating(false);

      requestAnimationFrame(() => {
        scrollToSection("evaluate");
      });
    } catch (err: any) {
      setIsEvaluating(false);
      setValidationError(err?.message || "Unexpected error during candidate evaluation.");
    }
  };

  const handleSaveSettings = (nextSettings: WorkspaceSettings) => {
    saveWorkspaceSettings(nextSettings);
    setSettings(nextSettings);
  };

  const agentCards = [
    {
      num: "01",
      name: "Technical Evaluator",
      weightKey: "Technical Evaluator" as const,
      icon: Cpu,
      accent: "text-blue-600 bg-blue-50 border-blue-100",
      desc: "Evaluates domain depth, systems & problem-solving rigor, and cross-checks resume skills against transcript answers.",
    },
    {
      num: "02",
      name: "HR & Culture Analyst",
      weightKey: "HR & Culture Analyst" as const,
      icon: Bot,
      accent: "text-emerald-600 bg-emerald-50 border-emerald-100",
      desc: "Audits communication clarity, teamwork, conflict resolution, intellectual honesty, and ownership signals.",
    },
    {
      num: "03",
      name: "Hiring Manager",
      weightKey: "Hiring Manager" as const,
      icon: Scale,
      accent: "text-amber-600 bg-amber-50 border-amber-100",
      desc: "Calibrates Job Description fit, quantified business impact, delivery velocity, and 90-day onboarding readiness.",
    },
    {
      num: "04",
      name: "Skeptic Analyst",
      weightKey: "Skeptic Analyst" as const,
      icon: ShieldCheck,
      accent: "text-rose-600 bg-rose-50 border-rose-100",
      desc: "Hunts for unverified claims, missing JD coverage, thin answers, hedging language, and scope inflation.",
    },
  ];

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#111111] selection:bg-black selection:text-white">
      {/* Sticky Top Header */}
      <header
        className={`sticky top-0 z-40 transition-all no-print ${
          isScrolled
            ? "bg-white/90 backdrop-blur-md border-b border-black/10 shadow-xs"
            : "bg-transparent border-b border-transparent"
        }`}
      >
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
          <a
            href="#top"
            className="flex items-center gap-2.5 font-extrabold text-lg tracking-tight text-[#111111]"
          >
            <span className="w-7 h-7 rounded-lg bg-black text-white flex items-center justify-center text-xs">
              HM
            </span>
            <span>HireMind</span>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-black/65">
            <button type="button" onClick={() => scrollToSection("agents")} className="hover:text-black cursor-pointer">
              4-Agent Panel
            </button>
            <button type="button" onClick={() => scrollToSection("evaluate")} className="hover:text-black cursor-pointer">
              Workspace
            </button>
            {history.length > 0 && (
              <button type="button" onClick={() => scrollToSection("history")} className="hover:text-black cursor-pointer">
                History ({history.length})
              </button>
            )}
          </nav>

          <div className="flex items-center gap-2.5">
            {history.length >= 2 && (
              <button
                type="button"
                onClick={() => setIsCompareOpen(true)}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-black/15 bg-white hover:bg-zinc-50 text-xs font-semibold cursor-pointer"
              >
                <GitCompare className="w-3.5 h-3.5" />
                <span>Compare ({history.length})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-black/15 bg-white hover:bg-zinc-50 text-xs font-semibold cursor-pointer"
              aria-label="Open panel settings"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Settings</span>
            </button>

            <button
              type="button"
              onClick={() => scrollToSection("evaluate")}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-black text-white hover:bg-neutral-800 text-xs font-semibold cursor-pointer"
            >
              <span>Evaluate</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Section (Above the Fold) */}
        <section className="max-w-6xl mx-auto px-5 pt-10 pb-14 md:pt-16 md:pb-20">
          <div className="max-w-3xl mx-auto text-center space-y-5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white border border-black/10 text-[11px] font-semibold uppercase tracking-wider text-black/65 shadow-2xs">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Multi-Agent Candidate Evaluation Platform
            </div>

            <div className="py-1">
              <HandwritingSvg duration={1.4} pauseDelay={1.6} className="text-[#111111]" />
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#111111] leading-[1.1]">
              Four AI panelists debate every candidate before you decide.
            </h1>

            <p className="text-sm sm:text-base text-black/65 max-w-2xl mx-auto leading-relaxed">
              Upload or paste a Resume, Interview Transcript, and optional Job Description. Four independent evaluators analyze the evidence, cross-examine claims in two debate rounds, and produce a weighted hiring verdict with follow-up questions.
            </p>

            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => scrollToSection("evaluate")}
                className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-black text-white text-sm font-semibold hover:bg-neutral-800 transition-all shadow-lg cursor-pointer"
              >
                <span>Start Candidate Evaluation</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsSettingsOpen(true)}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-white border border-black/15 text-sm font-semibold text-black/80 hover:border-black/30 cursor-pointer"
              >
                <Sliders className="w-4 h-4" />
                <span>Configure Weights & LLM</span>
              </button>
            </div>
          </div>

          {/* 3-Step Pipeline Strip */}
          <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                step: "Step 01",
                title: "Dossier & JD Ingestion",
                text: "Parse PDF, TXT, Markdown, or pasted text to extract verified skills, metrics, and transcript Q&As.",
              },
              {
                step: "Step 02",
                title: "2-Round Adversarial Debate",
                text: "The Skeptic challenges unverified resume claims while Technical, HR, and Hiring Manager agents defend or revise scores.",
              },
              {
                step: "Step 03",
                title: "Weighted Verdict & Export",
                text: "Non-averaged adjudication outputs a clear Hire/No-Hire decision, voice playback, follow-up probes, and Markdown/JSON export.",
              },
            ].map((item) => (
              <div key={item.step} className="p-5 rounded-2xl bg-white border border-black/10">
                <span className="text-[11px] font-bold uppercase tracking-wider text-black/45">{item.step}</span>
                <h2 className="text-sm font-bold text-[#111111] mt-1">{item.title}</h2>
                <p className="text-xs text-black/60 mt-1.5 leading-relaxed">{item.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 4-Agent Panel Section */}
        <section id="agents" className="max-w-6xl mx-auto px-5 py-12 border-t border-black/10 scroll-mt-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-black/45">The Evaluation Committee</span>
              <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[#111111] mt-1">
                4 Specialized Panel Perspectives
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="text-xs font-semibold text-black/70 hover:text-black underline underline-offset-4 cursor-pointer self-start sm:self-auto"
            >
              Adjust panel weights →
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {agentCards.map((agent) => {
              const Icon = agent.icon;
              const pct = Math.round((settings.weights[agent.weightKey] || 0.25) * 100);
              return (
                <div
                  key={agent.name}
                  className="p-6 rounded-3xl bg-white border border-black/10 hover:border-black/25 transition-all flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center ${agent.accent}`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-zinc-100 text-[11px] font-bold text-black/70">
                        {pct}% weight
                      </span>
                    </div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-black/45">
                      Panelist {agent.num}
                    </div>
                    <h3 className="text-base font-bold text-[#111111] mt-0.5 mb-2">{agent.name}</h3>
                    <p className="text-xs text-black/60 leading-relaxed">{agent.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Evaluation Workspace */}
        <section id="evaluate" className="max-w-6xl mx-auto px-5 py-12 scroll-mt-20">
          {!evaluationResult ? (
            <div className="p-6 md:p-10 rounded-3xl bg-white border border-black/10 shadow-sm space-y-7">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-black/10">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-black/45">
                    Candidate Evaluation Workspace
                  </span>
                  <h2 className="text-2xl font-extrabold tracking-tight text-[#111111] mt-0.5">
                    Submit Candidate Dossier
                  </h2>
                  <p className="text-xs text-black/60 mt-1">
                    Upload files (.PDF, .TXT, .MD) or switch any card to Paste Text.
                  </p>
                </div>

                {(resumeText || transcriptText || jobDescription || candidateName) && (
                  <button
                    type="button"
                    onClick={handleClearAll}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-black/15 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 text-xs font-semibold text-black/70 transition-colors cursor-pointer self-start md:self-auto"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Clear Inputs</span>
                  </button>
                )}
              </div>

              {/* Temporary Test Samples (Easy to remove later) */}
              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/80 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-amber-950">
                    Temporary Test Samples (for testing — remove later)
                  </span>
                  <span className="text-[11px] text-amber-800/80">
                    1-click load to compare Strong vs. Borderline vs. Red-Flag candidates
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {TEMP_SAMPLE_CANDIDATES.map((sample) => {
                    const isSelected = activeTempSampleId === sample.id;
                    return (
                      <button
                        key={sample.id}
                        type="button"
                        onClick={() => handleLoadTempSample(sample)}
                        className={`p-3 rounded-xl text-left border transition-all cursor-pointer ${
                          isSelected
                            ? "bg-white border-black ring-2 ring-black/10 shadow-xs"
                            : "bg-white/90 border-amber-200 hover:border-black/40"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#111111]">{sample.name}</span>
                          <span className="text-[10px] font-semibold text-amber-900 bg-amber-100 px-2 py-0.5 rounded-full">
                            {sample.label}
                          </span>
                        </div>
                        <div className="text-[11px] text-black/55 mt-1">{sample.badge}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Candidate Name */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
                <div>
                  <label htmlFor="candidate-name-input" className="block text-xs font-semibold text-black/75 mb-1.5">
                    Candidate Name <span className="text-black/45 font-normal">(auto-detected from resume if left blank)</span>
                  </label>
                  <input
                    id="candidate-name-input"
                    type="text"
                    value={candidateName}
                    onChange={(e) => setCandidateName(e.target.value)}
                    placeholder="e.g. Jordan Taylor"
                    className="w-full px-4 py-2.5 rounded-xl border border-black/15 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-black/20"
                  />
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-50 border border-black/5 text-xs">
                  <span className="text-black/65">
                    Active mode:{" "}
                    <strong className="text-[#111111]">
                      {settings.backendUrl || settings.nvidiaApiKey
                        ? "External LLM / Backend"
                        : "Document Signal Engine"}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsSettingsOpen(true)}
                    className="font-semibold text-black underline underline-offset-2 cursor-pointer"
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
                  className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-center gap-2.5 text-xs font-medium text-rose-800"
                >
                  <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
                  <span>{validationError}</span>
                </div>
              )}

              {/* Action Bar */}
              <div className="pt-4 border-t border-black/10 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="text-xs flex items-center gap-2">
                  {resumeText.trim() && transcriptText.trim() ? (
                    <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
                      <CheckCircle2 className="w-4 h-4" />
                      Dossier ready for {candidateName.trim() || "Candidate"}
                    </span>
                  ) : (
                    <span className="text-black/55">
                      Provide both a Resume and Interview Transcript to run the 4-agent debate.
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleLaunchEvaluation}
                  disabled={isEvaluating}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-full bg-black text-white text-sm font-semibold hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md cursor-pointer"
                >
                  {isEvaluating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Evaluating & Debating...</span>
                    </>
                  ) : (
                    <>
                      <span>Run 4-Agent Review & Debate</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>

              {isEvaluating && (
                <div className="p-5 rounded-2xl bg-zinc-950 text-white space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold flex items-center gap-2 text-emerald-300">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {evaluationStage}
                    </span>
                    <span className="font-bold">{evaluationProgress}%</span>
                  </div>
                  <div className="w-full bg-white/10 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-emerald-400 h-full rounded-full transition-all duration-300"
                      style={{ width: `${evaluationProgress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          ) : (
            <Suspense
              fallback={
                <div className="p-12 rounded-3xl bg-white border border-black/10 flex items-center justify-center gap-3 text-sm font-semibold">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Loading Evaluation Dossier...</span>
                </div>
              }
            >
              <EvaluationDashboard
                result={evaluationResult}
                defaultTab="agents"
                onReset={() => {
                  setEvaluationResult(null);
                  scrollToSection("evaluate");
                }}
              />
            </Suspense>
          )}
        </section>

        {/* Local Evaluation History */}
        {history.length > 0 && (
          <section id="history" className="max-w-6xl mx-auto px-5 pb-16 scroll-mt-20 no-print">
            <div className="p-6 rounded-3xl bg-white border border-black/10 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-black/70" />
                  <h3 className="text-sm font-bold text-[#111111]">
                    Recent Evaluations ({history.length})
                  </h3>
                </div>

                <div className="flex items-center gap-2">
                  {history.length >= 2 && (
                    <button
                      type="button"
                      onClick={() => setIsCompareOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black text-white text-xs font-semibold hover:bg-neutral-800 cursor-pointer"
                    >
                      <GitCompare className="w-3.5 h-3.5" />
                      <span>Compare All</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setHistory(clearEvaluationHistory())}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-black/10 text-xs font-semibold text-black/65 hover:text-rose-700 hover:border-rose-200 cursor-pointer"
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
                    className="p-4 rounded-2xl bg-zinc-50 border border-black/10 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#111111] truncate">
                        {item.candidate_profile.name}
                      </div>
                      <div className="text-[11px] text-black/55 mt-0.5">
                        {item.final_decision.recommendation.replace(/_/g, " ")} •{" "}
                        {item.final_decision.overall_score}/100
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEvaluationResult(item);
                          scrollToSection("evaluate");
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-black/15 text-[11px] font-semibold hover:bg-black hover:text-white cursor-pointer"
                      >
                        <span>Open</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </button>
                      {item.id && (
                        <button
                          type="button"
                          onClick={() => setHistory(removeEvaluationFromHistory(item.id!))}
                          aria-label={`Delete ${item.candidate_profile.name} from history`}
                          className="p-1.5 rounded-lg text-black/45 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-black/10 py-10 text-center text-xs text-black/45 no-print">
        <p>HireMind — Evidence-Backed Multi-Agent Candidate Evaluation Platform</p>
      </footer>

      <SettingsModal
        isOpen={isSettingsOpen}
        initialSettings={settings}
        onClose={() => setIsSettingsOpen(false)}
        onSave={handleSaveSettings}
      />

      <ComparisonModal
        isOpen={isCompareOpen}
        candidates={history}
        onClose={() => setIsCompareOpen(false)}
        onSelectCandidate={(item) => {
          setEvaluationResult(item);
          scrollToSection("evaluate");
        }}
      />
    </div>
  );
}
