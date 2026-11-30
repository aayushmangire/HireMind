import { lazy, Suspense } from "react";
import { EvaluationResult } from "../types/evaluation";
import { ArrowLeft, FileSearch, GitCompare, Loader2, Plus } from "lucide-react";

const EvaluationDashboard = lazy(() => import("../components/evaluation/EvaluationDashboard"));

interface ResultsPageProps {
  result: EvaluationResult | null;
  history: EvaluationResult[];
  onSelectResult: (result: EvaluationResult) => void;
  onNewEvaluation: () => void;
  onOpenCompare: () => void;
}

export default function ResultsPage({
  result,
  history,
  onSelectResult,
  onNewEvaluation,
  onOpenCompare,
}: ResultsPageProps) {
  if (!result) {
    return (
      <div className="max-w-3xl mx-auto px-5 py-20 text-center space-y-5">
        <div className="w-12 h-12 rounded-lg bg-muted border border-border flex items-center justify-center mx-auto">
          <FileSearch className="w-6 h-6 text-muted-foreground" />
        </div>
        <h1 className="text-2xl font-bold text-foreground">No Evaluation Selected</h1>
        <p className="text-sm text-muted-foreground max-w-md mx-auto">
          Submit a candidate resume and interview transcript in the Evaluation Workspace to view their 4-agent assessment and hiring guidance here.
        </p>
        <button
          type="button"
          onClick={onNewEvaluation}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:brightness-95 cursor-pointer transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>Go to Evaluation Workspace</span>
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-5 py-8 md:py-10 space-y-6">
      {/* Results Page Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <button
          type="button"
          onClick={onNewEvaluation}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-card border border-border text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Evaluation Workspace</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {history.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
              {history.slice(0, 4).map((item) => {
                const isActive = item.id === result.id;
                return (
                  <button
                    key={item.id || item.candidate_profile.name}
                    type="button"
                    onClick={() => onSelectResult(item)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? "bg-secondary text-secondary-foreground border-secondary"
                        : "bg-card text-muted-foreground border-border hover:text-foreground hover:bg-muted"
                    }`}
                  >
                    {item.candidate_profile.name} ({item.final_decision.overall_score})
                  </button>
                );
              })}
            </div>
          )}

          {history.length >= 2 && (
            <button
              type="button"
              onClick={onOpenCompare}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border bg-card hover:bg-muted text-xs font-medium text-foreground cursor-pointer"
            >
              <GitCompare className="w-3.5 h-3.5" />
              <span>Compare</span>
            </button>
          )}
        </div>
      </div>

      <Suspense
        fallback={
          <div className="p-12 rounded-lg bg-card border border-border flex items-center justify-center gap-3 text-sm font-medium text-foreground">
            <Loader2 className="w-5 h-5 animate-spin text-accent-foreground" />
            <span>Loading Evaluation Report...</span>
          </div>
        }
      >
        <EvaluationDashboard
          result={result}
          defaultTab="agents"
          onReset={onNewEvaluation}
        />
      </Suspense>
    </div>
  );
}
