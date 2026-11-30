import { X, Scale, CheckCircle2, AlertTriangle, ArrowUpRight } from 'lucide-react';
import { EvaluationResult } from '../../types/evaluation';

interface ComparisonModalProps {
  isOpen: boolean;
  candidates: EvaluationResult[];
  onClose: () => void;
  onSelectCandidate: (result: EvaluationResult) => void;
}

function getBadgeClasses(rec: string): string {
  switch (rec) {
    case 'STRONG_HIRE':
      return 'bg-emerald-600 text-white';
    case 'HIRE':
      return 'bg-primary text-primary-foreground';
    case 'LEAN_HIRE':
      return 'bg-accent text-accent-foreground border border-blue-200';
    case 'LEAN_NO_HIRE':
      return 'bg-amber-500 text-white';
    default:
      return 'bg-destructive text-destructive-foreground';
  }
}

export default function ComparisonModal({
  isOpen,
  candidates,
  onClose,
  onSelectCandidate,
}: ComparisonModalProps) {
  if (!isOpen) return null;

  const sorted = [...candidates].sort(
    (a, b) => (b.final_decision?.overall_score || 0) - (a.final_decision?.overall_score || 0)
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="comparison-modal-title"
    >
      <div className="w-full max-w-5xl rounded-lg bg-card border border-border shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-primary text-primary-foreground flex items-center justify-center">
              <Scale className="w-4 h-4" />
            </div>
            <div>
              <h2 id="comparison-modal-title" className="text-base font-semibold text-foreground">
                Side-by-Side Candidate Comparison ({sorted.length})
              </h2>
              <p className="text-xs text-muted-foreground">Ranked by weighted panel adjudication score</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison"
            className="p-1.5 rounded-md hover:bg-secondary text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-x-auto overflow-y-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 min-w-[280px]">
            {sorted.map((item, idx) => {
              const score = item.final_decision?.overall_score ?? 0;
              const rec = item.final_decision?.recommendation ?? 'HIRE';
              return (
                <div
                  key={item.id || idx}
                  className="p-5 rounded-lg border border-border bg-secondary/40 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Rank #{idx + 1}
                        </span>
                        <h3 className="text-base font-semibold text-foreground">
                          {item.candidate_profile.name}
                        </h3>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold ${getBadgeClasses(rec)}`}>
                        {rec.replace(/_/g, ' ')}
                      </span>
                    </div>

                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-bold text-foreground">{score}</span>
                      <span className="text-xs text-muted-foreground">/ 100 weighted</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {(item.agent_evaluations || []).map((agent) => (
                        <div key={agent.agent_name} className="p-2 rounded-md bg-card border border-border">
                          <div className="text-[10px] font-medium text-muted-foreground truncate">{agent.agent_name}</div>
                          <div className="text-sm font-semibold text-foreground">{agent.score}/100</div>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-1">
                      <div className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Top Strength
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {item.final_decision?.strengths?.[0] || 'No strength recorded.'}
                      </p>
                    </div>

                    <div className="space-y-1">
                      <div className="text-[11px] font-semibold text-destructive flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Primary Risk
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {item.final_decision?.concerns?.[0] || 'No major risk recorded.'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onSelectCandidate(item);
                      onClose();
                    }}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:bg-blue-600 cursor-pointer transition-colors"
                  >
                    <span>Open Full Dossier</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
