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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="w-full max-w-xl rounded-lg bg-card border border-border shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-primary text-primary-foreground flex items-center justify-center">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h2 id="settings-modal-title" className="text-base font-semibold text-foreground">
                Panel Weights & Provider Settings
              </h2>
              <p className="text-xs text-muted-foreground">Customize adjudication weights and optional AI endpoints</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-6 overflow-y-auto">
          {/* Adjudication Weights */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Adjudicator Panel Weights</h3>
                <p className="text-xs text-muted-foreground">
                  Automatically normalized to 100% on save (current raw sum: {Math.round(totalRaw * 100)}%).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWeights({ ...DEFAULT_AGENT_WEIGHTS })}
                className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground px-2.5 py-1.5 rounded-md border border-border hover:bg-muted cursor-pointer"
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
                  <div key={item.key} className="p-3.5 rounded-md bg-muted/60 border border-border space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <div>
                        <span className="font-semibold text-foreground">{item.label}</span>
                        <span className="text-muted-foreground ml-2">{item.hint}</span>
                      </div>
                      <span className="font-semibold text-accent-foreground">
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
                      className="w-full accent-primary cursor-pointer"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Optional External Providers */}
          <div className="space-y-4 pt-4 border-t border-border">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Optional External LLM & Voice Overrides</h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Stored in browser <code className="text-[11px] bg-muted px-1 rounded">sessionStorage</code> only for this tab session.
              </p>
            </div>

            <div className="p-3 rounded-md bg-accent border border-emerald-200 flex items-start gap-2.5 text-xs text-accent-foreground">
              <ShieldAlert className="w-4 h-4 flex-shrink-0 mt-0.5 text-accent-foreground" />
              <span>
                Leave these blank to use the deployed Gemini backend and browser Web Speech API voice briefing. Keys entered here are never committed to source.
              </span>
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="backend-url-input" className="block text-xs font-medium text-foreground mb-1 flex items-center gap-1.5">
                  <Server className="w-3.5 h-3.5 text-muted-foreground" />
                  Backend API URL (optional override)
                </label>
                <input
                  id="backend-url-input"
                  type="url"
                  value={backendUrl}
                  onChange={(e) => setBackendUrl(e.target.value)}
                  placeholder="https://hiremind-api.onrender.com"
                  className="w-full px-3 py-2 rounded-md border border-input bg-card text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              <div>
                <label htmlFor="nvidia-key-input" className="block text-xs font-medium text-foreground mb-1 flex items-center gap-1.5">
                  <Key className="w-3.5 h-3.5 text-muted-foreground" />
                  Gemini API Key Override (optional — server uses configured key by default)
                </label>
                <input
                  id="nvidia-key-input"
                  type="password"
                  value={nvidiaApiKey}
                  onChange={(e) => setNvidiaApiKey(e.target.value)}
                  placeholder="Optional Gemini key override"
                  autoComplete="off"
                  className="w-full px-3 py-2 rounded-md border border-input bg-card text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              <div>
                <label htmlFor="elevenlabs-key-input" className="block text-xs font-medium text-foreground mb-1 flex items-center gap-1.5">
                  <Key className="w-3.5 h-3.5 text-muted-foreground" />
                  ElevenLabs Voice Key (optional — defaults to Web Speech API)
                </label>
                <input
                  id="elevenlabs-key-input"
                  type="password"
                  value={elevenLabsApiKey}
                  onChange={(e) => setElevenLabsApiKey(e.target.value)}
                  placeholder="sk_..."
                  autoComplete="off"
                  className="w-full px-3 py-2 rounded-md border border-input bg-card text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-md border border-border text-xs font-medium text-muted-foreground hover:bg-muted cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:brightness-95 cursor-pointer"
            >
              Save Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
