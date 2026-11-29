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
      return 'bg-green-600 text-white';
    case 'LEAN_HIRE':
      return 'bg-blue-600 text-white';
    case 'LEAN_NO_HIRE':
      return 'bg-amber-600 text-white';
    default:
      return 'bg-rose-600 text-white';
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="comparison-modal-title"
    >
      <div className="w-full max-w-5xl rounded-3xl bg-white border border-black/10 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-5 border-b border-black/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-black text-white flex items-center justify-center">
              <Scale className="w-4 h-4" />
            </div>
            <div>
              <h2 id="comparison-modal-title" className="text-base font-bold text-[#111111]">
                Side-by-Side Candidate Comparison ({sorted.length})
              </h2>
              <p className="text-xs text-black/60">Ranked by weighted panel adjudication score</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison"
            className="p-2 rounded-full hover:bg-black/5 text-black/60 hover:text-black cursor-pointer"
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
                  className="p-5 rounded-2xl border border-black/10 bg-zinc-50/70 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-black/45">
                          Rank #{idx + 1}
                        </span>
                        <h3 className="text-base font-bold text-[#111111]">
                          {item.candidate_profile.name}
                        </h3>
                      </div>
                      <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${getBadgeClasses(rec)}`}>
                        {rec.replace(/_/g, ' ')}
                      </span>
                    </div>

                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-extrabold text-[#111111]">{score}</span>
                      <span className="text-xs text-black/50">/ 100 weighted</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {(item.agent_evaluations || []).map((agent) => (
                        <div key={agent.agent_name} className="p-2 rounded-xl bg-white border border-black/5">
                          <div className="text-[10px] font-medium text-black/55 truncate">{agent.agent_name}</div>
                          <div className="text-sm font-bold text-[#111111]">{agent.score}/100</div>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Top Strength
                      </div>
                      <p className="text-xs text-black/75 line-clamp-2">
                        {item.final_decision?.strengths?.[0] || 'No strength recorded.'}
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold text-amber-700 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Primary Risk
                      </div>
                      <p className="text-xs text-black/75 line-clamp-2">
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
                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-black text-white text-xs font-semibold hover:bg-neutral-800 cursor-pointer"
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
