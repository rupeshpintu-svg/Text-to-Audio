export type VoiceName =
  | 'Charon'
  | 'Kore'
  | 'Fenrir'
  | 'Zephyr'
  | 'Puck'
  | 'Aoede'
  | 'Callirrhoe'
  | 'Autonoe'
  | 'Enceladus'
  | 'Iapetus'
  | 'Umbriel'
  | 'Algieba'
  | 'Despina'
  | 'Erinome'
  | 'Algenib'
  | 'Rasalgethi'
  | 'Laomedeia'
  | 'Achernar'
  | 'Alnilam'
  | 'Schedar'
  | 'Gacrux'
  | 'Pulcherrima'
  | 'Achird'
  | 'Zubenelgenubi'
  | 'Vindemiatrix'
  | 'Sadachbia'
  | 'Sadaltager'
  | 'Sulafat'
  | 'Leda'
  | 'Orus';

export type TTSModelName =
  | 'gemini-3.8-live'
  | 'gemini-3.8-flash-tts'
  | 'gemini-3.8-flash-lite-tts'
  | 'gemini-3.1-flash-tts'
  | 'gemini-2.5-flash-tts'
  | 'gemini-3-flash-live';

export interface TTSModelOption {
  id: TTSModelName;
  name: string;
  badge: string;
  description: string;
}

export const TTS_MODEL_OPTIONS: TTSModelOption[] = [
  {
    id: 'gemini-3.8-live',
    name: 'Gemini 3.8 Live',
    badge: 'Live',
    description: 'Ultra low-latency streaming & live natural vocal synthesis',
  },
  {
    id: 'gemini-3.8-flash-tts',
    name: 'Gemini 3.8 Flash TTS',
    badge: 'Studio',
    description: 'Studio-grade voice design & vocal cues (<breath>, |mhm|)',
  },
  {
    id: 'gemini-3.8-flash-lite-tts',
    name: 'Gemini 3.8 Flash Lite TTS',
    badge: 'Lite',
    description: 'High-efficiency fast documentary speech synthesis',
  },
  {
    id: 'gemini-3.1-flash-tts',
    name: 'Gemini 3.1 Flash TTS',
    badge: 'Natural',
    description: 'Balanced natural inflection & reliable narration',
  },
  {
    id: 'gemini-2.5-flash-tts',
    name: 'Gemini 2.5 Flash TTS',
    badge: 'Standard',
    description: 'Core versatile speech generation and multimodal audio',
  },
  {
    id: 'gemini-3-flash-live',
    name: 'Gemini 3 Flash Live',
    badge: 'Live',
    description: 'Dynamic live audio stream with real-time responsive pacing',
  },
];

export type EmotionIntensity = 'Subtle' | 'Moderate' | 'Expressive' | 'Dramatic';

export type CadenceOption =
  | 'Slow & Deliberate'
  | 'Natural'
  | 'Rapid & Animated'
  | 'Hesitant & Breathless'
  | 'Documentary Gravitas'
  | 'Hushed Wonder';

export type PitchOption =
  | 'Warm & Resonant'
  | 'Bright & Cheerful'
  | 'Deep & Grounded'
  | 'Delicate & Soft'
  | 'Balanced'
  | 'Submerged & Cinematic';

export type DocumentarySubgenre =
  | 'nature-attenborough'
  | 'cosmos-sagan'
  | 'history-kenburns'
  | 'true-crime'
  | 'intimate-memoir'
  | 'oceanic-abyss'
  | 'ancient-ruins';

export interface EmotionPreset {
  id: string;
  name: string;
  category: 'Documentary' | 'Positive' | 'Dramatic' | 'Calm' | 'Intense' | 'Character';
  icon: string;
  color: string;
  description: string;
  defaultIntensity: EmotionIntensity;
  defaultCadence: CadenceOption;
  defaultPitch: PitchOption;
  suggestedVoices: VoiceName[];
  directorNote: string;
  exampleSnippet: string;
  documentaryStyle?: string;
  modelRecommendation?: TTSModelName;
}

export interface VoiceInfo {
  name: VoiceName;
  gender: string;
  tone: string;
  description: string;
  specialty: string;
  avatarBg: string;
  tag: string;
  category?: 'Documentary' | 'Conversational' | 'Dynamic';
}

export interface DialogueSpeaker {
  id: string;
  name: string;
  voice: VoiceName;
  role?: string;
}

export interface DialogueLine {
  id: string;
  speaker: string;
  text: string;
  emotion?: string;
}

export interface GeneratedAudioItem {
  id: string;
  timestamp: number;
  text: string;
  audioDataUrl: string;
  duration: number;
  voice: VoiceName;
  emotion: string;
  intensity: EmotionIntensity;
  cadence: CadenceOption;
  pitch: PitchOption;
  effectivePrompt: string;
  mode: 'single' | 'dialogue';
  model: TTSModelName;
  documentaryStyle?: string;
  dialogueLines?: DialogueLine[];
}

export interface EmotionAnalysisResult {
  detectedEmotion: string;
  secondaryEmotion?: string;
  intensity: EmotionIntensity;
  recommendedVoice: VoiceName;
  voiceRationale: string;
  cadence: CadenceOption;
  pitch: PitchOption;
  directorNotes: string;
  moodKeywords: string[];
  isDocumentaryTone?: boolean;
  documentaryStyle?: string;
}

