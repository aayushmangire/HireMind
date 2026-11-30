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
    voicePitch: number;
    voiceRate: number;
  }
> = {
  'Technical Evaluator': {
    icon: Cpu,
    color: 'text-blue-600',
    bg: 'bg-accent',
    border: 'border-emerald-200',
    voicePitch: 0.9,
    voiceRate: 1.0,
  },
  'HR & Culture Analyst': {
    icon: Bot,
    color: 'text-emerald-600',
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
    voicePitch: 1.1,
    voiceRate: 1.04,
  },
  'Hiring Manager': {
    icon: Scale,
    color: 'text-amber-600',
    bg: 'bg-amber-50',
    border: 'border-amber-200',
    voicePitch: 1.0,
    voiceRate: 1.0,
  },
  'Skeptic Analyst': {
    icon: ShieldCheck,
    color: 'text-destructive',
    bg: 'bg-red-50',
    border: 'border-red-200',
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
      return { label: 'Strong Hire', color: 'bg-emerald-600 text-white' };
    case 'HIRE':
      return { label: 'Hire', color: 'bg-primary text-primary-foreground' };
    case 'LEAN_HIRE':
      return { label: 'Lean Hire', color: 'bg-accent text-accent-foreground border border-emerald-200' };
    case 'LEAN_NO_HIRE':
      return { label: 'Lean No Hire', color: 'bg-amber-500 text-white' };
    case 'NO_HIRE':
      return { label: 'No Hire', color: 'bg-destructive text-destructive-foreground' };
    case 'STRONG_NO_HIRE':
      return { label: 'Strong No Hire', color: 'bg-red-700 text-white' };
    default:
      return { label: String(rec || 'Pending').replace(/_/g, ' '), color: 'bg-muted text-foreground' };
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
    setHiringLens('balanced');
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
      <div className="p-6 md:p-8 rounded-lg bg-card border border-border shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`px-2.5 py-1 rounded-md text-xs font-semibold tracking-wide ${finalRec.color}`}>
                {finalRec.label}
              </span>
              <span className="px-2.5 py-1 rounded-md bg-accent text-accent-foreground text-[11px] font-medium">
                {result.evaluation_mode === 'llm' ? 'Gemini AI Panel' : 'Document Signal Fallback'}
              </span>
              {result.evaluated_at && (
                <span className="text-xs text-muted-foreground">
                  {new Date(result.evaluated_at).toLocaleString()}
                </span>
              )}
            </div>

            <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">
              {result.candidate_profile.name}
            </h2>
            <p className="text-xs md:text-sm text-muted-foreground max-w-2xl">
              {result.final_decision?.summary}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end gap-4">
            <div className="flex items-center gap-5 px-5 py-3 rounded-lg bg-muted border border-border">
              <div>
                <div className="text-[11px] font-medium text-muted-foreground">Weighted Score</div>
                <div className="text-2xl font-bold text-foreground">
                  {overallScore}
                  <span className="text-xs font-normal text-muted-foreground"> / 100</span>
                </div>
              </div>
              <div className="h-8 w-px bg-border" />
              <div>
                <div className="text-[11px] font-medium text-muted-foreground">Confidence</div>
                <div className="text-2xl font-bold text-accent-foreground">{overallConf}%</div>
              </div>
              <div className="h-8 w-px bg-border" />
              <div>
                <div className="text-[11px] font-medium text-muted-foreground">Chapters</div>
                <div className="text-2xl font-bold text-foreground">
                  {(result.debate_rounds || []).length}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 no-print">
              <div className="inline-flex items-center p-1 bg-muted rounded-md border border-border text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setViewMode('tabbed')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded transition-all cursor-pointer ${
                    viewMode === 'tabbed' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  Tabbed
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('all')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded transition-all cursor-pointer ${
                    viewMode === 'all' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <LayoutList className="w-3.5 h-3.5" />
                  All Sections
                </button>
              </div>

              <button
                type="button"
                onClick={() => downloadEvaluationMarkdown(result)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border bg-card hover:bg-muted text-xs font-medium text-foreground cursor-pointer"
                title="Download Markdown Report"
              >
                <Download className="w-3.5 h-3.5" />
                <span>.MD</span>
              </button>

              <button
                type="button"
                onClick={() => downloadEvaluationJson(result)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border bg-card hover:bg-muted text-xs font-medium text-foreground cursor-pointer"
                title="Download JSON Data"
              >
                <Download className="w-3.5 h-3.5" />
                <span>.JSON</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border bg-card hover:bg-muted text-xs font-medium text-foreground cursor-pointer"
                title="Print or Save PDF"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>

              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-primary text-primary-foreground hover:brightness-95 text-xs font-medium cursor-pointer transition-colors"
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
          className="grid grid-cols-2 md:grid-cols-4 gap-1.5 p-1 rounded-lg bg-muted border border-border no-print"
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
                className={`flex items-center justify-center gap-2 py-2 px-3 rounded-md text-xs font-medium transition-all cursor-pointer ${
                  isActive
                    ? 'bg-card text-accent-foreground shadow-2xs border border-border'
                    : 'text-muted-foreground hover:text-foreground'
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
            <div className="flex items-center gap-2 pb-2 border-b border-border">
              <FileText className="w-5 h-5 text-accent-foreground" />
              <h3 className="text-lg font-semibold">1. Candidate Dossier & Extracted Evidence</h3>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="p-6 rounded-lg bg-card border border-border shadow-xs space-y-5">
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                  Parsed Identity
                </h4>
                <div className="text-base font-semibold text-foreground">
                  {result.candidate_profile.name}
                </div>
                {result.candidate_profile.email && (
                  <div className="text-xs text-muted-foreground mt-1">{result.candidate_profile.email}</div>
                )}
                {result.candidate_profile.phone && (
                  <div className="text-xs text-muted-foreground">{result.candidate_profile.phone}</div>
                )}
                {!result.candidate_profile.email && !result.candidate_profile.phone && (
                  <div className="text-xs text-muted-foreground mt-1">
                    No email or phone extracted from document text.
                  </div>
                )}
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2.5">
                  Detected Skills ({result.candidate_profile.skills.length})
                </h4>
                {result.candidate_profile.skills.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {result.candidate_profile.skills.map((skill, idx) => (
                      <span
                        key={skill.name + idx}
                        title={`Source: ${skill.source} | Proficiency: ${skill.proficiency}`}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium border ${
                          skill.source === 'both'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : skill.source === 'transcript'
                            ? 'bg-accent text-accent-foreground border-emerald-200'
                            : 'bg-muted text-foreground border-border'
                        }`}
                      >
                        {skill.name}
                        {skill.source === 'both' ? ' ✓' : ''}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    No standardized skills detected in the uploaded documents.
                  </p>
                )}
                <p className="text-[11px] text-muted-foreground mt-2.5">
                  Green (✓) = corroborated in both resume and interview transcript.
                </p>
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-1.5">
                  <GraduationCap className="w-3.5 h-3.5" />
                  Education
                </h4>
                {result.candidate_profile.education.length > 0 ? (
                  <ul className="space-y-2">
                    {result.candidate_profile.education.map((edu, idx) => (
                      <li key={idx} className="text-xs text-foreground">
                        <div className="font-medium">{edu.degree}</div>
                        <div className="text-muted-foreground">
                          {edu.institution} {edu.year ? `(${edu.year})` : ''}
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-muted-foreground">No formal degree line detected in resume.</p>
                )}
              </div>
            </div>

            <div className="lg:col-span-2 space-y-6">
              <div className="p-6 rounded-lg bg-card border border-border shadow-xs">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5" />
                  Parsed Experience
                </h4>
                {result.candidate_profile.experience.length > 0 ? (
                  <div className="space-y-3">
                    {result.candidate_profile.experience.map((exp, idx) => (
                      <div key={idx} className="p-4 rounded-md bg-muted/50 border border-border">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                          <span className="font-semibold text-sm text-foreground">{exp.role}</span>
                          {exp.duration && (
                            <span className="text-[11px] font-medium text-muted-foreground">{exp.duration}</span>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground mb-2">{exp.company}</div>
                        {exp.key_achievements.length > 0 && (
                          <ul className="space-y-1">
                            {exp.key_achievements.slice(0, 4).map((ach, j) => (
                              <li key={j} className="text-xs text-foreground/85 flex items-start gap-2">
                                <span className="w-1 h-1 rounded-full bg-primary mt-1.5 flex-shrink-0" />
                                <span>{ach}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    No structured experience section headers detected—evaluation relied on full-text resume and transcript analysis.
                  </p>
                )}
              </div>

              <div className="p-6 rounded-lg bg-card border border-border shadow-xs space-y-4">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Extracted Claims & Transcript Excerpts
                </h4>
                {result.candidate_profile.claims.length > 0 ? (
                  <div className="space-y-3">
                    {result.candidate_profile.claims.map((claim, idx) => (
                      <div key={idx} className="p-4 rounded-md bg-muted/40 border border-border">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-xs font-semibold text-foreground">{claim.claim}</span>
                          <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded bg-card border border-border text-muted-foreground">
                            {claim.source}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground italic">{claim.quote}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">No direct evidence quotes extracted.</p>
                )}

                {result.candidate_profile.transcript_highlights.length > 0 && (
                  <div className="pt-3 border-t border-border space-y-2.5">
                    <h5 className="text-xs font-semibold text-muted-foreground">Transcript Highlights</h5>
                    {result.candidate_profile.transcript_highlights.map((item, idx) => (
                      <div key={idx} className="p-3.5 rounded-md bg-muted/40 border border-border text-xs">
                        <div className="font-semibold text-foreground mb-1">{item.question}</div>
                        <p className="text-muted-foreground">{item.answer_summary}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {viewMode === 'tabbed' && (
            <div className="pt-2 flex justify-end no-print">
              <button
                type="button"
                onClick={() => setActiveTab('agents')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:brightness-95 cursor-pointer"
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
            <div className="flex items-center gap-2 pb-2 border-b border-border">
              <UserCheck className="w-5 h-5 text-accent-foreground" />
              <h3 className="text-lg font-semibold">2. 4 Independent Persona Evaluations</h3>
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
                  className={`p-4 rounded-lg text-left border transition-all cursor-pointer ${
                    selected
                      ? 'bg-card border-primary ring-2 ring-ring/20 shadow-xs'
                      : 'bg-card border-border hover:border-primary/40'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className={`w-8 h-8 rounded-md ${cfg.bg} ${cfg.color} flex items-center justify-center`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-lg font-bold text-foreground">{agent.score}</span>
                  </div>
                  <div className="text-xs font-semibold text-foreground truncate">{name}</div>
                  <div className="mt-1.5">
                    <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold ${rec.color}`}>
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
              <div className="p-6 md:p-8 rounded-lg bg-card border border-border shadow-xs space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-border">
                  <div className="flex items-center gap-4">
                    <div className={`w-11 h-11 rounded-lg ${cfg.bg} ${cfg.color} flex items-center justify-center`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-lg font-semibold text-foreground">{name}</h4>
                        <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${rec.color}`}>
                          {rec.label}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">{selectedAgent.role}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-6">
                    <div>
                      <span className="text-[11px] text-muted-foreground block">Score</span>
                      <span className="text-2xl font-bold text-foreground">{selectedAgent.score} / 100</span>
                    </div>
                    <div>
                      <span className="text-[11px] text-muted-foreground block">Confidence</span>
                      <span className="text-2xl font-bold text-accent-foreground">{confPct}%</span>
                    </div>
                  </div>
                </div>

                <div>
                  <h5 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                    Evaluator Rationale
                  </h5>
                  <p className="text-xs md:text-sm text-foreground/90 leading-relaxed bg-muted/50 p-4 rounded-md border border-border">
                    {selectedAgent.reasoning}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-md bg-emerald-50/70 border border-emerald-200">
                    <h5 className="text-xs font-semibold text-emerald-800 uppercase tracking-wider mb-2">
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

                  <div className="p-4 rounded-md bg-red-50/70 border border-red-200">
                    <h5 className="text-xs font-semibold text-destructive uppercase tracking-wider mb-2">
                      Flagged Risks & Gaps
                    </h5>
                    <ul className="space-y-2">
                      {(selectedAgent.red_flags || []).map((flag: string, i: number) => (
                        <li key={i} className="text-xs text-red-950 flex items-start gap-2">
                          <AlertTriangle className="w-3.5 h-3.5 text-destructive mt-0.5 flex-shrink-0" />
                          <span>{flag}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div>
                  <h5 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2.5">
                    Supporting Evidence Citations
                  </h5>
                  <div className="space-y-2.5">
                    {(selectedAgent.evidence || []).map((ev: any, i: number) => (
                      <div key={i} className="p-4 rounded-md bg-muted/40 border border-border">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                          Source: {ev.source}
                        </div>
                        <blockquote className="text-xs font-mono text-foreground italic border-l-2 border-primary pl-3 mb-1.5">
                          {ev.fact_or_quote}
                        </blockquote>
                        <p className="text-xs text-muted-foreground">{ev.relevance}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })()}

          {viewMode === 'tabbed' && (
            <div className="pt-2 flex items-center justify-between no-print">
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-border text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Candidate Dossier</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('debate')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:brightness-95 cursor-pointer"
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
              <div className="flex items-center gap-2 pb-2 border-b border-border">
                <Compass className="w-5 h-5 text-accent-foreground" />
                <h3 className="text-lg font-semibold">3. Hiring Decision Guide & Audio Briefing</h3>
              </div>
            )}

            <div className="p-6 md:p-8 rounded-lg bg-card border border-border shadow-xs space-y-6">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-border">
                <div className="space-y-1.5 max-w-2xl">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-accent-foreground">
                    Panel Counsel for Your Hiring Choice
                  </span>
                  <h4 className="text-lg md:text-xl font-bold text-foreground">
                    Should you employ {result.candidate_profile.name}?
                  </h4>
                  <p className="text-xs md:text-sm text-muted-foreground leading-relaxed">
                    {guidance?.bottom_line || result.final_decision?.summary}
                  </p>
                </div>

                <div className="p-4 rounded-md bg-muted border border-border min-w-[220px]">
                  <div className="text-[11px] font-medium text-muted-foreground mb-1">
                    {HIRING_LENSES[hiringLens].label} Verdict
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-2xl font-bold text-foreground">
                      {simulatedScore}
                      <span className="text-xs font-normal text-muted-foreground"> / 100</span>
                    </span>
                    <span className={`px-2.5 py-1 rounded text-[11px] font-semibold ${simulatedRec.color}`}>
                      {simulatedRec.label}
                    </span>
                  </div>
                </div>
              </div>

              {/* Interactive Hiring Priority Switcher */}
              <div className="space-y-2.5 no-print">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">
                    Test this decision against what matters most for this seat:
                  </span>
                  <span className="text-[11px] text-muted-foreground">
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
                        className={`px-3.5 py-2 rounded-md text-xs font-medium border text-left transition-all cursor-pointer ${
                          active
                            ? 'bg-primary text-primary-foreground border-primary shadow-2xs'
                            : 'bg-muted/60 text-foreground border-border hover:border-primary/40'
                        }`}
                      >
                        {HIRING_LENSES[key].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {guidance && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-5 rounded-md bg-emerald-50/70 border border-emerald-200 space-y-2.5">
                    <h5 className="text-xs font-semibold uppercase tracking-wider text-emerald-900 flex items-center gap-1.5">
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

                  <div className="p-5 rounded-md bg-red-50/70 border border-red-200 space-y-2.5">
                    <h5 className="text-xs font-semibold uppercase tracking-wider text-destructive flex items-center gap-1.5">
                      <ThumbsDown className="w-4 h-4 text-destructive" />
                      Pass or Hold Off If…
                    </h5>
                    <ul className="space-y-2">
                      {guidance.pass_if.map((item, idx) => (
                        <li key={idx} className="text-xs text-red-950 flex items-start gap-2">
                          <AlertTriangle className="w-3.5 h-3.5 text-destructive mt-0.5 flex-shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {guidance && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-5 rounded-md bg-muted/50 border border-border space-y-2.5">
                    <h5 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <ClipboardCheck className="w-4 h-4 text-accent-foreground" />
                      Verify Before Extending an Offer
                    </h5>
                    <ul className="space-y-2">
                      {guidance.conditions_before_offer.map((item, idx) => (
                        <li key={idx} className="text-xs text-foreground/85 flex items-start gap-2">
                          <span className="font-semibold text-accent-foreground">{idx + 1}.</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-5 rounded-md bg-muted/50 border border-border space-y-2.5">
                    <h5 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <CalendarClock className="w-4 h-4 text-accent-foreground" />
                      If You Hire Them: First 90 Days Plan
                    </h5>
                    <ul className="space-y-2">
                      {guidance.first_90_days_focus.map((item, idx) => (
                        <li key={idx} className="text-xs text-foreground/85 flex items-start gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-primary mt-1.5 flex-shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>

            {/* Voice Advisor Briefing Controller */}
            <div className="p-5 rounded-lg bg-secondary text-white border border-secondary flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-md bg-primary text-primary-foreground flex items-center justify-center">
                  {isLoadingAudio ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : isPlayingVoice ? (
                    <Radio className="w-5 h-5 animate-pulse" />
                  ) : (
                    <Volume2 className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <div className="text-sm font-semibold text-white flex items-center gap-2">
                    <span>Audio Decision Briefing</span>
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-white/10 text-white/90">
                      {elevenLabsEnabled ? 'ElevenLabs + Web Speech' : 'Web Speech API'}
                    </span>
                  </div>
                  <p className="text-xs text-white/75">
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
                  className="px-3 py-1.5 rounded-md bg-card border border-border text-xs font-medium text-foreground cursor-pointer"
                >
                  <option value={0.85}>0.85x</option>
                  <option value={1.0}>1.0x</option>
                  <option value={1.25}>1.25x</option>
                  <option value={1.5}>1.5x</option>
                </select>

                <button
                  type="button"
                  onClick={toggleVoicePlayback}
                  className="inline-flex items-center gap-2 px-4 py-1.5 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:brightness-95 cursor-pointer"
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
                    className="p-2 rounded-md bg-card border border-border hover:bg-muted text-foreground cursor-pointer"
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
                className={`px-3 py-1.5 rounded-md text-xs font-medium border cursor-pointer ${
                  activeRound === 'all'
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-card text-muted-foreground border-border hover:text-foreground'
                }`}
              >
                All Guidance
              </button>
              {(result.debate_rounds || []).map((round) => (
                <button
                  key={round.round_number}
                  type="button"
                  onClick={() => setActiveRound(round.round_number)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium border cursor-pointer ${
                    activeRound === round.round_number
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-card text-muted-foreground border-border hover:text-foreground'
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
                    <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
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
                            className={`p-5 rounded-lg bg-card border transition-all flex flex-col justify-between gap-3 ${
                              isSpeaking
                                ? 'border-primary ring-2 ring-ring/25 shadow-xs'
                                : 'border-border'
                            }`}
                          >
                            <div className="space-y-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5">
                                  <div className={`w-8 h-8 rounded-md ${cfg.bg} ${cfg.color} flex items-center justify-center`}>
                                    <Icon className="w-4 h-4" />
                                  </div>
                                  <div>
                                    <div className="text-xs font-semibold text-foreground">
                                      {msg.agent_name}
                                    </div>
                                    <span className="text-[10px] uppercase tracking-wider font-medium text-muted-foreground">
                                      {msg.target_agent || 'Advisor Counsel'}
                                    </span>
                                  </div>
                                </div>

                                {flatIndex >= 0 && (
                                  <button
                                    type="button"
                                    onClick={() => playDebateMessage(flatIndex)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-border hover:bg-muted text-[11px] font-medium text-foreground cursor-pointer no-print"
                                    aria-label={`Listen to ${msg.agent_name}`}
                                  >
                                    <Play className="w-3 h-3" />
                                    <span>Listen</span>
                                  </button>
                                )}
                              </div>

                              <p className="text-xs md:text-sm text-foreground/85 leading-relaxed">
                                {msg.content}
                              </p>
                            </div>

                            {msg.quote_cited && (
                              <blockquote className="text-[11px] font-mono text-muted-foreground bg-muted/50 border-l-2 border-primary pl-3 py-1.5 rounded-r">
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
              <div className="pt-2 flex items-center justify-between no-print">
                <button
                  type="button"
                  onClick={() => setActiveTab('agents')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-border text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>4-Agent Panel</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('decision')}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:brightness-95 cursor-pointer"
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
            <div className="flex items-center gap-2 pb-2 border-b border-border">
              <Award className="w-5 h-5 text-accent-foreground" />
              <h3 className="text-lg font-semibold">4. Final Adjudication & Follow-Ups</h3>
            </div>
          )}

          <div className="p-6 md:p-8 rounded-lg bg-card border border-border shadow-xs space-y-5">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <h4 className="text-lg font-semibold text-foreground">Weighted Adjudication Summary</h4>
              <span className={`px-3 py-1 rounded-md text-xs font-semibold ${finalRec.color}`}>
                {finalRec.label} • {overallScore}/100
              </span>
            </div>

            <p className="text-sm md:text-base text-foreground/90 leading-relaxed">
              {result.final_decision?.summary}
            </p>

            <div className="p-4 rounded-md bg-muted/50 border border-border">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Weighting Methodology (Non-Averaged)
              </div>
              <p className="text-xs md:text-sm text-muted-foreground leading-relaxed">
                {result.final_decision?.reasoning}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
              {agentList.map((agent: any, i: number) => {
                const cfg = getAgentConfig(agent.agent_name);
                const weight = result.final_decision?.agent_weights?.[agent.agent_name] ?? 0.25;
                return (
                  <div key={agent.agent_name + i} className={`p-4 rounded-md ${cfg.bg} border ${cfg.border}`}>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-semibold text-foreground truncate">{agent.agent_name}</span>
                      <span className="font-medium text-muted-foreground">{Math.round(weight * 100)}%</span>
                    </div>
                    <div className="text-2xl font-bold text-foreground">
                      {agent.score}
                      <span className="text-xs font-normal text-muted-foreground"> / 100</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-6 rounded-lg bg-card border border-emerald-200 shadow-xs">
              <h4 className="text-sm font-semibold text-emerald-800 flex items-center gap-2 mb-3">
                <CheckCircle2 className="w-4 h-4" />
                Validated Strengths
              </h4>
              <ul className="space-y-2.5">
                {(result.final_decision?.strengths || []).map((str, i) => (
                  <li key={i} className="text-xs md:text-sm text-foreground/85 flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-2 flex-shrink-0" />
                    <span>{str}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-6 rounded-lg bg-card border border-amber-200 shadow-xs">
              <h4 className="text-sm font-semibold text-amber-800 flex items-center gap-2 mb-3">
                <AlertTriangle className="w-4 h-4" />
                Identified Risks & Gaps
              </h4>
              <ul className="space-y-2.5">
                {(result.final_decision?.concerns || []).map((con, i) => (
                  <li key={i} className="text-xs md:text-sm text-foreground/85 flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-2 flex-shrink-0" />
                    <span>{con}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {(result.final_decision?.unresolved_disagreements || []).length > 0 && (
            <div className="p-6 rounded-lg bg-card border border-border shadow-xs space-y-3">
              <h4 className="text-sm font-semibold flex items-center gap-2 text-foreground">
                <HelpCircle className="w-4 h-4 text-accent-foreground" />
                Unresolved Panel Tension
              </h4>
              {(result.final_decision?.unresolved_disagreements || []).map((dis, i) => (
                <div key={i} className="p-4 rounded-md bg-accent/60 border border-emerald-200">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-semibold text-foreground">{dis.topic}</span>
                    <span className="text-[11px] font-medium px-2.5 py-0.5 rounded bg-card border border-emerald-200 text-accent-foreground">
                      {(dis.agents_involved || []).join(' vs ')}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">{dis.summary}</p>
                </div>
              ))}
            </div>
          )}

          {(result.follow_up_questions || []).length > 0 && (
            <div className="p-6 rounded-lg bg-card border border-border shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-accent-foreground" />
                    Recommended Next-Round Interview Questions
                  </h4>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Targeted probes derived from unverified claims, missing JD coverage, and Skeptic flags.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyFollowUps}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border text-xs font-medium hover:bg-muted cursor-pointer no-print"
                >
                  {copiedQuestions ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedQuestions ? 'Copied' : 'Copy All'}</span>
                </button>
              </div>
              <ol className="space-y-2.5 list-decimal list-inside">
                {(result.follow_up_questions || []).map((q, idx) => (
                  <li key={idx} className="p-3.5 rounded-md bg-muted/50 border border-border text-xs md:text-sm text-foreground">
                    {q}
                  </li>
                ))}
              </ol>
            </div>
          )}

          {viewMode === 'tabbed' && (
            <div className="pt-2 flex items-center justify-between no-print">
              <button
                type="button"
                onClick={() => setActiveTab('debate')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-border text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Decision Guide & Voice</span>
              </button>
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:brightness-95 cursor-pointer"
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
