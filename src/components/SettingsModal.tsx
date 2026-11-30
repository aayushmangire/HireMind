import { useState, useEffect } from 'react';
import { X, RotateCcw, Sliders, Key, Server, ShieldAlert } from 'lucide-react';
import { AgentWeights, WorkspaceSettings } from '../types/evaluation';
import { DEFAULT_AGENT_WEIGHTS, normalizeWeights } from '../services/settingsStorage';

interface SettingsModalProps {
  isOpen: boolean;
  initialSettings: WorkspaceSettings;
  onClose: () => void;
  onSave: (settings: WorkspaceSettings) => void;
}

const WEIGHT_LABELS: { key: keyof AgentWeights; label: string; hint: string }[] = [
  { key: 'Technical Evaluator', label: 'Technical Evaluator', hint: 'Domain depth & verification' },
  { key: 'Hiring Manager', label: 'Hiring Manager', hint: 'Role fit & execution ROI' },
  { key: 'HR & Culture Analyst', label: 'HR & Culture Analyst', hint: 'Communication & ownership' },
  { key: 'Skeptic Analyst', label: 'Skeptic Analyst', hint: 'Contradictions & risk flags' },
];

export default function SettingsModal({
  isOpen,
  initialSettings,
  onClose,
  onSave,
}: SettingsModalProps) {
  const [weights, setWeights] = useState<AgentWeights>(initialSettings.weights);
  const [nvidiaApiKey, setNvidiaApiKey] = useState(initialSettings.nvidiaApiKey);
  const [elevenLabsApiKey, setElevenLabsApiKey] = useState(initialSettings.elevenLabsApiKey);
  const [backendUrl, setBackendUrl] = useState(initialSettings.backendUrl);

  useEffect(() => {
    if (isOpen) {
      setWeights(initialSettings.weights);
      setNvidiaApiKey(initialSettings.nvidiaApiKey);
      setElevenLabsApiKey(initialSettings.elevenLabsApiKey);
      setBackendUrl(initialSettings.backendUrl);
    }
  }, [isOpen, initialSettings]);

  if (!isOpen) return null;

  const totalRaw = Object.values(weights).reduce((a, b) => a + b, 0);
  const normalized = normalizeWeights(weights);

  const handleWeightChange = (key: keyof AgentWeights, pctValue: number) => {
    setWeights((prev) => ({
      ...prev,
      [key]: Math.max(0, Math.min(100, pctValue)) / 100,
    }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      weights: normalized,
      nvidiaApiKey,
      elevenLabsApiKey,
      backendUrl,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="w-full max-w-xl rounded-3xl bg-white border border-black/10 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-5 border-b border-black/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-black text-white flex items-center justify-center">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h2 id="settings-modal-title" className="text-base font-bold text-[#111111]">
                Panel Weights & Provider Settings
              </h2>
              <p className="text-xs text-black/60">Customize adjudication weights and optional AI endpoints</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-2 rounded-full hover:bg-black/5 text-black/60 hover:text-black cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-6 overflow-y-auto">
          {/* Adjudication Weights */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#111111]">Adjudicator Panel Weights</h3>
                <p className="text-xs text-black/55">
                  Automatically normalized to 100% on save (current raw sum: {Math.round(totalRaw * 100)}%).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWeights({ ...DEFAULT_AGENT_WEIGHTS })}
                className="inline-flex items-center gap-1 text-xs font-semibold text-black/70 hover:text-black px-2.5 py-1.5 rounded-lg border border-black/10 hover:bg-black/5 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>

            <div className="space-y-3">
              {WEIGHT_LABELS.map((item) => {
                const pct = Math.round((weights[item.key] || 0) * 100);
                const normPct = Math.round((normalized[item.key] || 0) * 100);
                return (
                  <div key={item.key} className="p-3.5 rounded-2xl bg-zinc-50 border border-black/5 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <div>
                        <span className="font-semibold text-[#111111]">{item.label}</span>
                        <span className="text-black/50 ml-2">{item.hint}</span>
                      </div>
                      <span className="font-bold text-[#111111]">
                        {normPct}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={pct}
                      onChange={(e) => handleWeightChange(item.key, Number(e.target.value))}
                      aria-label={`${item.label} weight`}
                      className="w-full accent-black cursor-pointer"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Optional External Providers */}
          <div className="space-y-4 pt-4 border-t border-black/10">
            <div>
              <h3 className="text-sm font-bold text-[#111111]">Optional External LLM & Voice Providers</h3>
              <p className="text-xs text-black/55 mt-0.5">
                Stored in browser <code className="text-[11px] bg-black/5 px-1 rounded">sessionStorage</code> only for this tab session.
              </p>
            </div>

            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
              <ShieldAlert className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-600" />
              <span>
                Leave these blank to use the built-in document analyzer and browser Web Speech API voice debate. Keys entered here are never committed to source.
              </span>
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="backend-url-input" className="block text-xs font-semibold text-black/75 mb-1 flex items-center gap-1.5">
                  <Server className="w-3.5 h-3.5" />
                  Backend API URL (optional override)
                </label>
                <input
                  id="backend-url-input"
                  type="url"
                  value={backendUrl}
                  onChange={(e) => setBackendUrl(e.target.value)}
                  placeholder="https://hiremind-api.onrender.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-black/15 text-xs focus:outline-none focus:ring-2 focus:ring-black/20"
                />
              </div>

              <div>
                <label htmlFor="nvidia-key-input" className="block text-xs font-semibold text-black/75 mb-1 flex items-center gap-1.5">
                  <Key className="w-3.5 h-3.5" />
                  Gemini API Key Override (optional — server uses configured key by default)
                </label>
                <input
                  id="nvidia-key-input"
                  type="password"
                  value={nvidiaApiKey}
                  onChange={(e) => setNvidiaApiKey(e.target.value)}
                  placeholder="Optional Gemini key override"
                  autoComplete="off"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-black/15 text-xs focus:outline-none focus:ring-2 focus:ring-black/20"
                />
              </div>

              <div>
                <label htmlFor="elevenlabs-key-input" className="block text-xs font-semibold text-black/75 mb-1 flex items-center gap-1.5">
                  <Key className="w-3.5 h-3.5" />
                  ElevenLabs Voice Key (optional — defaults to Web Speech API)
                </label>
                <input
                  id="elevenlabs-key-input"
                  type="password"
                  value={elevenLabsApiKey}
                  onChange={(e) => setElevenLabsApiKey(e.target.value)}
                  placeholder="sk_..."
                  autoComplete="off"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-black/15 text-xs focus:outline-none focus:ring-2 focus:ring-black/20"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-black/10">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full border border-black/15 text-xs font-semibold text-black/70 hover:bg-black/5 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-full bg-black text-white text-xs font-semibold hover:bg-neutral-800 cursor-pointer"
            >
              Save Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
