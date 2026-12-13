import { useState } from 'react';
import { LinkedInLogo } from '@/components/ui/linkedin-logo';
import { JobSeekerAnalysisResult } from '../../types/jobSeeker';
import {
  downloadJobSeekerJson,
  downloadJobSeekerMarkdown,
} from '../../utils/exportJobSeekerReport';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  HelpCircle,
  Printer,
  Radar,
  RotateCcw,
  Target,
  TrendingUp,
  Wrench,
} from 'lucide-react';

type ReportTab = 'ats' | 'company' | 'rewrites' | 'linkedin' | 'prep';

interface JobSeekerReportViewProps {
  result: JobSeekerAnalysisResult;
  onBackToStudio: () => void;
  onRetryLive?: () => void;
  onPracticeRecruiterPanel?: () => void;
}

const CONFIDENCE_META: Record<
  JobSeekerAnalysisResult['company_hiring_pulse']['confidence'],
  { label: string; style: string }
> = {
  high: {
    label: 'High Confidence: Live Company Data',
    style: 'bg-accent text-accent-foreground border-emerald-200',
  },
  partial: {
    label: 'Partial Grounding: Web Search Intel',
    style: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  jd_only: {
    label: 'JD Focused: Sparse Public Company Data',
    style: 'bg-amber-50 text-amber-800 border-amber-200',
  },
};

function ScoreBar({ label, value }: { label: string; value: number }) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="p-3 rounded-lg bg-muted/50 border border-border">
      <div className="flex items-center justify-between text-[11px] font-medium mb-1.5">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-bold text-foreground">{clamped}%</span>
      </div>
      <div className="w-full h-1.5 rounded-full bg-border overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${
            clamped >= 75 ? 'bg-accent-foreground' : clamped >= 55 ? 'bg-primary' : 'bg-amber-500'
          }`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}

export default function JobSeekerReportView({
  result,
  onBackToStudio,
  onRetryLive,
  onPracticeRecruiterPanel,
}: JobSeekerReportViewProps) {
  const [activeTab, setActiveTab] = useState<ReportTab>('ats');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const {
    ats_match,
    company_hiring_pulse,
    top_priorities,
    bullet_rewrites,
    linkedin_audit,
    interview_prep,
  } = result;

  const copyText = (id: string, value: string) => {
    void navigator.clipboard.writeText(value);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const confidenceBadge = CONFIDENCE_META[company_hiring_pulse.confidence];

  const tabs: { id: ReportTab; label: string; count?: number }[] = [
    {
      id: 'ats',
      label: 'ATS & Skill Gaps',
      count: ats_match.missing_must_haves.length + ats_match.matched_must_haves.length,
    },
    {
      id: 'company',
      label: 'Company Hiring Pulse',
      count: company_hiring_pulse.total_open_roles || company_hiring_pulse.citations.length,
    },
    { id: 'rewrites', label: 'Bullet Rewriter', count: bullet_rewrites.length },
    { id: 'linkedin', label: 'LinkedIn Optimizer' },
    {
      id: 'prep',
      label: 'Interview Prep',
      count: interview_prep.targeted_questions.length,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Offline Notice Banner */}
      {result.isOfflineFallback && (
        <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-600" />
            <div className="space-y-0.5">
              <div>
                <strong>Offline Lexical Fallback Active:</strong> This report was computed locally from your resume &amp; JD words because the live backend call did not finish in time (no live ATS or Gemini AI insights).
              </div>
              {company_hiring_pulse.data_limitations_note && (
                <div className="text-[11px] text-amber-800/90">
                  Reason: {company_hiring_pulse.data_limitations_note}
                </div>
              )}
            </div>
          </div>

          {onRetryLive && (
            <button
              type="button"
              onClick={onRetryLive}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-900 text-white hover:bg-amber-800 text-[11px] font-semibold whitespace-nowrap cursor-pointer no-print self-start sm:self-center"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Retry Live AI</span>
            </button>
          )}
        </div>
      )}

      {/* Executive Summary Header */}
      <div className="p-6 rounded-lg bg-card border border-border space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onBackToStudio}
                className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer no-print"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Edit Inputs</span>
              </button>
              <span className="text-muted-foreground/50">·</span>
              <span className={`px-2.5 py-0.5 rounded border text-[10px] font-semibold ${confidenceBadge.style}`}>
                {confidenceBadge.label}
              </span>
              <span className="px-2 py-0.5 rounded bg-muted text-[10px] font-medium text-muted-foreground">
                {result.engine_label}
              </span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              {result.target_role} <span className="text-muted-foreground font-normal">@</span>{' '}
              {result.target_company}
            </h1>
            <p className="text-xs text-muted-foreground">
              Tailored readiness report for <strong className="text-foreground">{result.candidate_name}</strong> · Generated{' '}
              {new Date(result.evaluated_at).toLocaleString()}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="px-4 py-2.5 rounded-lg bg-secondary text-secondary-foreground flex items-center gap-3">
              <div>
                <div className="text-[10px] uppercase tracking-wider opacity-75">Readiness</div>
                <div className="text-2xl font-bold leading-none mt-0.5">
                  {ats_match.overall_match_score}
                  <span className="text-xs font-normal opacity-75">/100</span>
                </div>
              </div>
              <div className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold text-xs">
                {ats_match.overall_match_score >= 78
                  ? 'Strong'
                  : ats_match.overall_match_score >= 58
                  ? 'Fair'
                  : 'Gap'}
              </div>
            </div>

            <div className="flex items-center gap-1.5 no-print">
              <button
                type="button"
                onClick={() => downloadJobSeekerMarkdown(result)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-border bg-card hover:bg-muted text-xs font-medium text-foreground cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>.MD Plan</span>
              </button>
              <button
                type="button"
                onClick={() => downloadJobSeekerJson(result)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-border bg-card hover:bg-muted text-xs font-medium text-foreground cursor-pointer"
              >
                <FileCode2 className="w-3.5 h-3.5" />
                <span>.JSON</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-border bg-card hover:bg-muted text-xs font-medium text-foreground cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* 4 Dimension Subscores */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <ScoreBar label="JD Keyword Alignment" value={ats_match.subscores.jd_keyword_alignment} />
          <ScoreBar label="Company Hiring Fit" value={ats_match.subscores.company_hiring_fit} />
          <ScoreBar label="Impact Quantification" value={ats_match.subscores.impact_quantification} />
          <ScoreBar label="ATS Parseability" value={ats_match.subscores.ats_parseability} />
        </div>

        {/* Top 3 Priorities Strip */}
        {top_priorities.length > 0 && (
          <div className="pt-2 border-t border-border space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <Target className="w-3.5 h-3.5 text-accent-foreground" />
              <span>Highest-Impact Fixes Before Applying</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {top_priorities.slice(0, 3).map((item, idx) => (
                <div
                  key={`${item.title}-${idx}`}
                  className="p-3.5 rounded-lg bg-muted/40 border border-border space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-primary/35 text-primary-foreground">
                      Priority {idx + 1} · {item.impact}
                    </span>
                  </div>
                  <h3 className="text-xs font-semibold text-foreground">{item.title}</h3>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">{item.action}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Interactive Report Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-lg bg-muted border border-border w-fit no-print">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                isActive
                  ? 'bg-secondary text-secondary-foreground shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && tab.count > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded text-[10px] ${
                    isActive ? 'bg-primary text-primary-foreground' : 'bg-card text-muted-foreground'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab 1: ATS & Skill Gaps */}
      {activeTab === 'ats' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-5 rounded-lg bg-card border border-border space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-accent-foreground" />
                <span>Matched Must-Have Skills</span>
              </h3>
              <div className="flex flex-wrap gap-1.5 mt-2.5">
                {ats_match.matched_must_haves.length > 0 ? (
                  ats_match.matched_must_haves.map((skill) => (
                    <span
                      key={skill}
                      className="px-2.5 py-1 rounded-md bg-accent border border-emerald-200 text-xs font-medium text-accent-foreground"
                    >
                      {skill}
                    </span>
                  ))
                ) : (
                  <p className="text-xs text-muted-foreground">No direct must-have matches extracted.</p>
                )}
              </div>
            </div>

            {ats_match.matched_nice_to_haves.length > 0 && (
              <div className="pt-3 border-t border-border">
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Matched Bonus / Nice-to-Have Signals
                </h4>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {ats_match.matched_nice_to_haves.map((skill) => (
                    <span
                      key={skill}
                      className="px-2.5 py-1 rounded-md bg-muted border border-border text-xs text-foreground"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="p-5 rounded-lg bg-card border border-border space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <span>Missing Core JD Requirements</span>
              </h3>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Only add these if you genuinely have hands-on experience with them or adjacent equivalents.
              </p>
              <div className="flex flex-wrap gap-1.5 mt-2.5">
                {ats_match.missing_must_haves.length > 0 ? (
                  ats_match.missing_must_haves.map((skill) => (
                    <span
                      key={skill}
                      className="px-2.5 py-1 rounded-md bg-red-50 border border-red-200 text-xs font-medium text-destructive"
                    >
                      {skill}
                    </span>
                  ))
                ) : (
                  <p className="text-xs text-accent-foreground font-medium">
                    No major must-have keyword gaps flagged!
                  </p>
                )}
              </div>
            </div>

            {ats_match.missing_company_trend_skills.length > 0 && (
              <div className="pt-3 border-t border-border">
                <h4 className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-blue-600" />
                  <span>Recurring Across {result.target_company}&rsquo;s Recent Openings</span>
                </h4>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {ats_match.missing_company_trend_skills.map((skill) => (
                    <span
                      key={skill}
                      className="px-2.5 py-1 rounded-md bg-blue-50 border border-blue-200 text-xs font-medium text-blue-800"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-border">
              <h4 className="text-xs font-semibold text-foreground">ATS Structural Parseability Audit</h4>
              {ats_match.parseability_warnings.length > 0 ? (
                <ul className="mt-2 space-y-1.5 text-xs text-muted-foreground list-disc pl-4">
                  {ats_match.parseability_warnings.map((warn, i) => (
                    <li key={i}>{warn}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-accent-foreground mt-1.5">
                  Clean structure detected (standard headings, contact readability, and bullets present).
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Company Hiring Pulse */}
      {activeTab === 'company' && (
        <div className="space-y-4">
          {company_hiring_pulse.data_limitations_note && (
            <div className="p-3.5 rounded-lg bg-muted border border-border text-xs text-muted-foreground flex items-start gap-2">
              <Radar className="w-4 h-4 flex-shrink-0 mt-0.5 text-foreground" />
              <span>{company_hiring_pulse.data_limitations_note}</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 p-5 rounded-lg bg-card border border-border space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <Building2 className="w-4 h-4" />
                  <span>What {company_hiring_pulse.company_name} Appears to Need Right Now</span>
                </h3>
                {company_hiring_pulse.board_url && (
                  <a
                    href={company_hiring_pulse.board_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-accent-foreground hover:underline"
                  >
                    <span>Live Job Board ({company_hiring_pulse.total_open_roles})</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              <ul className="space-y-2 text-xs text-foreground">
                {company_hiring_pulse.company_needs_summary.map((need, idx) => (
                  <li key={idx} className="p-2.5 rounded-md bg-muted/50 border border-border leading-relaxed">
                    {need}
                  </li>
                ))}
              </ul>

              {company_hiring_pulse.hiring_focus_areas.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                    Active Hiring Focus Areas
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {company_hiring_pulse.hiring_focus_areas.map((area) => (
                      <span
                        key={area}
                        className="px-2.5 py-1 rounded-md bg-secondary/10 border border-border text-xs font-medium text-foreground"
                      >
                        {area}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {Object.keys(company_hiring_pulse.department_breakdown).length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                    Open Roles by Department
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(company_hiring_pulse.department_breakdown).map(([dept, count]) => (
                      <span
                        key={dept}
                        className="px-2.5 py-1 rounded bg-muted text-[11px] font-medium text-foreground"
                      >
                        {dept}: <strong>{count}</strong>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 p-5 rounded-lg bg-card border border-border space-y-4">
              <h3 className="text-sm font-semibold text-foreground">
                Skill Demand Across Live Postings
              </h3>
              {company_hiring_pulse.recurring_skills.length > 0 ? (
                <div className="space-y-2.5">
                  {company_hiring_pulse.recurring_skills.map((s) => {
                    const pct = Math.round(
                      (s.job_count / Math.max(s.total_postings_analyzed, 1)) * 100
                    );
                    return (
                      <div key={s.skill} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-foreground flex items-center gap-1.5">
                            <span>{s.skill}</span>
                            {s.in_candidate_resume ? (
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-accent text-accent-foreground font-semibold">
                                In Resume
                              </span>
                            ) : (
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-50 text-amber-800 font-semibold">
                                Missing
                              </span>
                            )}
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            {s.job_count}/{s.total_postings_analyzed} roles
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden">
                          <div className="h-full bg-secondary rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  No structured ATS job feed was available to count skill frequency across multiple open postings.
                </p>
              )}

              {company_hiring_pulse.citations.length > 0 && (
                <div className="pt-3 border-t border-border space-y-2">
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Verified Sources ({company_hiring_pulse.citations.length})
                  </h4>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {company_hiring_pulse.citations.map((c) => (
                      <a
                        key={c.url}
                        href={c.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-2 p-2 rounded-md bg-muted/50 hover:bg-muted border border-border text-xs text-foreground transition-colors"
                      >
                        <span className="line-clamp-1 font-medium">{c.title}</span>
                        <ExternalLink className="w-3.5 h-3.5 flex-shrink-0 text-muted-foreground" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {company_hiring_pulse.related_open_roles.length > 0 && (
            <div className="p-5 rounded-lg bg-card border border-border space-y-3">
              <h3 className="text-sm font-semibold text-foreground">
                Relevant Open Positions Discovered ({company_hiring_pulse.related_open_roles.length})
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {company_hiring_pulse.related_open_roles.map((job) => (
                  <a
                    key={job.id || job.url}
                    href={job.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-3 rounded-lg bg-muted/40 hover:bg-muted border border-border flex items-start justify-between gap-2 transition-colors"
                  >
                    <div>
                      <div className="text-xs font-semibold text-foreground">{job.title}</div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">
                        {[job.department, job.work_mode || job.location, job.compensation]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-0.5" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Grounded Bullet Rewriter */}
      {activeTab === 'rewrites' && (
        <div className="space-y-3">
          <div className="p-3.5 rounded-lg bg-accent/60 border border-emerald-200 text-xs text-accent-foreground flex items-center gap-2">
            <Wrench className="w-4 h-4 flex-shrink-0" />
            <span>
              Truthfulness guarantee: every rewrite keeps your real history intact and prompts you with{' '}
              <strong>[add metric]</strong> instead of inventing numbers.
            </span>
          </div>

          {bullet_rewrites.map((item, idx) => {
            const copyKey = `bullet-${idx}`;
            return (
              <div key={copyKey} className="p-5 rounded-lg bg-card border border-border space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-secondary text-secondary-foreground text-[10px] font-semibold uppercase">
                      {item.section}
                    </span>
                    {item.needs_metric_input && (
                      <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-[10px] font-semibold text-amber-800">
                        Needs your authentic metric
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => copyText(copyKey, item.rewritten_bullet)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border bg-card hover:bg-muted text-[11px] font-medium text-foreground cursor-pointer no-print"
                  >
                    {copiedId === copyKey ? (
                      <>
                        <Check className="w-3 h-3 text-accent-foreground" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy Rewrite</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-3 rounded-md bg-muted/50 border border-border">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                      Current Bullet
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">{item.original_bullet}</p>
                  </div>

                  <div className="p-3 rounded-md bg-accent/50 border border-emerald-200">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-accent-foreground mb-1">
                      Tailored Suggestion
                    </div>
                    <p className="text-xs font-medium text-foreground leading-relaxed">
                      {item.rewritten_bullet}
                    </p>
                  </div>
                </div>

                <div className="text-[11px] text-muted-foreground space-y-1">
                  <p>
                    <strong className="text-foreground">Why this works:</strong> {item.why_it_helps}
                  </p>
                  {item.needs_metric_input && item.metric_prompt && (
                    <p className="text-amber-800">
                      <strong>Fill in:</strong> {item.metric_prompt}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Tab 4: LinkedIn Optimizer */}
      {activeTab === 'linkedin' && (
        <div className="p-6 rounded-lg bg-card border border-border">
          {linkedin_audit ? (
            <div className="space-y-5">
              <div className="flex items-center gap-2.5">
                <LinkedInLogo className="w-5 h-5 rounded-xs flex-shrink-0" />
                <h3 className="text-base font-semibold text-foreground">
                  LinkedIn Profile Optimization &amp; Resume Sync
                </h3>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg bg-muted/40 border border-border space-y-2.5">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Headline Audit
                  </h4>
                  <p className="text-xs text-foreground leading-relaxed">{linkedin_audit.headline_feedback}</p>

                  {linkedin_audit.suggested_headlines.length > 0 && (
                    <div className="space-y-2 pt-2">
                      <div className="text-[11px] font-semibold text-foreground">Suggested Headlines</div>
                      {linkedin_audit.suggested_headlines.map((hl, i) => {
                        const key = `hl-${i}`;
                        return (
                          <div
                            key={key}
                            className="p-2.5 rounded-md bg-card border border-border flex items-center justify-between gap-2"
                          >
                            <span className="text-xs font-medium text-foreground">{hl}</span>
                            <button
                              type="button"
                              onClick={() => copyText(key, hl)}
                              className="p-1.5 rounded hover:bg-muted text-muted-foreground cursor-pointer flex-shrink-0"
                              aria-label="Copy headline"
                            >
                              {copiedId === key ? <Check className="w-3.5 h-3.5 text-accent-foreground" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="p-4 rounded-lg bg-muted/40 border border-border space-y-3">
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                      About Section Feedback
                    </h4>
                    <p className="text-xs text-foreground leading-relaxed">{linkedin_audit.about_feedback}</p>
                  </div>

                  {linkedin_audit.discoverability_keywords_to_add.length > 0 && (
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                        Recruiter Search Keywords to Add
                      </h4>
                      <div className="flex flex-wrap gap-1.5">
                        {linkedin_audit.discoverability_keywords_to_add.map((kw) => (
                          <span
                            key={kw}
                            className="px-2.5 py-1 rounded bg-blue-50 border border-blue-200 text-xs font-medium text-blue-800"
                          >
                            {kw}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {linkedin_audit.consistency_alerts.length > 0 && (
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                        Resume vs. LinkedIn Consistency Checks
                      </h4>
                      <ul className="space-y-1 text-xs text-foreground list-disc pl-4">
                        {linkedin_audit.consistency_alerts.map((alert, i) => (
                          <li key={i}>{alert}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-8 max-w-md mx-auto space-y-3">
              <LinkedInLogo className="w-9 h-9 rounded-sm mx-auto" />
              <h3 className="text-sm font-semibold text-foreground">
                No LinkedIn Profile Provided Yet
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Upload your LinkedIn &ldquo;Save to PDF&rdquo; export or paste your Headline &amp; About section in the studio to unlock recruiter-search optimization and resume-vs-LinkedIn consistency checks.
              </p>
              <button
                type="button"
                onClick={onBackToStudio}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-primary text-primary-foreground text-xs font-semibold hover:brightness-95 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Add LinkedIn PDF &amp; Re-Analyze</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Tab 5: Tailored Interview Prep */}
      {activeTab === 'prep' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {interview_prep.targeted_questions.map((item, idx) => (
              <div key={idx} className="p-5 rounded-lg bg-card border border-border space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <HelpCircle className="w-3.5 h-3.5 text-accent-foreground" />
                  <span>Likely Question {idx + 1}</span>
                </div>
                <h3 className="text-sm font-semibold text-foreground leading-snug">{item.question}</h3>
                <p className="text-xs text-muted-foreground">
                  <strong className="text-foreground">Why they&rsquo;ll probe this:</strong> {item.why_they_ask_this}
                </p>
                <p className="text-xs text-accent-foreground bg-accent/55 border border-emerald-200 rounded-md p-2.5 leading-relaxed">
                  <strong>Recommended angle:</strong> {item.suggested_story_angle}
                </p>
              </div>
            ))}
          </div>

          {interview_prep.questions_to_ask_interviewer.length > 0 && (
            <div className="p-5 rounded-lg bg-card border border-border space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-foreground">
                  Smart Questions for You to Ask {result.target_company}
                </h3>
                {onPracticeRecruiterPanel && (
                  <button
                    type="button"
                    onClick={onPracticeRecruiterPanel}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border bg-muted hover:bg-accent text-xs font-semibold text-foreground cursor-pointer no-print"
                  >
                    <span>Test Resume in 4-Panel Recruiter Simulator</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <ul className="space-y-2 text-xs text-foreground list-disc pl-5">
                {interview_prep.questions_to_ask_interviewer.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
