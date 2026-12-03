import { useState, useEffect, useCallback } from "react";
import { TopographyBackground } from "@/components/ui/backgrounds-topography";
import LandingPage from "./pages/LandingPage";
import EvaluatePage from "./pages/EvaluatePage";
import ResultsPage from "./pages/ResultsPage";
import JobSeekersPage from "./pages/JobSeekersPage";
import SettingsModal from "./components/SettingsModal";
import ComparisonModal from "./components/evaluation/ComparisonModal";
import { runCandidateEvaluation } from "./services/evaluationService";
import {
  clearEvaluationHistory,
  loadEvaluationHistory,
  loadWorkspaceSettings,
  removeEvaluationFromHistory,
  saveEvaluationToHistory,
  saveWorkspaceSettings,
} from "./services/settingsStorage";
import { EvaluationResult, WorkspaceSettings } from "./types/evaluation";
import { ArrowRight, GitCompare, Sliders } from "lucide-react";

type AppRoute = "/" | "/evaluate" | "/results" | "/job-seekers";

function normalizeRoute(pathname: string): AppRoute {
  if (pathname.startsWith("/job-seekers")) return "/job-seekers";
  if (pathname.startsWith("/evaluate")) return "/evaluate";
  if (pathname.startsWith("/results")) return "/results";
  return "/";
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== "undefined" ? normalizeRoute(window.location.pathname) : "/"
  );

  const [settings, setSettings] = useState<WorkspaceSettings>(() => loadWorkspaceSettings());
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const [history, setHistory] = useState<EvaluationResult[]>(() => loadEvaluationHistory());
  const [activeResult, setActiveResult] = useState<EvaluationResult | null>(() => {
    const initialHistory = loadEvaluationHistory();
    return initialHistory[0] || null;
  });
  const [isCompareOpen, setIsCompareOpen] = useState(false);

  const [isEvaluating, setIsEvaluating] = useState(false);
  const [evaluationStage, setEvaluationStage] = useState("");
  const [evaluationProgress, setEvaluationProgress] = useState(0);

  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 12);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setRoute(normalizeRoute(window.location.pathname));
      window.scrollTo({ top: 0, behavior: "auto" });
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const navigate = useCallback((nextRoute: AppRoute) => {
    if (typeof window !== "undefined" && window.location.pathname !== nextRoute) {
      window.history.pushState({}, "", nextRoute);
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleRunEvaluation = async ({
    resumeText,
    transcriptText,
    candidateName,
    jobDescription,
  }: {
    resumeText: string;
    transcriptText: string;
    candidateName: string;
    jobDescription: string;
  }) => {
    setIsEvaluating(true);
    try {
      setEvaluationProgress(25);
      setEvaluationStage("Parsing dossier, extracting skills, claims & JD requirements...");
      await new Promise((r) => setTimeout(r, 120));

      setEvaluationProgress(55);
      setEvaluationStage("Running 4 independent Gemini evaluators (Technical, HR, Manager, Skeptic)...");
      await new Promise((r) => setTimeout(r, 120));

      setEvaluationProgress(80);
      setEvaluationStage("Synthesizing hiring guidance & weighted adjudication...");

      const result = await runCandidateEvaluation(
        resumeText,
        transcriptText,
        candidateName,
        jobDescription,
        undefined,
        settings.weights
      );

      setEvaluationProgress(100);
      setEvaluationStage("Evaluation complete.");
      await new Promise((r) => setTimeout(r, 100));

      setActiveResult(result);
      setHistory(saveEvaluationToHistory(result));
      setIsEvaluating(false);
      navigate("/results");
    } catch (err) {
      setIsEvaluating(false);
      throw err;
    }
  };

  const handleSaveSettings = (nextSettings: WorkspaceSettings) => {
    saveWorkspaceSettings(nextSettings);
    setSettings(nextSettings);
  };

  const handleOpenResult = (result: EvaluationResult) => {
    setActiveResult(result);
    navigate("/results");
  };

  const handleDeleteHistoryItem = (id: string) => {
    const next = removeEvaluationFromHistory(id);
    setHistory(next);
    if (activeResult?.id === id) {
      setActiveResult(next[0] || null);
    }
  };

  const handleClearHistory = () => {
    setHistory(clearEvaluationHistory());
    setActiveResult(null);
  };

  const navItems: { path: AppRoute; label: string; show?: boolean }[] = [
    { path: "/", label: "Overview", show: true },
    { path: "/evaluate", label: "Recruiters", show: true },
    { path: "/results", label: "Results", show: Boolean(activeResult || history.length > 0) },
    { path: "/job-seekers", label: "Job Seekers", show: true },
  ];

  return (
    <div className="relative min-h-screen flex flex-col bg-background text-foreground selection:bg-primary selection:text-primary-foreground">
      {/* Interactive Topography Background */}
      <TopographyBackground
        trackWindowPointer
        lineColor="rgba(100, 116, 139, 0.28)"
        levels={14}
        speed={0.85}
        scale={1.05}
        className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(ellipse_at_center,#fcfdf9_0%,#f1f5ee_100%)] no-print"
      />

      {/* Shared Sticky Header */}
      <header
        className={`sticky top-0 z-40 transition-all no-print ${
          isScrolled || route !== "/"
            ? "bg-card/95 backdrop-blur-md border-b border-border shadow-xs"
            : "bg-card/75 backdrop-blur-sm border-b border-border/60"
        }`}
      >
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="flex items-center gap-2.5 font-bold text-base tracking-tight text-foreground cursor-pointer"
          >
            <span className="w-7 h-7 rounded-md bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">
              HM
            </span>
            <span>HireMind</span>
          </button>

          {/* Page Switcher Nav */}
          <nav aria-label="Primary navigation" className="flex items-center gap-1 p-1 rounded-lg bg-muted border border-border">
            {navItems
              .filter((item) => item.show)
              .map((item) => {
                const isActive = route === item.path;
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => navigate(item.path)}
                    className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                      isActive
                        ? "bg-secondary text-secondary-foreground shadow-2xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
          </nav>

          <div className="flex items-center gap-2">
            {history.length >= 2 && route !== "/job-seekers" && (
              <button
                type="button"
                onClick={() => setIsCompareOpen(true)}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border bg-card hover:bg-muted text-xs font-medium text-foreground cursor-pointer"
              >
                <GitCompare className="w-3.5 h-3.5" />
                <span>Compare ({history.length})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border bg-card hover:bg-muted text-xs font-medium text-foreground cursor-pointer"
              aria-label="Open panel settings"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Settings</span>
            </button>

            {route === "/job-seekers" ? (
              <button
                type="button"
                onClick={() => navigate("/evaluate")}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md border border-border bg-card hover:bg-muted text-xs font-semibold text-foreground cursor-pointer transition-all"
              >
                <span>Recruiter Panel</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              route !== "/evaluate" && (
                <button
                  type="button"
                  onClick={() => navigate("/evaluate")}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-primary text-primary-foreground hover:brightness-95 text-xs font-semibold cursor-pointer transition-all"
                >
                  <span>New Evaluation</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )
            )}
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1">
        {route === "/" && (
          <LandingPage
            weights={settings.weights}
            hasResults={Boolean(activeResult || history.length > 0)}
            onNavigateEvaluate={() => navigate("/evaluate")}
            onNavigateResults={() => navigate("/results")}
            onNavigateJobSeekers={() => navigate("/job-seekers")}
            onOpenSettings={() => setIsSettingsOpen(true)}
          />
        )}

        {route === "/evaluate" && (
          <EvaluatePage
            settings={settings}
            history={history}
            isEvaluating={isEvaluating}
            evaluationStage={evaluationStage}
            evaluationProgress={evaluationProgress}
            onRunEvaluation={handleRunEvaluation}
            onOpenSettings={() => setIsSettingsOpen(true)}
            onOpenResult={handleOpenResult}
            onDeleteHistoryItem={handleDeleteHistoryItem}
            onClearHistory={handleClearHistory}
            onOpenCompare={() => setIsCompareOpen(true)}
            onBackHome={() => navigate("/")}
          />
        )}

        {route === "/results" && (
          <ResultsPage
            result={activeResult}
            history={history}
            onSelectResult={handleOpenResult}
            onNewEvaluation={() => navigate("/evaluate")}
            onOpenCompare={() => setIsCompareOpen(true)}
          />
        )}

        {route === "/job-seekers" && (
          <JobSeekersPage
            onBackHome={() => navigate("/")}
            onNavigateEvaluate={() => navigate("/evaluate")}
          />
        )}
      </main>

      <footer className="relative z-10 border-t border-border bg-card/80 backdrop-blur-xs py-8 text-center text-xs text-muted-foreground no-print">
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
        onSelectCandidate={handleOpenResult}
      />
    </div>
  );
}
