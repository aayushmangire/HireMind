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
        <div className="w-14 h-14 rounded-2xl bg-zinc-100 border border-black/10 flex items-center justify-center mx-auto">
          <FileSearch className="w-6 h-6 text-black/60" />
        </div>
        <h1 className="text-2xl font-extrabold text-[#111111]">No Evaluation Selected</h1>
        <p className="text-sm text-black/60 max-w-md mx-auto">
          Submit a candidate resume and interview transcript in the Evaluation Workspace to view their 4-agent debate and hiring verdict here.
        </p>
        <button
          type="button"
          onClick={onNewEvaluation}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-black text-white text-sm font-semibold hover:bg-neutral-800 cursor-pointer"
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
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-black/15 text-xs font-semibold text-black/75 hover:text-black hover:border-black/30 cursor-pointer"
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
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? "bg-black text-white border-black"
                        : "bg-white text-black/70 border-black/10 hover:border-black/30"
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
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-black/15 bg-white hover:bg-zinc-50 text-xs font-semibold cursor-pointer"
            >
              <GitCompare className="w-3.5 h-3.5" />
              <span>Compare</span>
            </button>
          )}
        </div>
      </div>

      <Suspense
        fallback={
          <div className="p-12 rounded-3xl bg-white border border-black/10 flex items-center justify-center gap-3 text-sm font-semibold">
            <Loader2 className="w-5 h-5 animate-spin" />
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
