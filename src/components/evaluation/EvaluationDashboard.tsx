import { useState, useEffect, useRef } from 'react';
import { EvaluationResult, RecommendationLevel } from '../../types/evaluation';
import {
  synthesizeElevenLabsSpeech,
  PERSONA_VOICES,
  hasElevenLabsKey,
} from '../../services/elevenLabsService';
import {
  downloadEvaluationJson,
  downloadEvaluationMarkdown,
} from '../../utils/exportReport';
import {
  Cpu,
  Bot,
  Scale,
  ShieldCheck,
  Award,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Volume2,
  VolumeX,
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  ChevronRight,
  UserCheck,
  HelpCircle,
  Briefcase,
  Radio,
  Loader2,
  Download,
  Printer,
  Copy,
  Check,
  GraduationCap,
  Layers,
  LayoutList,
  ArrowLeft,
  Compass,
  ThumbsUp,
  ThumbsDown,
  ClipboardCheck,
  CalendarClock,
} from 'lucide-react';

type HiringLensKey = 'balanced' | 'zero_risk' | 'ship_fast' | 'culture_first';

const HIRING_LENSES: Record<
  HiringLensKey,
  {
    label: string;
    subtitle: string;
    weights: Record<string, number>;
  }
> = {
  balanced: {
    label: 'Balanced Panel',
    subtitle: 'Your configured committee weights',
    weights: {},
  },
  zero_risk: {
    label: 'Strict Risk Bar',
    subtitle: 'Prioritizes Skeptic & verified depth (40% Skeptic, 35% Technical)',
    weights: {
      'Skeptic Analyst': 0.40,
      'Technical Evaluator': 0.35,
      'Hiring Manager': 0.15,
      'HR & Culture Analyst': 0.10,
    },
  },
  ship_fast: {
    label: 'Day-1 Impact',
    subtitle: 'Prioritizes execution ROI & technical readiness (45% HM, 35% Tech)',
    weights: {
      'Hiring Manager': 0.45,
      'Technical Evaluator': 0.35,
      'HR & Culture Analyst': 0.10,
      'Skeptic Analyst': 0.10,
    },
  },
  culture_first: {
    label: 'Team & Ownership',
    subtitle: 'Prioritizes collaboration & accountability (40% HR, 30% Skeptic)',
    weights: {
      'HR & Culture Analyst': 0.40,
      'Skeptic Analyst': 0.30,
      'Hiring Manager': 0.15,
      'Technical Evaluator': 0.15,
    },
  },
};

function scoreToVerdict(score: number): RecommendationLevel {
  if (score >= 85) return 'STRONG_HIRE';
  if (score >= 74) return 'HIRE';
  if (score >= 62) return 'LEAN_HIRE';
  if (score >= 48) return 'LEAN_NO_HIRE';
  if (score >= 34) return 'NO_HIRE';
  return 'STRONG_NO_HIRE';
}

interface EvaluationDashboardProps {
  result: EvaluationResult;
  onReset: () => void;
  defaultTab?: 'profile' | 'agents' | 'debate' | 'decision';
}

const AGENT_CONFIGS: Record<
  string,
  {
    icon: any;
    color: string;
    bg: string;
    border: string;
    accentBar: string;
    voicePitch: number;
    voiceRate: number;
  }
> = {
  'Technical Evaluator': {
    icon: Cpu,
    color: 'text-blue-600',
    bg: 'bg-blue-50',
    border: 'border-blue-200',
    accentBar: 'bg-blue-600',
    voicePitch: 0.9,
    voiceRate: 1.0,
  },
  'HR & Culture Analyst': {
    icon: Bot,
    color: 'text-emerald-600',
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
    accentBar: 'bg-emerald-600',
    voicePitch: 1.1,
    voiceRate: 1.04,
  },
  'Hiring Manager': {
    icon: Scale,
    color: 'text-amber-600',
    bg: 'bg-amber-50',
    border: 'border-amber-200',
    accentBar: 'bg-amber-600',
    voicePitch: 1.0,
    voiceRate: 1.0,
  },
  'Skeptic Analyst': {
    icon: ShieldCheck,
    color: 'text-rose-600',
    bg: 'bg-rose-50',
    border: 'border-rose-200',
    accentBar: 'bg-rose-600',
    voicePitch: 0.85,
    voiceRate: 0.96,
  },
};

function getAgentConfig(name: string) {
  const lower = (name || '').toLowerCase();
  if (lower.includes('tech')) return AGENT_CONFIGS['Technical Evaluator'];
  if (lower.includes('hr') || lower.includes('culture') || lower.includes('people'))
    return AGENT_CONFIGS['HR & Culture Analyst'];
  if (lower.includes('skeptic')) return AGENT_CONFIGS['Skeptic Analyst'];
  return AGENT_CONFIGS['Hiring Manager'];
}

function getPersonaVoice(name: string) {
  const lower = (name || '').toLowerCase();
  if (lower.includes('tech')) return PERSONA_VOICES['Technical Evaluator'];
  if (lower.includes('hr') || lower.includes('culture') || lower.includes('people'))
    return PERSONA_VOICES['HR & Culture Analyst'];
  if (lower.includes('skeptic')) return PERSONA_VOICES['Skeptic Analyst'];
  return PERSONA_VOICES['Hiring Manager'];
}

function formatRecommendation(rec?: RecommendationLevel | string) {
  switch (rec) {
    case 'STRONG_HIRE':
      return { label: 'Strong Hire', color: 'bg-emerald-600 text-white', soft: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
    case 'HIRE':
      return { label: 'Hire', color: 'bg-green-600 text-white', soft: 'bg-green-50 text-green-800 border-green-200' };
    case 'LEAN_HIRE':
      return { label: 'Lean Hire', color: 'bg-blue-600 text-white', soft: 'bg-blue-50 text-blue-800 border-blue-200' };
    case 'LEAN_NO_HIRE':
      return { label: 'Lean No Hire', color: 'bg-amber-600 text-white', soft: 'bg-amber-50 text-amber-800 border-amber-200' };
    case 'NO_HIRE':
      return { label: 'No Hire', color: 'bg-rose-600 text-white', soft: 'bg-rose-50 text-rose-800 border-rose-200' };
    case 'STRONG_NO_HIRE':
      return { label: 'Strong No Hire', color: 'bg-red-700 text-white', soft: 'bg-red-50 text-red-900 border-red-200' };
    default:
      return { label: String(rec || 'Pending').replace(/_/g, ' '), color: 'bg-zinc-800 text-white', soft: 'bg-zinc-100 text-zinc-800 border-zinc-200' };
  }
}

export default function EvaluationDashboard({
  result,
  onReset,
  defaultTab = 'agents',
}: EvaluationDashboardProps) {
  const [activeTab, setActiveTab] = useState<'profile' | 'agents' | 'debate' | 'decision'>(defaultTab);
  const [viewMode, setViewMode] = useState<'tabbed' | 'all'>('tabbed');
  const [selectedAgentIndex, setSelectedAgentIndex] = useState<number>(0);
  const [activeRound, setActiveRound] = useState<number | 'all'>('all');
  const [hiringLens, setHiringLens] = useState<HiringLensKey>('balanced');
  const [copiedQuestions, setCopiedQuestions] = useState(false);

  // Voice playback state
  const [isPlayingVoice, setIsPlayingVoice] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [currentMessageIndex, setCurrentMessageIndex] = useState<number | null>(null);
  const [voiceSpeed, setVoiceSpeed] = useState<number>(1.0);

  const currentAudioRef = useRef<HTMLAudioElement | null>(null);
  const synthRef = useRef<SpeechSynthesis | null>(null);
  const elevenLabsEnabled = hasElevenLabsKey();

  useEffect(() => {
    setActiveTab(defaultTab);
    setSelectedAgentIndex(0);
    stopVoice();
  }, [result.id, defaultTab]);

  const allDebateMessages = (result.debate_rounds || []).flatMap((round) =>
    (round.messages || []).map((m: any) => ({
      ...m,
      agent_name: m.agent_name || m.speaker || 'Evaluator',
      content: m.content || m.message || '',
      target_agent: m.target_agent || m.target || '',
      message_type: m.message_type || m.stance || 'response',
      quote_cited: m.quote_cited || m.quote || '',
      roundNumber: round.round_number,
      roundTheme: round.theme || `Round ${round.round_number}`,
    }))
  );

  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      synthRef.current = window.speechSynthesis;
    }
    return () => stopVoice();
  }, []);

  const stopVoice = () => {
    if (currentAudioRef.current) {
      currentAudioRef.current.pause();
      currentAudioRef.current.currentTime = 0;
      currentAudioRef.current = null;
    }
    if (synthRef.current) {
      synthRef.current.cancel();
    }
    setIsPlayingVoice(false);
    setIsLoadingAudio(false);
    setCurrentMessageIndex(null);
  };

  const fallbackWebSpeech = (text: string, agentName: string, index: number) => {
    setIsLoadingAudio(false);
    if (!synthRef.current) {
      setIsPlayingVoice(false);
      return;
    }

    synthRef.current.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const config = getAgentConfig(agentName);
    utterance.pitch = config.voicePitch;
    utterance.rate = config.voiceRate * voiceSpeed;

    const voices = synthRef.current.getVoices();
    const voiceInfo = getPersonaVoice(agentName);
    if (voices.length > 0) {
      const selected = voices.find((v) =>
        voiceInfo.gender === 'female'
          ? /female|zira|samantha|karen|victoria/i.test(v.name)
          : /male|david|alex|daniel|george/i.test(v.name)
      );
      if (selected) utterance.voice = selected;
    }

    utterance.onend = () => {
      if (index + 1 < allDebateMessages.length) {
        setTimeout(() => playDebateMessage(index + 1), 250);
      } else {
        stopVoice();
      }
    };
    utterance.onerror = () => stopVoice();

    synthRef.current.speak(utterance);
  };

  const playDebateMessage = async (index: number) => {
    if (index >= allDebateMessages.length) {
      stopVoice();
      return;
    }

    stopVoice();
    const msg = allDebateMessages[index];
    setCurrentMessageIndex(index);
    setIsPlayingVoice(true);

    if (!elevenLabsEnabled) {
      fallbackWebSpeech(msg.content, msg.agent_name, index);
      return;
    }

    setIsLoadingAudio(true);
    try {
      const audioUrl = await synthesizeElevenLabsSpeech(msg.content, msg.agent_name);
      setIsLoadingAudio(false);
      const audio = new Audio(audioUrl);
      currentAudioRef.current = audio;
      audio.playbackRate = voiceSpeed;

      audio.onended = () => {
        if (index + 1 < allDebateMessages.length) {
          setTimeout(() => playDebateMessage(index + 1), 250);
        } else {
          stopVoice();
        }
      };
      audio.onerror = () => fallbackWebSpeech(msg.content, msg.agent_name, index);
      await audio.play();
    } catch {
      fallbackWebSpeech(msg.content, msg.agent_name, index);
    }
  };

  const toggleVoicePlayback = () => {
    if (isPlayingVoice) stopVoice();
    else playDebateMessage(0);
  };

  const handleCopyFollowUps = async () => {
    const questions = result.follow_up_questions || [];
    if (!questions.length) return;
    try {
      await navigator.clipboard.writeText(questions.map((q, i) => `${i + 1}. ${q}`).join('\n'));
      setCopiedQuestions(true);
      setTimeout(() => setCopiedQuestions(false), 2000);
    } catch {
      // clipboard permission denied
    }
  };

  const finalRec = formatRecommendation(result.final_decision?.recommendation);
  const overallScore = result.final_decision?.overall_score ?? 0;
  const overallConf = Math.round(
    result.final_decision?.confidence != null
      ? result.final_decision.confidence <= 1
        ? result.final_decision.confidence * 100
        : result.final_decision.confidence
      : 80
  );

  const tabs: { id: 'profile' | 'agents' | 'debate' | 'decision'; label: string; icon: any }[] = [
    { id: 'profile', label: '1. Candidate Dossier', icon: FileText },
    { id: 'agents', label: '2. 4-Agent Panel', icon: UserCheck },
    { id: 'debate', label: '3. Decision Guide & Voice', icon: Compass },
    { id: 'decision', label: '4. Final Verdict', icon: Award },
  ];

  const agentList = result.agent_evaluations || [];
  const selectedAgent: any = agentList[selectedAgentIndex] || agentList[0] || {};

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6">
      {/* Executive Scorecard Header */}
      <div className="p-6 md:p-8 rounded-3xl bg-white border border-black/10 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`px-3 py-1 rounded-full text-xs font-bold tracking-wide ${finalRec.color}`}>
                {finalRec.label}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-zinc-100 text-zinc-700 text-[11px] font-semibold">
                {result.evaluation_mode === 'llm' ? 'External LLM Panel' : 'Document Signal Engine'}
              </span>
              {result.evaluated_at && (
                <span className="text-xs text-black/45">
                  {new Date(result.evaluated_at).toLocaleString()}
                </span>
              )}
            </div>

            <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[#111111]">
              {result.candidate_profile.name}
            </h2>
            <p className="text-xs md:text-sm text-black/65 max-w-2xl">
              {result.final_decision?.summary}
            </p>
          </div>

          {/* Key Metrics & Actions */}
          <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end gap-4">
            <div className="flex items-center gap-5 px-5 py-3 rounded-2xl bg-zinc-50 border border-black/5">
              <div>
                <div className="text-[11px] font-medium text-black/50">Weighted Score</div>
                <div className="text-2xl font-extrabold text-[#111111]">
                  {overallScore}
                  <span className="text-xs font-normal text-black/45"> / 100</span>
                </div>
              </div>
              <div className="h-8 w-px bg-black/10" />
              <div>
                <div className="text-[11px] font-medium text-black/50">Confidence</div>
                <div className="text-2xl font-extrabold text-emerald-700">{overallConf}%</div>
              </div>
              <div className="h-8 w-px bg-black/10" />
              <div>
                <div className="text-[11px] font-medium text-black/50">Rounds</div>
                <div className="text-2xl font-extrabold text-[#111111]">
                  {(result.debate_rounds || []).length}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 no-print">
              <div className="inline-flex items-center p-1 bg-zinc-100 rounded-full border border-black/5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setViewMode('tabbed')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full transition-all cursor-pointer ${
                    viewMode === 'tabbed' ? 'bg-black text-white' : 'text-zinc-600 hover:text-black'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  Tabbed
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('all')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full transition-all cursor-pointer ${
                    viewMode === 'all' ? 'bg-black text-white' : 'text-zinc-600 hover:text-black'
                  }`}
                >
                  <LayoutList className="w-3.5 h-3.5" />
                  All Sections
                </button>
              </div>

              <button
                type="button"
                onClick={() => downloadEvaluationMarkdown(result)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-black/10 bg-white hover:bg-zinc-50 text-xs font-semibold text-black cursor-pointer"
                title="Download Markdown Report"
              >
                <Download className="w-3.5 h-3.5" />
                <span>.MD</span>
              </button>

              <button
                type="button"
                onClick={() => downloadEvaluationJson(result)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-black/10 bg-white hover:bg-zinc-50 text-xs font-semibold text-black cursor-pointer"
                title="Download JSON Data"
              >
                <Download className="w-3.5 h-3.5" />
                <span>.JSON</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-black/10 bg-white hover:bg-zinc-50 text-xs font-semibold text-black cursor-pointer"
                title="Print or Save PDF"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>

              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-black text-white hover:bg-neutral-800 text-xs font-semibold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>New Evaluation</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      {viewMode === 'tabbed' && (
        <div
          role="tablist"
          aria-label="Evaluation report sections"
          className="grid grid-cols-2 md:grid-cols-4 gap-2 p-1.5 rounded-2xl bg-zinc-100 border border-black/5 no-print"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={isActive}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-white text-[#111111] shadow-sm border border-black/5'
                    : 'text-black/60 hover:text-black'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          SECTION 1: CANDIDATE DOSSIER
         ───────────────────────────────────────────────────────────── */}
      {(viewMode === 'all' || activeTab === 'profile') && (
        <section className="space-y-6">
          {viewMode === 'all' && (
            <div className="flex items-center gap-2 pb-2 border-b border-black/10">
              <FileText className="w-5 h-5" />
              <h3 className="text-lg font-bold">1. Candidate Dossier & Extracted Evidence</h3>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Contact & Skills */}
            <div className="p-6 rounded-3xl bg-white border border-black/10 shadow-sm space-y-5">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-black/45 mb-2">
                  Parsed Identity
                </h4>
                <div className="text-base font-bold text-[#111111]">
                  {result.candidate_profile.name}
                </div>
                {result.candidate_profile.email && (
                  <div className="text-xs text-black/65 mt-1">{result.candidate_profile.email}</div>
                )}
                {result.candidate_profile.phone && (
                  <div className="text-xs text-black/65">{result.candidate_profile.phone}</div>
                )}
                {!result.candidate_profile.email && !result.candidate_profile.phone && (
                  <div className="text-xs text-black/45 mt-1">
                    No email or phone extracted from document text.
                  </div>
                )}
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-black/45 mb-2.5">
                  Detected Skills ({result.candidate_profile.skills.length})
                </h4>
                {result.candidate_profile.skills.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {result.candidate_profile.skills.map((skill, idx) => (
                      <span
                        key={skill.name + idx}
                        title={`Source: ${skill.source} | Proficiency: ${skill.proficiency}`}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                          skill.source === 'both'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : skill.source === 'transcript'
                            ? 'bg-blue-50 text-blue-800 border-blue-200'
                            : 'bg-zinc-100 text-zinc-700 border-zinc-200'
                        }`}
                      >
                        {skill.name}
                        {skill.source === 'both' ? ' ✓' : ''}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-black/50">
                    No standardized skills detected in the uploaded documents.
                  </p>
                )}
                <p className="text-[11px] text-black/45 mt-2.5">
                  Green (✓) = corroborated in both resume and interview transcript.
                </p>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-black/45 mb-2 flex items-center gap-1.5">
                  <GraduationCap className="w-3.5 h-3.5" />
                  Education
                </h4>
                {result.candidate_profile.education.length > 0 ? (
                  <ul className="space-y-2">
                    {result.candidate_profile.education.map((edu, idx) => (
                      <li key={idx} className="text-xs text-black/80">
                        <div className="font-semibold">{edu.degree}</div>
                        <div className="text-black/55">
                          {edu.institution} {edu.year ? `(${edu.year})` : ''}
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-black/45">No formal degree line detected in resume.</p>
                )}
              </div>
            </div>

            {/* Experience, Claims, Transcript Highlights */}
            <div className="lg:col-span-2 space-y-6">
              <div className="p-6 rounded-3xl bg-white border border-black/10 shadow-sm">
                <h4 className="text-xs font-bold uppercase tracking-wider text-black/45 mb-3 flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5" />
                  Parsed Experience
                </h4>
                {result.candidate_profile.experience.length > 0 ? (
                  <div className="space-y-4">
                    {result.candidate_profile.experience.map((exp, idx) => (
                      <div key={idx} className="p-4 rounded-2xl bg-zinc-50 border border-black/5">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                          <span className="font-bold text-sm text-[#111111]">{exp.role}</span>
                          {exp.duration && (
                            <span className="text-[11px] font-medium text-black/55">{exp.duration}</span>
                          )}
                        </div>
                        <div className="text-xs text-black/60 mb-2">{exp.company}</div>
                        {exp.key_achievements.length > 0 && (
                          <ul className="space-y-1">
                            {exp.key_achievements.slice(0, 4).map((ach, j) => (
                              <li key={j} className="text-xs text-black/75 flex items-start gap-2">
                                <span className="w-1 h-1 rounded-full bg-black/40 mt-1.5 flex-shrink-0" />
                                <span>{ach}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-black/50">
                    No structured experience section headers detected—evaluation relied on full-text resume and transcript analysis.
                  </p>
                )}
              </div>

              <div className="p-6 rounded-3xl bg-white border border-black/10 shadow-sm space-y-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-black/45">
                  Extracted Claims & Transcript Excerpts
                </h4>
                {result.candidate_profile.claims.length > 0 ? (
                  <div className="space-y-3">
                    {result.candidate_profile.claims.map((claim, idx) => (
                      <div key={idx} className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-xs font-bold text-slate-900">{claim.claim}</span>
                          <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600">
                            {claim.source}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 italic">{claim.quote}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-black/50">No direct evidence quotes extracted.</p>
                )}

                {result.candidate_profile.transcript_highlights.length > 0 && (
                  <div className="pt-3 border-t border-black/5 space-y-2.5">
                    <h5 className="text-xs font-semibold text-black/65">Transcript Highlights</h5>
                    {result.candidate_profile.transcript_highlights.map((item, idx) => (
                      <div key={idx} className="p-3.5 rounded-xl bg-zinc-50 border border-black/5 text-xs">
                        <div className="font-semibold text-[#111111] mb-1">{item.question}</div>
                        <p className="text-black/70">{item.answer_summary}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {viewMode === 'tabbed' && (
            <div className="pt-4 flex justify-end no-print">
              <button
                type="button"
                onClick={() => setActiveTab('agents')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-black text-white text-xs font-semibold hover:bg-neutral-800 cursor-pointer"
              >
                <span>Next: 4-Agent Panel</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </section>
      )}

      {/* ─────────────────────────────────────────────────────────────
          SECTION 2: 4-AGENT PANEL
         ───────────────────────────────────────────────────────────── */}
      {(viewMode === 'all' || activeTab === 'agents') && (
        <section className="space-y-6">
          {viewMode === 'all' && (
            <div className="flex items-center gap-2 pb-2 border-b border-black/10">
              <UserCheck className="w-5 h-5" />
              <h3 className="text-lg font-bold">2. 4 Independent Persona Evaluations</h3>
            </div>
          )}

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {agentList.map((agent: any, idx: number) => {
              const name = agent.agent_name || 'Evaluator';
              const cfg = getAgentConfig(name);
              const Icon = cfg.icon;
              const rec = formatRecommendation(agent.recommendation);
              const selected = selectedAgentIndex === idx;
              return (
                <button
                  key={name + idx}
                  type="button"
                  onClick={() => setSelectedAgentIndex(idx)}
                  className={`p-4 rounded-2xl text-left border transition-all cursor-pointer ${
                    selected
                      ? `bg-white ${cfg.border} ring-2 ring-black/10 shadow-md`
                      : 'bg-white border-black/10 hover:border-black/25'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className={`w-8 h-8 rounded-xl ${cfg.bg} ${cfg.color} flex items-center justify-center`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-lg font-extrabold text-[#111111]">{agent.score}</span>
                  </div>
                  <div className="text-xs font-bold text-[#111111] truncate">{name}</div>
                  <div className="mt-1.5">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${rec.color}`}>
                      {rec.label}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {(() => {
            const name = selectedAgent.agent_name || 'Technical Evaluator';
            const cfg = getAgentConfig(name);
            const Icon = cfg.icon;
            const rec = formatRecommendation(selectedAgent.recommendation);
            const confPct = Math.round(
              selectedAgent.confidence != null
                ? selectedAgent.confidence <= 1
                  ? selectedAgent.confidence * 100
                  : selectedAgent.confidence
                : 80
            );

            return (
              <div className="p-6 md:p-8 rounded-3xl bg-white border border-black/10 shadow-sm space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-black/5">
                  <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 rounded-2xl ${cfg.bg} ${cfg.color} flex items-center justify-center`}>
                      <Icon className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-xl font-bold text-[#111111]">{name}</h4>
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${rec.color}`}>
                          {rec.label}
                        </span>
                      </div>
                      <p className="text-xs text-black/55 mt-0.5">{selectedAgent.role}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-6">
                    <div>
                      <span className="text-[11px] text-black/45 block">Score</span>
                      <span className="text-2xl font-extrabold">{selectedAgent.score} / 100</span>
                    </div>
                    <div>
                      <span className="text-[11px] text-black/45 block">Confidence</span>
                      <span className="text-2xl font-extrabold text-emerald-700">{confPct}%</span>
                    </div>
                  </div>
                </div>

                <div>
                  <h5 className="text-xs font-bold uppercase tracking-wider text-black/45 mb-2">
                    Evaluator Rationale
                  </h5>
                  <p className="text-xs md:text-sm text-black/80 leading-relaxed bg-zinc-50 p-4 rounded-2xl border border-black/5">
                    {selectedAgent.reasoning}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-100">
                    <h5 className="text-xs font-bold text-emerald-800 uppercase tracking-wider mb-2">
                      Key Strengths
                    </h5>
                    <ul className="space-y-2">
                      {(selectedAgent.key_strengths || []).map((str: string, i: number) => (
                        <li key={i} className="text-xs text-emerald-950 flex items-start gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 flex-shrink-0" />
                          <span>{str}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-4 rounded-2xl bg-rose-50/60 border border-rose-100">
                    <h5 className="text-xs font-bold text-rose-800 uppercase tracking-wider mb-2">
                      Flagged Risks & Gaps
                    </h5>
                    <ul className="space-y-2">
                      {(selectedAgent.red_flags || []).map((flag: string, i: number) => (
                        <li key={i} className="text-xs text-rose-950 flex items-start gap-2">
                          <AlertTriangle className="w-3.5 h-3.5 text-rose-600 mt-0.5 flex-shrink-0" />
                          <span>{flag}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div>
                  <h5 className="text-xs font-bold uppercase tracking-wider text-black/45 mb-2.5">
                    Supporting Evidence Citations
                  </h5>
                  <div className="space-y-2.5">
                    {(selectedAgent.evidence || []).map((ev: any, i: number) => (
                      <div key={i} className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                          Source: {ev.source}
                        </div>
                        <blockquote className="text-xs font-mono text-slate-900 italic border-l-2 border-slate-400 pl-3 mb-1.5">
                          {ev.fact_or_quote}
                        </blockquote>
                        <p className="text-xs text-slate-600">{ev.relevance}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })()}

          {viewMode === 'tabbed' && (
            <div className="pt-4 flex items-center justify-between no-print">
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-black/15 text-xs font-semibold text-black/75 hover:bg-black/5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Candidate Dossier</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('debate')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-black text-white text-xs font-semibold hover:bg-neutral-800 cursor-pointer"
              >
                <span>Next: Decision Guide & Voice</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </section>
      )}

      {/* ─────────────────────────────────────────────────────────────
          SECTION 3: HIRING DECISION GUIDE & VOICE BRIEFING
         ───────────────────────────────────────────────────────────── */}
      {(viewMode === 'all' || activeTab === 'debate') && (() => {
        const lensWeights =
          hiringLens === 'balanced'
            ? result.final_decision?.agent_weights || {}
            : HIRING_LENSES[hiringLens].weights;

        const simulatedScore =
          hiringLens === 'balanced'
            ? overallScore
            : Math.round(
                agentList.reduce((acc: number, agent: any) => {
                  const w = lensWeights[agent.agent_name] ?? 0.25;
                  return acc + (Number(agent.score) || 0) * w;
                }, 0)
              );
        const simulatedRec = formatRecommendation(
          hiringLens === 'balanced' ? result.final_decision?.recommendation : scoreToVerdict(simulatedScore)
        );
        const guidance = result.decision_guidance;

        return (
          <section className="space-y-6">
            {viewMode === 'all' && (
              <div className="flex items-center gap-2 pb-2 border-b border-black/10">
                <Compass className="w-5 h-5" />
                <h3 className="text-lg font-bold">3. Hiring Decision Guide & Audio Briefing</h3>
              </div>
            )}

            {/* Bottom-Line Hiring Counsel + Priority Stress-Tester */}
            <div className="p-6 md:p-8 rounded-3xl bg-white border border-black/10 shadow-sm space-y-6">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-black/10">
                <div className="space-y-1.5 max-w-2xl">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-black/45">
                    Panel Counsel for Your Hiring Choice
                  </span>
                  <h4 className="text-lg md:text-xl font-extrabold text-[#111111]">
                    Should you employ {result.candidate_profile.name}?
                  </h4>
                  <p className="text-xs md:text-sm text-black/75 leading-relaxed">
                    {guidance?.bottom_line || result.final_decision?.summary}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-zinc-50 border border-black/10 min-w-[220px]">
                  <div className="text-[11px] font-semibold text-black/50 mb-1">
                    {HIRING_LENSES[hiringLens].label} Verdict
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-2xl font-extrabold text-[#111111]">
                      {simulatedScore}
                      <span className="text-xs font-normal text-black/45"> / 100</span>
                    </span>
                    <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${simulatedRec.color}`}>
                      {simulatedRec.label}
                    </span>
                  </div>
                </div>
              </div>

              {/* Interactive Hiring Priority Switcher */}
              <div className="space-y-2.5 no-print">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#111111]">
                    Test this decision against what matters most for this seat:
                  </span>
                  <span className="text-[11px] text-black/55">
                    {HIRING_LENSES[hiringLens].subtitle}
                  </span>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  {(Object.keys(HIRING_LENSES) as HiringLensKey[]).map((key) => {
                    const active = hiringLens === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setHiringLens(key)}
                        className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold border text-left transition-all cursor-pointer ${
                          active
                            ? 'bg-black text-white border-black shadow-xs'
                            : 'bg-zinc-50 text-black/75 border-black/10 hover:border-black/30'
                        }`}
                      >
                        {HIRING_LENSES[key].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Hire If vs Pass If */}
              {guidance && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-5 rounded-2xl bg-emerald-50/60 border border-emerald-200/80 space-y-2.5">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-emerald-900 flex items-center gap-1.5">
                      <ThumbsUp className="w-4 h-4 text-emerald-700" />
                      Employ This Person If…
                    </h5>
                    <ul className="space-y-2">
                      {guidance.hire_if.map((item, idx) => (
                        <li key={idx} className="text-xs text-emerald-950 flex items-start gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 flex-shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-5 rounded-2xl bg-rose-50/60 border border-rose-200/80 space-y-2.5">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-rose-900 flex items-center gap-1.5">
                      <ThumbsDown className="w-4 h-4 text-rose-700" />
                      Pass or Hold Off If…
                    </h5>
                    <ul className="space-y-2">
                      {guidance.pass_if.map((item, idx) => (
                        <li key={idx} className="text-xs text-rose-950 flex items-start gap-2">
                          <AlertTriangle className="w-3.5 h-3.5 text-rose-600 mt-0.5 flex-shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {/* Pre-Offer Checks & First 90 Days */}
              {guidance && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-5 rounded-2xl bg-zinc-50 border border-black/10 space-y-2.5">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-black/70 flex items-center gap-1.5">
                      <ClipboardCheck className="w-4 h-4" />
                      Verify Before Extending an Offer
                    </h5>
                    <ul className="space-y-2">
                      {guidance.conditions_before_offer.map((item, idx) => (
                        <li key={idx} className="text-xs text-black/80 flex items-start gap-2">
                          <span className="font-bold text-black/45">{idx + 1}.</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-5 rounded-2xl bg-zinc-50 border border-black/10 space-y-2.5">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-black/70 flex items-center gap-1.5">
                      <CalendarClock className="w-4 h-4" />
                      If You Hire Them: First 90 Days Plan
                    </h5>
                    <ul className="space-y-2">
                      {guidance.first_90_days_focus.map((item, idx) => (
                        <li key={idx} className="text-xs text-black/80 flex items-start gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-black/50 mt-1.5 flex-shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>

            {/* Voice Advisor Briefing Controller */}
            <div className="p-5 rounded-3xl bg-zinc-950 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center">
                  {isLoadingAudio ? (
                    <Loader2 className="w-5 h-5 animate-spin text-cyan-300" />
                  ) : isPlayingVoice ? (
                    <Radio className="w-5 h-5 text-emerald-400 animate-pulse" />
                  ) : (
                    <Volume2 className="w-5 h-5 text-white/80" />
                  )}
                </div>
                <div>
                  <div className="text-sm font-bold flex items-center gap-2">
                    <span>Audio Decision Briefing</span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/10 text-white/80">
                      {elevenLabsEnabled ? 'ElevenLabs + Web Speech' : 'Web Speech API'}
                    </span>
                  </div>
                  <p className="text-xs text-white/60">
                    {currentMessageIndex !== null
                      ? `Briefing ${currentMessageIndex + 1} of ${allDebateMessages.length}: ${allDebateMessages[currentMessageIndex]?.agent_name}`
                      : 'Hear each evaluator advise you directly on hiring, risks, pre-offer checks, and onboarding.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <label htmlFor="voice-speed" className="sr-only">
                  Playback speed
                </label>
                <select
                  id="voice-speed"
                  value={voiceSpeed}
                  onChange={(e) => setVoiceSpeed(Number(e.target.value))}
                  className="px-3 py-2 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-white cursor-pointer"
                >
                  <option value={0.85} className="text-black">0.85x</option>
                  <option value={1.0} className="text-black">1.0x</option>
                  <option value={1.25} className="text-black">1.25x</option>
                  <option value={1.5} className="text-black">1.5x</option>
                </select>

                <button
                  type="button"
                  onClick={toggleVoicePlayback}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-white text-black text-xs font-bold hover:bg-zinc-200 cursor-pointer"
                >
                  {isPlayingVoice ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span>Stop</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>Play Full Briefing</span>
                    </>
                  )}
                </button>

                {isPlayingVoice && (
                  <button
                    type="button"
                    onClick={stopVoice}
                    aria-label="Mute playback"
                    className="p-2 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
                  >
                    <VolumeX className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Guidance Chapter Filter */}
            <div className="flex flex-wrap items-center gap-2 no-print">
              <button
                type="button"
                onClick={() => setActiveRound('all')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                  activeRound === 'all'
                    ? 'bg-black text-white border-black'
                    : 'bg-white text-black/70 border-black/10 hover:border-black/30'
                }`}
              >
                All Guidance
              </button>
              {(result.debate_rounds || []).map((round) => (
                <button
                  key={round.round_number}
                  type="button"
                  onClick={() => setActiveRound(round.round_number)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                    activeRound === round.round_number
                      ? 'bg-black text-white border-black'
                      : 'bg-white text-black/70 border-black/10 hover:border-black/30'
                  }`}
                >
                  {round.theme}
                </button>
              ))}
            </div>

            {/* Individual Advisor Guidance Cards */}
            <div className="space-y-6">
              {(result.debate_rounds || [])
                .filter((r) => activeRound === 'all' || r.round_number === activeRound)
                .map((round) => (
                  <div key={round.round_number} className="space-y-3">
                    <div className="text-xs font-bold uppercase tracking-wider text-black/50">
                      {round.theme}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {(round.messages || []).map((msg: any, idx: number) => {
                        const flatIndex = allDebateMessages.findIndex(
                          (m) =>
                            m.roundNumber === round.round_number &&
                            m.agent_name === msg.agent_name &&
                            m.content === msg.content
                        );
                        const cfg = getAgentConfig(msg.agent_name);
                        const Icon = cfg.icon;
                        const isSpeaking = currentMessageIndex === flatIndex && isPlayingVoice;

                        return (
                          <div
                            key={idx}
                            className={`p-5 rounded-2xl bg-white border transition-all flex flex-col justify-between gap-3 ${
                              isSpeaking
                                ? 'border-black ring-2 ring-black/15 shadow-md'
                                : 'border-black/10'
                            }`}
                          >
                            <div className="space-y-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5">
                                  <div className={`w-8 h-8 rounded-lg ${cfg.bg} ${cfg.color} flex items-center justify-center`}>
                                    <Icon className="w-4 h-4" />
                                  </div>
                                  <div>
                                    <div className="text-xs font-bold text-[#111111]">
                                      {msg.agent_name}
                                    </div>
                                    <span className="text-[10px] uppercase tracking-wider font-semibold text-black/50">
                                      {msg.target_agent || 'Advisor Counsel'}
                                    </span>
                                  </div>
                                </div>

                                {flatIndex >= 0 && (
                                  <button
                                    type="button"
                                    onClick={() => playDebateMessage(flatIndex)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-black/10 hover:bg-black/5 text-[11px] font-semibold text-black/75 cursor-pointer no-print"
                                    aria-label={`Listen to ${msg.agent_name}`}
                                  >
                                    <Play className="w-3 h-3" />
                                    <span>Listen</span>
                                  </button>
                                )}
                              </div>

                              <p className="text-xs md:text-sm text-black/80 leading-relaxed">
                                {msg.content}
                              </p>
                            </div>

                            {msg.quote_cited && (
                              <blockquote className="text-[11px] font-mono text-slate-700 bg-slate-50 border-l-2 border-slate-300 pl-3 py-1.5 rounded-r-lg">
                                {msg.quote_cited}
                              </blockquote>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
            </div>

            {viewMode === 'tabbed' && (
              <div className="pt-4 flex items-center justify-between no-print">
                <button
                  type="button"
                  onClick={() => setActiveTab('agents')}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-black/15 text-xs font-semibold text-black/75 hover:bg-black/5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>4-Agent Panel</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('decision')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-black text-white text-xs font-semibold hover:bg-neutral-800 cursor-pointer"
                >
                  <span>Next: Final Verdict</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </section>
        );
      })()}

      {/* ─────────────────────────────────────────────────────────────
          SECTION 4: FINAL VERDICT & FOLLOW-UP QUESTIONS
         ───────────────────────────────────────────────────────────── */}
      {(viewMode === 'all' || activeTab === 'decision') && (
        <section className="space-y-6">
          {viewMode === 'all' && (
            <div className="flex items-center gap-2 pb-2 border-b border-black/10">
              <Award className="w-5 h-5" />
              <h3 className="text-lg font-bold">4. Final Adjudication & Follow-Ups</h3>
            </div>
          )}

          <div className="p-6 md:p-8 rounded-3xl bg-white border border-black/10 shadow-sm space-y-5">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <h4 className="text-lg font-bold text-[#111111]">Weighted Adjudication Summary</h4>
              <span className={`px-3 py-1 rounded-full text-xs font-bold ${finalRec.color}`}>
                {finalRec.label} • {overallScore}/100
              </span>
            </div>

            <p className="text-sm md:text-base text-black/80 leading-relaxed">
              {result.final_decision?.summary}
            </p>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                Weighting Methodology (Non-Averaged)
              </div>
              <p className="text-xs md:text-sm text-slate-700 leading-relaxed">
                {result.final_decision?.reasoning}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
              {agentList.map((agent: any, i: number) => {
                const cfg = getAgentConfig(agent.agent_name);
                const weight = result.final_decision?.agent_weights?.[agent.agent_name] ?? 0.25;
                return (
                  <div key={agent.agent_name + i} className={`p-4 rounded-2xl ${cfg.bg} border ${cfg.border}`}>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-bold text-[#111111] truncate">{agent.agent_name}</span>
                      <span className="font-semibold text-black/60">{Math.round(weight * 100)}%</span>
                    </div>
                    <div className="text-2xl font-extrabold text-[#111111]">
                      {agent.score}
                      <span className="text-xs font-normal text-black/50"> / 100</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-6 rounded-3xl bg-white border border-emerald-200/80 shadow-sm">
              <h4 className="text-sm font-bold text-emerald-800 flex items-center gap-2 mb-3">
                <CheckCircle2 className="w-4 h-4" />
                Validated Strengths
              </h4>
              <ul className="space-y-2.5">
                {(result.final_decision?.strengths || []).map((str, i) => (
                  <li key={i} className="text-xs md:text-sm text-black/80 flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-2 flex-shrink-0" />
                    <span>{str}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-6 rounded-3xl bg-white border border-amber-200/80 shadow-sm">
              <h4 className="text-sm font-bold text-amber-800 flex items-center gap-2 mb-3">
                <AlertTriangle className="w-4 h-4" />
                Identified Risks & Gaps
              </h4>
              <ul className="space-y-2.5">
                {(result.final_decision?.concerns || []).map((con, i) => (
                  <li key={i} className="text-xs md:text-sm text-black/80 flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-2 flex-shrink-0" />
                    <span>{con}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {(result.final_decision?.unresolved_disagreements || []).length > 0 && (
            <div className="p-6 rounded-3xl bg-white border border-black/10 shadow-sm space-y-3">
              <h4 className="text-sm font-bold flex items-center gap-2 text-[#111111]">
                <HelpCircle className="w-4 h-4 text-purple-600" />
                Unresolved Debate Tension
              </h4>
              {(result.final_decision?.unresolved_disagreements || []).map((dis, i) => (
                <div key={i} className="p-4 rounded-2xl bg-purple-50/70 border border-purple-100">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-bold text-purple-950">{dis.topic}</span>
                    <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-purple-200/70 text-purple-900">
                      {(dis.agents_involved || []).join(' vs ')}
                    </span>
                  </div>
                  <p className="text-xs text-purple-950/80 leading-relaxed">{dis.summary}</p>
                </div>
              ))}
            </div>
          )}

          {(result.follow_up_questions || []).length > 0 && (
            <div className="p-6 rounded-3xl bg-white border border-black/10 shadow-sm space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-bold text-[#111111] flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    Recommended Next-Round Interview Questions
                  </h4>
                  <p className="text-xs text-black/55 mt-0.5">
                    Targeted probes derived from unverified claims, missing JD coverage, and Skeptic flags.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyFollowUps}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-black/15 text-xs font-semibold hover:bg-black/5 cursor-pointer no-print"
                >
                  {copiedQuestions ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedQuestions ? 'Copied' : 'Copy All'}</span>
                </button>
              </div>
              <ol className="space-y-2.5 list-decimal list-inside">
                {(result.follow_up_questions || []).map((q, idx) => (
                  <li key={idx} className="p-3.5 rounded-2xl bg-zinc-50 border border-black/5 text-xs md:text-sm text-black/85">
                    {q}
                  </li>
                ))}
              </ol>
            </div>
          )}

          {viewMode === 'tabbed' && (
            <div className="pt-4 flex items-center justify-between no-print">
              <button
                type="button"
                onClick={() => setActiveTab('debate')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-black/15 text-xs font-semibold text-black/75 hover:bg-black/5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Decision Guide & Voice</span>
              </button>
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-black text-white text-xs font-semibold hover:bg-neutral-800 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Evaluate Another Candidate</span>
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
