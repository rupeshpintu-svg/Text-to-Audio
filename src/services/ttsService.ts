import { pcmBase64ToWavDataUrl } from '../utils/audioUtils';
import { EmotionAnalysisResult, VoiceName, TTSModelName } from '../types';

export interface TTSGenerateParams {
  mode: 'single' | 'dialogue';
  text?: string;
  voice?: VoiceName;
  emotion?: string;
  intensity?: string;
  cadence?: string;
  pitch?: string;
  direction?: string;
  documentaryStyle?: string;
  model?: TTSModelName;
  speakers?: Array<{ name: string; voice: VoiceName; role?: string }>;
  dialogueLines?: Array<{ speaker: string; text: string; emotion?: string }>;
  apiKey?: string;
}

export interface TTSGenerateResponse {
  success: boolean;
  audioDataUrl: string;
  duration: number;
  sampleRate: number;
  mimeType: string;
  model: TTSModelName;
  documentaryStyle?: string;
  effectivePrompt: string;
}

export interface ServerStatusResponse {
  status: string;
  engine: string;
  models: TTSModelName[];
  defaultModel: TTSModelName;
  hasServerKey: boolean;
}

/**
 * Checks server health and configuration
 */
export async function checkServerStatus(): Promise<ServerStatusResponse | null> {
  try {
    const res = await fetch('/api/health');
    if (res.ok) {
      const data = await res.json();
      return data;
    }
  } catch {
    // Ignore network errors in static preview
  }
  return null;
}

/**
 * Builds the effective parts and speechConfig for Gemini 3.8 TTS
 */
export function buildTTSConfig(params: TTSGenerateParams) {
  let parts: any[] = [];
  let speechConfig: any = {};
  let effectivePrompt = '';

  const modelToUse: TTSModelName =
    params.model ||
    (params.mode === 'dialogue' || params.documentaryStyle
      ? 'gemini-3.8-flash-tts'
      : 'gemini-3.8-flash-lite-tts');

  if (params.mode === 'dialogue' && params.dialogueLines && params.dialogueLines.length > 0) {
    const spk1 = params.speakers?.[0] || { name: 'Narrator', voice: 'Charon' as VoiceName };
    const spk2 = params.speakers?.[1] || { name: 'Observer', voice: 'Kore' as VoiceName };

    parts = params.dialogueLines.map((line) => {
      let lineStyle = line.emotion || '';
      if (!lineStyle && params.documentaryStyle) {
        lineStyle =
          line.speaker === spk1.name
            ? `${params.documentaryStyle}, cinematic documentary narrator`
            : 'Observant, thoughtful voice';
      }
      return {
        text: `${line.speaker}: ${line.text}`,
        speechMetadata: {
          speaker: line.speaker,
          style: lineStyle || 'Natural expressive speech',
        },
      };
    });

    speechConfig = {
      multiSpeakerVoiceConfig: {
        speakerVoiceConfigs: [
          {
            speaker: spk1.name,
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: spk1.voice },
            },
          },
          {
            speaker: spk2.name,
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: spk2.voice },
            },
          },
        ],
      },
    };

    effectivePrompt = `Gemini 3.8 TTS (${modelToUse}) [${spk1.name} & ${spk2.name}] | ${params.documentaryStyle || params.direction || 'Documentary dialogue'}`;
  } else {
    const text = params.text || '';
    let styleInstruction = '';

    if (params.documentaryStyle && params.documentaryStyle.trim().length > 0) {
      styleInstruction = params.documentaryStyle.trim();
      if (params.direction && params.direction.trim().length > 0) {
        styleInstruction += `. Stage cue: ${params.direction.trim()}`;
      }
    } else {
      const emotionalDirectives: string[] = [];
      if (params.emotion && params.emotion !== 'Neutral') {
        emotionalDirectives.push(
          `with ${(params.intensity || 'Moderate').toLowerCase()} ${params.emotion.toLowerCase()} emotion`
        );
      }
      if (params.cadence && params.cadence !== 'Natural') {
        emotionalDirectives.push(`at a ${params.cadence.toLowerCase()} pace`);
      }
      if (params.pitch && params.pitch !== 'Balanced') {
        emotionalDirectives.push(`with a ${params.pitch.toLowerCase()} tone`);
      }
      if (params.direction && params.direction.trim().length > 0) {
        emotionalDirectives.push(`(${params.direction.trim()})`);
      }
      styleInstruction = emotionalDirectives.join(', ') || 'Natural and clear delivery';
    }

    parts = [
      {
        text: text.trim(),
        speechMetadata: {
          style: styleInstruction,
        },
      },
    ];

    speechConfig = {
      voiceConfig: {
        prebuiltVoiceConfig: { voiceName: params.voice || 'Charon' },
      },
    };

    effectivePrompt = `Gemini 3.8 TTS (${modelToUse}) [Voice: ${params.voice || 'Charon'}] | ${styleInstruction}`;
  }

  return { parts, speechConfig, modelToUse, effectivePrompt };
}

/**
 * Direct browser call to Google Gemini 3.8 TTS API
 * Works on Vercel static deployments, Netlify, Cloud Run, etc.
 */
async function generateSpeechDirectly(
  params: TTSGenerateParams,
  parts: any[],
  speechConfig: any,
  modelToUse: TTSModelName,
  effectivePrompt: string
): Promise<TTSGenerateResponse> {
  const cleanKey = params.apiKey?.trim() || '';
  if (!cleanKey) {
    throw new Error('Please paste your Google Gemini API Key into the top input box.');
  }

  const sendRequest = async (m: string) => {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(
      cleanKey
    )}`;

    return fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts,
          },
        ],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig,
        },
      }),
    });
  };

  let res = await sendRequest(modelToUse);
  if (!res.ok && (res.status === 404 || res.status === 400)) {
    try {
      const errText = await res.clone().text();
      if (errText.includes('not found') || errText.includes('not supported') || res.status === 404) {
        const fallback = modelToUse === 'gemini-3.8-flash-tts' ? 'gemini-2.5-flash' : 'gemini-3.8-flash-tts';
        console.warn(`Model ${modelToUse} failed, trying fallback ${fallback}`);
        res = await sendRequest(fallback);
      }
    } catch {
      // ignore clone error
    }
  }

  if (!res.ok) {
    const errorText = await res.text();
    let errorMessage = `Gemini 3.8 TTS error ${res.status}`;
    try {
      const errJson = JSON.parse(errorText);
      errorMessage =
        errJson.error?.message || errJson.message || errJson.error || errorMessage;
    } catch {
      errorMessage = errorText || errorMessage;
    }
    throw new Error(errorMessage);
  }

  const result = await res.json();
  const rawBase64 =
    result?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData?.data)?.inlineData?.data;

  if (!rawBase64) {
    console.error('Gemini 3.8 TTS response without audio data:', result);
    throw new Error(
      'No audio returned from Gemini 3.8 TTS. Please try adjusting your phrasing or style parameters.'
    );
  }

  // Gemini 3.8 unary default is a complete WAV file with RIFF header; pcmBase64ToWavDataUrl checks this safely
  const audioDataUrl = pcmBase64ToWavDataUrl(rawBase64, 24000);
  const durationSeconds = +(window.atob(rawBase64).length / 48000).toFixed(2);

  return {
    success: true,
    audioDataUrl,
    duration: durationSeconds,
    sampleRate: 24000,
    mimeType: 'audio/wav',
    model: modelToUse,
    documentaryStyle: params.documentaryStyle,
    effectivePrompt,
  };
}

/**
 * Primary Speech Generator:
 * 1. Tries local/backend /api/tts/generate (full Gemini 3.8 TTS engine)
 * 2. If running on Vercel static deployment or backend returns non-JSON/404,
 *    seamlessly falls back to direct browser Gemini 3.8 API invocation!
 */
export async function generateSpeech(params: TTSGenerateParams): Promise<TTSGenerateResponse> {
  const { parts, speechConfig, modelToUse, effectivePrompt } = buildTTSConfig(params);

  try {
    const res = await fetch('/api/tts/generate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(params.apiKey ? { 'x-gemini-api-key': params.apiKey.trim() } : {}),
      },
      body: JSON.stringify({
        ...params,
        model: modelToUse,
      }),
    });

    const contentType = res.headers.get('content-type') || '';

    // If server responded with valid JSON
    if (contentType.includes('application/json')) {
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || `Server error (${res.status})`);
      }
      return data;
    }

    // Server returned HTML (e.g. Vercel 404 "The page could not be found")
    console.warn(
      `Backend returned non-JSON (${res.status}). Switching seamlessly to direct Gemini 3.8 TTS synthesis.`
    );
    return await generateSpeechDirectly(params, parts, speechConfig, modelToUse, effectivePrompt);
  } catch (err: any) {
    // If it was already a direct API error thrown above, re-throw
    if (
      err.message &&
      !err.message.includes('Unexpected token') &&
      !err.message.includes('fetch') &&
      !err.message.includes('Failed to fetch')
    ) {
      // Re-throw if already specific
    }

    // Attempt direct Gemini 3.8 API invocation
    try {
      return await generateSpeechDirectly(
        params,
        parts,
        speechConfig,
        modelToUse,
        effectivePrompt
      );
    } catch (directErr: any) {
      throw new Error(
        directErr.message || err.message || 'Failed to generate speech with Gemini 3.8 TTS.'
      );
    }
  }
}

/**
 * AI Directorial Emotion & Documentary Analysis
 * 1. Tries /api/tts/analyze-emotion
 * 2. Falls back to direct Gemini 3.8 Flash API
 */
export async function analyzeEmotion(
  text: string,
  apiKey?: string
): Promise<EmotionAnalysisResult> {
  const cleanKey = apiKey?.trim() || '';

  try {
    const res = await fetch('/api/tts/analyze-emotion', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(cleanKey ? { 'x-gemini-api-key': cleanKey } : {}),
      },
      body: JSON.stringify({ text, apiKey: cleanKey }),
    });

    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Failed to analyze emotional tone.');
      }
      return data.analysis;
    }

    // Fallback to direct Gemini 3.8 Flash call
    return await analyzeEmotionDirectly(text, cleanKey);
  } catch (err: any) {
    return await analyzeEmotionDirectly(text, cleanKey);
  }
}

async function analyzeEmotionDirectly(
  text: string,
  apiKey: string
): Promise<EmotionAnalysisResult> {
  if (!apiKey) {
    throw new Error('Please provide your Gemini API key to run direct emotion analysis.');
  }

  const prompt = `You are a world-class documentary director and voice coach for prestigious cinema (BBC Natural History, Ken Burns, Carl Sagan Cosmos, True Crime, National Geographic).
Analyze the following text and determine the ideal vocal delivery settings to evoke the perfect emotion and documentary atmosphere.

Text to analyze:
"${text}"

Respond with ONLY a raw JSON object matching this structure:
{
  "detectedEmotion": "e.g. Nature & Wildlife Awe, Cosmic & Deep Science, Historical Archival, True Crime & Dossier, Oceanic Abyss, Human Story & Memoir, Joy & Elation, Intimate Whisper",
  "isDocumentaryTone": true or false,
  "documentaryStyle": "e.g. BBC Planet Earth wildlife documentary narration, profound reverent awe, hushed whispers of wonder, unhurried cinematic pauses",
  "secondaryEmotion": "string (e.g. Poetic Wonder, Archival Solemnity)",
  "intensity": "one of: Subtle, Moderate, Expressive, Dramatic",
  "recommendedVoice": "one of: Charon, Kore, Fenrir, Zephyr, Puck",
  "voiceRationale": "string (brief explanation why this actor fits the piece)",
  "cadence": "one of: Documentary Gravitas, Hushed Wonder, Slow & Deliberate, Natural, Rapid & Animated, Hesitant & Breathless",
  "pitch": "one of: Warm & Resonant, Deep & Grounded, Submerged & Cinematic, Bright & Cheerful, Delicate & Soft, Balanced",
  "directorNotes": "string (specific actionable guidance for the voice actor: breathing, pacing pauses, emotional coloring)",
  "moodKeywords": ["3 to 5 aesthetic mood tags"]
}`;

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Gemini analysis error: ${errorText}`);
  }

  const result = await res.json();
  const rawContent = result?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawContent) {
    throw new Error('No analysis generated from Gemini.');
  }

  const cleanJson = rawContent
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();

  return JSON.parse(cleanJson);
}

