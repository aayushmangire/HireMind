import { HandwritingSvg } from "@/components/ui/handwriting-svg";
import { AgentWeights } from "../types/evaluation";
import {
  ArrowRight,
  Bot,
  Cpu,
  Scale,
  ShieldCheck,
  Sliders,
  Sparkles,
  CheckCircle2,
} from "lucide-react";

interface LandingPageProps {
  weights: AgentWeights;
  hasResults: boolean;
  onNavigateEvaluate: () => void;
  onNavigateResults: () => void;
  onOpenSettings: () => void;
}

export default function LandingPage({
  weights,
  hasResults,
  onNavigateEvaluate,
  onNavigateResults,
  onOpenSettings,
}: LandingPageProps) {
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
    <div>
      {/* Hero Section */}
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
              onClick={onNavigateEvaluate}
              className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-black text-white text-sm font-semibold hover:bg-neutral-800 transition-all shadow-lg cursor-pointer"
            >
              <span>Start Candidate Evaluation</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {hasResults && (
              <button
                type="button"
                onClick={onNavigateResults}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-emerald-50 border border-emerald-200 text-sm font-semibold text-emerald-900 hover:bg-emerald-100 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>View Latest Results</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenSettings}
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
      <section className="max-w-6xl mx-auto px-5 py-12 border-t border-black/10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-black/45">The Evaluation Committee</span>
            <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[#111111] mt-1">
              4 Specialized Panel Perspectives
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="text-xs font-semibold text-black/70 hover:text-black underline underline-offset-4 cursor-pointer self-start sm:self-auto"
          >
            Adjust panel weights →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {agentCards.map((agent) => {
            const Icon = agent.icon;
            const pct = Math.round((weights[agent.weightKey] || 0.25) * 100);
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

      {/* Bottom CTA Banner */}
      <section className="max-w-6xl mx-auto px-5 pt-4 pb-16">
        <div className="p-8 md:p-10 rounded-3xl bg-zinc-950 text-white flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Dedicated Evaluation Workspace</span>
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight">
              Ready to evaluate a candidate dossier?
            </h2>
            <p className="text-xs md:text-sm text-white/65">
              Head to the evaluation workspace to upload documents or paste text, then review full debate results on their own page.
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateEvaluate}
            className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-white text-black text-sm font-bold hover:bg-zinc-200 transition-colors cursor-pointer flex-shrink-0"
          >
            <span>Open Evaluation Workspace</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>
    </div>
  );
}
