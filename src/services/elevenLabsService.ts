import { loadWorkspaceSettings } from './settingsStorage';

/**
 * ElevenLabs High-Fidelity Voice Synthesis Service for HireMind AI Personas.
 * Falls back cleanly to Web Speech API when no API key is configured.
 */

export interface PersonaVoiceConfig {
  voiceId: string;
  name: string;
  gender: 'female' | 'male';
  style: string;
  stability: number;
  similarity_boost: number;
}

export const PERSONA_VOICES: Record<string, PersonaVoiceConfig> = {
  'Technical Evaluator': {
    voiceId: 'JBFqnCBsd6RMkjVDRZzb',
    name: 'George',
    gender: 'male',
    style: 'Deep Analytical & Resonant',
    stability: 0.55,
    similarity_boost: 0.80,
  },
  'HR & Culture Analyst': {
    voiceId: 'EXAVITQu4vr4xnSDxMaL',
    name: 'Sarah',
    gender: 'female',
    style: 'Warm, Reassuring & Empathetic',
    stability: 0.50,
    similarity_boost: 0.75,
  },
  'Hiring Manager': {
    voiceId: 'N2lVS1w4EtoT3dr4eOWO',
    name: 'Callum',
    gender: 'male',
    style: 'Assertive, Executive & Crisp',
    stability: 0.50,
    similarity_boost: 0.75,
  },
  'Skeptic Analyst': {
    voiceId: 'Xb7hH8MSUJpSbSDYk0k2',
    name: 'Alice',
    gender: 'female',
    style: 'Sharp, Incisive & Probing',
    stability: 0.60,
    similarity_boost: 0.85,
  },
};

const audioCache = new Map<string, string>();

export function hasElevenLabsKey(overrideKey?: string): boolean {
  const key =
    overrideKey?.trim() ||
    loadWorkspaceSettings().elevenLabsApiKey ||
    (import.meta.env.VITE_ELEVENLABS_API_KEY as string | undefined) ||
    '';
  return Boolean(key.trim());
}

/**
 * Synthesizes speech using ElevenLabs API and returns a playable Blob URL.
 * Throws if no API key is configured so caller can use Web Speech API fallback.
 */
export async function synthesizeElevenLabsSpeech(
  text: string,
  agentName: string,
  overrideKey?: string
): Promise<string> {
  const apiKey =
    overrideKey?.trim() ||
    loadWorkspaceSettings().elevenLabsApiKey ||
    (import.meta.env.VITE_ELEVENLABS_API_KEY as string | undefined) ||
    '';

  if (!apiKey) {
    throw new Error('ElevenLabs API key not configured; using Web Speech API.');
  }

  const persona = PERSONA_VOICES[agentName] || PERSONA_VOICES['Technical Evaluator'];
  const cacheKey = `${persona.voiceId}_${text.slice(0, 120)}`;

  if (audioCache.has(cacheKey)) {
    return audioCache.get(cacheKey)!;
  }

  const response = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${persona.voiceId}`,
    {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text,
        model_id: 'eleven_multilingual_v2',
        voice_settings: {
          stability: persona.stability,
          similarity_boost: persona.similarity_boost,
        },
      }),
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`ElevenLabs TTS failed (${response.status}): ${errorText}`);
  }

  const blob = await response.blob();
  const audioUrl = URL.createObjectURL(blob);
  audioCache.set(cacheKey, audioUrl);
  return audioUrl;
}
