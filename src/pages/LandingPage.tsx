import { HandwritingSvg } from "@/components/ui/handwriting-svg";
import { AgentWeights } from "../types/evaluation";
import {
  ArrowRight,
  Bot,
  Compass,
  Cpu,
  Scale,
  ShieldCheck,
  Sliders,
  CheckCircle2,
} from "lucide-react";

interface LandingPageProps {
  weights: AgentWeights;
  hasResults: boolean;
  onNavigateEvaluate: () => void;
  onNavigateResults: () => void;
  onNavigateJobSeekers: () => void;
  onOpenSettings: () => void;
}

export default function LandingPage({
  weights,
  hasResults,
  onNavigateEvaluate,
  onNavigateResults,
  onNavigateJobSeekers,
  onOpenSettings,
}: LandingPageProps) {
  const agentCards = [
    {
      num: "01",
      name: "Technical Evaluator",
      weightKey: "Technical Evaluator" as const,
      icon: Cpu,
      accent: "text-blue-600 bg-accent border-blue-200/80",
      desc: "Evaluates domain depth, systems & problem-solving rigor, and cross-checks resume skills against transcript answers.",
    },
    {
      num: "02",
      name: "HR & Culture Analyst",
      weightKey: "HR & Culture Analyst" as const,
      icon: Bot,
      accent: "text-emerald-600 bg-emerald-50 border-emerald-200/80",
      desc: "Audits communication clarity, teamwork, conflict resolution, intellectual honesty, and ownership signals.",
    },
    {
      num: "03",
      name: "Hiring Manager",
      weightKey: "Hiring Manager" as const,
      icon: Scale,
      accent: "text-amber-600 bg-amber-50 border-amber-200/80",
      desc: "Calibrates Job Description fit, quantified business impact, delivery velocity, and 90-day onboarding readiness.",
    },
    {
      num: "04",
      name: "Skeptic Analyst",
      weightKey: "Skeptic Analyst" as const,
      icon: ShieldCheck,
      accent: "text-destructive bg-red-50 border-red-200/80",
      desc: "Hunts for unverified claims, missing JD coverage, thin answers, hedging language, and scope inflation.",
    },
  ];

  return (
    <div>
      {/* Hero Section */}
      <section className="max-w-6xl mx-auto px-5 pt-12 pb-14 md:pt-16 md:pb-20">
        <div className="max-w-3xl mx-auto text-center space-y-5">
          <div className="py-1">
            <HandwritingSvg duration={1.4} pauseDelay={1.6} className="text-foreground" />
          </div>

          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-foreground leading-[1.12]">
            Four AI panelists evaluate every candidate before you decide.
          </h1>

          <p className="text-sm sm:text-base text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Upload or paste a Resume, Interview Transcript, and optional Job Description. Four independent evaluators verify the evidence, advise you on employing the candidate, and produce a weighted hiring verdict.
          </p>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onNavigateEvaluate}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:brightness-95 transition-all shadow-xs cursor-pointer"
            >
              <span>Start Candidate Evaluation</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {hasResults && (
              <button
                type="button"
                onClick={onNavigateResults}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-accent border border-emerald-200 text-sm font-medium text-accent-foreground hover:brightness-95 cursor-pointer transition-all"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>View Latest Results</span>
              </button>
            )}

            <button
              type="button"
              onClick={onNavigateJobSeekers}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-secondary text-secondary-foreground text-sm font-semibold hover:opacity-95 cursor-pointer transition-all"
            >
              <Compass className="w-4 h-4 text-primary" />
              <span>For Job Seekers</span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-card border border-border text-sm font-medium text-foreground hover:bg-muted cursor-pointer transition-colors"
            >
              <Sliders className="w-4 h-4" />
              <span>Configure Weights & AI</span>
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
              title: "4-Panelist Evidence Audit",
              text: "Technical, HR, Hiring Manager, and Skeptic evaluators independently score claims against your job requirements.",
            },
            {
              step: "Step 03",
              title: "Hiring Counsel & Export",
              text: "Receive go/no-go guidance, pre-offer checks, committee notes, follow-up probes, and Markdown/JSON export.",
            },
          ].map((item) => (
            <div key={item.step} className="p-5 rounded-lg bg-card border border-border">
              <span className="inline-block px-2 py-0.5 rounded bg-secondary text-secondary-foreground text-[10px] font-semibold uppercase tracking-wider">
                {item.step}
              </span>
              <h2 className="text-sm font-semibold text-foreground mt-2">{item.title}</h2>
              <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 4-Agent Panel Section */}
      <section className="max-w-6xl mx-auto px-5 py-12 border-t border-border">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              The Evaluation Committee
            </span>
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground mt-1">
              4 Specialized Panel Perspectives
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="text-xs font-semibold text-foreground hover:underline underline-offset-4 cursor-pointer self-start sm:self-auto"
          >
            Adjust panel weights →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {agentCards.map((agent) => {
            const Icon = agent.icon;
            const pct = Math.round((weights[agent.weightKey] || 0.25) * 100);
            return (
              <div
                key={agent.name}
                className="p-5 rounded-lg bg-card border border-border hover:border-ring transition-colors flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className={`w-10 h-10 rounded-md border flex items-center justify-center ${agent.accent}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="px-2.5 py-1 rounded-md bg-muted text-[11px] font-semibold text-foreground">
                      {pct}% weight
                    </span>
                  </div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Panelist {agent.num}
                  </div>
                  <h3 className="text-base font-semibold text-foreground mt-0.5 mb-2">{agent.name}</h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">{agent.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Job Seekers Dedicated Card + Bottom CTA Banner */}
      <section className="max-w-6xl mx-auto px-5 pt-4 pb-16 space-y-5">
        <div className="p-7 md:p-8 rounded-lg bg-card border border-border flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-accent text-accent-foreground text-[10px] font-bold uppercase tracking-wider">
              <Compass className="w-3 h-3" />
              Dedicated Candidate Mode
            </span>
            <h2 className="text-xl md:text-2xl font-bold tracking-tight text-foreground">
              Applying somewhere specific? Tailor your resume &amp; LinkedIn first.
            </h2>
            <p className="text-xs md:text-sm text-muted-foreground leading-relaxed">
              Scan live public ATS openings (Greenhouse, Lever, Ashby), surface real-time company hiring priorities via Google Search citations, catch ATS gaps, and rewrite bullets truthfully without fabricated numbers.
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateJobSeekers}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-accent border border-emerald-200 text-accent-foreground text-sm font-semibold hover:brightness-95 transition-all cursor-pointer flex-shrink-0"
          >
            <span>Open Job Seeker Studio</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="p-8 md:p-10 rounded-lg bg-secondary text-secondary-foreground flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <h2 className="text-2xl font-bold tracking-tight">
              Ready to evaluate a candidate dossier?
            </h2>
            <p className="text-xs md:text-sm text-secondary-foreground/75">
              Head to the evaluation workspace to upload documents or paste text, then review full hiring guidance on the results page.
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateEvaluate}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:brightness-95 transition-all cursor-pointer flex-shrink-0"
          >
            <span>Open Evaluation Workspace</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>
    </div>
  );
}
