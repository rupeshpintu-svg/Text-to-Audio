import React, { useState, useEffect } from 'react';
import {
  Mic,
  Sparkles,
  Users,
  Send,
  Loader2,
  AlertCircle,
  BookOpen,
  Volume2,
  Sliders,
  Check,
  ChevronDown,
  RefreshCw,
  Layers,
  Key,
  Eye,
  EyeOff,
  ExternalLink,
  X,
  Film,
  Trash2,
  Headphones,
  Cpu,
} from 'lucide-react';
import {
  VoiceName,
  TTSModelName,
  TTS_MODEL_OPTIONS,
  EmotionIntensity,
  CadenceOption,
  PitchOption,
  EmotionPreset,
  DialogueSpeaker,
  DialogueLine,
  GeneratedAudioItem,
  EmotionAnalysisResult,
} from './types';
import { VOICES, EMOTION_PRESETS, SAMPLE_TEXTS, SAMPLE_DIALOGUES } from './data/presets';
import { VoiceSelector } from './components/VoiceSelector';
import { EmotionDirector } from './components/EmotionDirector';
import { DialogueEditor } from './components/DialogueEditor';
import { AudioPlayer } from './components/AudioPlayer';
import { AudioHistory } from './components/AudioHistory';
import { generateSpeech, checkServerStatus, TTSGenerateParams } from './services/ttsService';

export default function App() {
  const [mode, setMode] = useState<'single' | 'dialogue'>('single');
  const [mobileTab, setMobileTab] = useState<'script' | 'studio'>('script');

  // Gemini 3.8 TTS model selection
  const [selectedModel, setSelectedModel] = useState<TTSModelName>('gemini-3.8-flash-tts');
  const [hasServerKey, setHasServerKey] = useState<boolean>(false);

  // Single speaker state (defaults to Nature Documentary style)
  const [text, setText] = useState(SAMPLE_TEXTS[0].text);
  const [voice, setVoice] = useState<VoiceName>('Charon');
  const [selectedPresetId, setSelectedPresetId] = useState<string>('doc-nature');
  const [intensity, setIntensity] = useState<EmotionIntensity>('Dramatic');
  const [cadence, setCadence] = useState<CadenceOption>('Hushed Wonder');
  const [pitch, setPitch] = useState<PitchOption>('Warm & Resonant');
  const [customDirection, setCustomDirection] = useState(
    'Hushed reverence, contemplative cadence observing nature in sacred stillness'
  );
  const [documentaryStyle, setDocumentaryStyle] = useState<string>(
    'BBC Planet Earth wildlife documentary narration, profound reverent awe, hushed whispers of wonder, unhurried cinematic pauses'
  );

  // Dialogue mode state (defaults to documentary expedition dialogue)
  const [dialogueSpeakers, setDialogueSpeakers] = useState<DialogueSpeaker[]>([
    { id: '1', name: 'Narrator', voice: 'Charon', role: 'Documentary Narrator' },
    { id: '2', name: 'Dr. Evans', voice: 'Kore', role: 'Field Biologist' },
  ]);
  const [dialogueLines, setDialogueLines] = useState<DialogueLine[]>(SAMPLE_DIALOGUES[0].lines);
  const [sceneDirection, setSceneDirection] = useState(SAMPLE_DIALOGUES[0].direction);

  // Audio generation state
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeItem, setActiveItem] = useState<GeneratedAudioItem | null>(null);
  const [history, setHistory] = useState<GeneratedAudioItem[]>([]);

  // User-provided pasted Gemini API Key
  const [apiKey, setApiKey] = useState<string>(() => {
    try {
      return localStorage.getItem('expressvoice_gemini_api_key') || '';
    } catch {
      return '';
    }
  });
  const [showApiKey, setShowApiKey] = useState(false);

  // Check backend server status & API key configuration on load
  useEffect(() => {
    checkServerStatus().then((status) => {
      if (status?.hasServerKey) {
        setHasServerKey(true);
      }
    });
  }, []);

  const handleApiKeyChange = (val: string) => {
    setApiKey(val);
    try {
      localStorage.setItem('expressvoice_gemini_api_key', val);
    } catch {
      // ignore
    }
  };

  const handleClearApiKey = () => {
    setApiKey('');
    try {
      localStorage.removeItem('expressvoice_gemini_api_key');
    } catch {
      // ignore
    }
  };

  // Handle Preset Selection
  const handleSelectPreset = (preset: EmotionPreset) => {
    setSelectedPresetId(preset.id);
    setIntensity(preset.defaultIntensity);
    setCadence(preset.defaultCadence);
    setPitch(preset.defaultPitch);
    setCustomDirection(preset.directorNote);
    if (preset.documentaryStyle) {
      setDocumentaryStyle(preset.documentaryStyle);
    }
    if (preset.modelRecommendation) {
      setSelectedModel(preset.modelRecommendation);
    }
    if (preset.suggestedVoices.length > 0 && !preset.suggestedVoices.includes(voice)) {
      setVoice(preset.suggestedVoices[0]);
    }
  };

  // Insert acoustic tag (<breath>, <pause>, |mhm|) into the script text
  const handleInsertTag = (tag: string) => {
    setText((prev) => {
      if (!prev) return tag;
      return `${prev} ${tag}`;
    });
  };

  // Handle AI analysis result applied
  const handleApplyAnalysis = (analysis: EmotionAnalysisResult) => {
    setVoice(analysis.recommendedVoice);
    setIntensity(analysis.intensity);
    setCadence(analysis.cadence);
    setPitch(analysis.pitch);
    setCustomDirection(analysis.directorNotes);
    if (analysis.documentaryStyle) {
      setDocumentaryStyle(analysis.documentaryStyle);
    }

    // Try matching preset
    const match = EMOTION_PRESETS.find(
      (p) =>
        p.name.toLowerCase().includes(analysis.detectedEmotion.toLowerCase()) ||
        analysis.detectedEmotion.toLowerCase().includes(p.id)
    );
    if (match) {
      setSelectedPresetId(match.id);
    }
  };

  // Handle Quick Sample Text change
  const handleLoadSample = (sample: (typeof SAMPLE_TEXTS)[0]) => {
    setText(sample.text);
    const preset = EMOTION_PRESETS.find((p) => p.id === sample.presetId);
    if (preset) {
      handleSelectPreset(preset);
    }
  };

  // Main synthesis function
  const handleGenerate = async () => {
    setErrorMessage(null);

    // If no server key and no pasted key
    if (!hasServerKey && !apiKey.trim()) {
      setErrorMessage(
        'Please provide your Google Gemini API Key in the top input box to generate audio.'
      );
      document.getElementById('gemini-api-key-input')?.focus();
      return;
    }

    if (mode === 'single' && (!text || text.trim().length === 0)) {
      setErrorMessage('Please enter text to synthesize.');
      return;
    }

    if (mode === 'dialogue' && dialogueLines.every((l) => !l.text.trim())) {
      setErrorMessage('Please enter dialogue script lines.');
      return;
    }

    setIsGenerating(true);

    try {
      const currentPreset = EMOTION_PRESETS.find((p) => p.id === selectedPresetId);
      const emotionName = currentPreset ? currentPreset.name : 'Documentary Awe';

      const payload: TTSGenerateParams =
        mode === 'single'
          ? {
              mode: 'single',
              text: text.trim(),
              voice,
              emotion: emotionName,
              intensity,
              cadence,
              pitch,
              direction: customDirection,
              documentaryStyle,
              model: selectedModel,
              apiKey: apiKey.trim(),
            }
          : {
              mode: 'dialogue',
              speakers: dialogueSpeakers,
              dialogueLines,
              direction: sceneDirection,
              documentaryStyle,
              model: 'gemini-3.8-flash-tts',
              apiKey: apiKey.trim(),
            };

      const data = await generateSpeech(payload);

      const newItem: GeneratedAudioItem = {
        id: `take-${Date.now()}`,
        timestamp: Date.now(),
        text:
          mode === 'single'
            ? text.trim()
            : dialogueLines.map((l) => `${l.speaker}: ${l.text}`).join(' | '),
        audioDataUrl: data.audioDataUrl,
        duration: data.duration,
        voice: mode === 'single' ? voice : dialogueSpeakers[0]?.voice || 'Charon',
        emotion: mode === 'single' ? emotionName : 'Scene Dialogue',
        intensity,
        cadence,
        pitch,
        effectivePrompt: data.effectivePrompt,
        mode,
        model: data.model || selectedModel,
        documentaryStyle: data.documentaryStyle || documentaryStyle,
        dialogueLines: mode === 'dialogue' ? dialogueLines : undefined,
      };

      setActiveItem(newItem);
      setHistory((prev) => [newItem, ...prev]);

      // Switch to studio tab on mobile so the user immediately sees and hears the take
      setMobileTab('studio');
    } catch (err: any) {
      console.error('Gemini 3.8 TTS Synthesis error:', err);
      setErrorMessage(
        err.message || 'An unexpected error occurred during synthesis. Please retry.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  // Preview voice timbre with a brief phrase
  const handlePreviewVoice = async (previewVoice: VoiceName) => {
    if (!hasServerKey && !apiKey.trim()) {
      setErrorMessage(
        'Please enter your Google Gemini API Key in the top input box to preview voices.'
      );
      document.getElementById('gemini-api-key-input')?.focus();
      return;
    }

    try {
      const data = await generateSpeech({
        mode: 'single',
        text: `Hello, I am ${previewVoice}. Ready to bring documentary cinema and emotional stories to life.`,
        voice: previewVoice,
        emotion: 'Documentary Gravitas',
        intensity: 'Moderate',
        cadence: 'Documentary Gravitas',
        pitch: 'Warm & Resonant',
        documentaryStyle: 'Cinematic documentary narrator, warm presence, crisp enunciation',
        model: selectedModel,
        apiKey: apiKey.trim(),
      });

      if (data.audioDataUrl) {
        const audio = new Audio(data.audioDataUrl);
        audio.play();
      }
    } catch (e: any) {
      console.error('Voice preview error:', e);
      setErrorMessage(e?.message || 'Failed to preview voice.');
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a1a] text-slate-100 flex flex-col font-sans relative overflow-x-hidden selection:bg-indigo-500/30 selection:text-indigo-200">
      {/* Ambient background glows for Frosted Glass refraction */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] rounded-full bg-indigo-600/15 blur-[120px]" />
        <div className="absolute top-[25%] right-[-10%] w-[500px] h-[500px] rounded-full bg-purple-600/15 blur-[120px]" />
        <div className="absolute bottom-[-10%] left-[30%] w-[600px] h-[600px] rounded-full bg-rose-600/10 blur-[140px]" />
      </div>

      {/* Top Navigation Bar */}
      <header className="border-b border-white/10 bg-[#0a0a1a]/80 backdrop-blur-xl sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 sm:py-0 sm:h-16 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center justify-between sm:justify-start gap-3 w-full sm:w-auto">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-rose-500 text-white flex items-center justify-center shadow-lg shadow-indigo-950/50 shrink-0">
                <Film className="w-5 h-5 stroke-[2.2]" />
              </div>
              <div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h1 className="text-base font-bold text-white tracking-tight leading-none">
                    ExpressVoice AI
                  </h1>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-gradient-to-r from-indigo-500/30 to-rose-500/30 text-indigo-200 border border-indigo-400/30 font-semibold">
                    Gemini 3.8 TTS
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5 font-medium line-clamp-1">
                  Cinema Documentary Emotion & Voice Synthesis Studio
                </p>
              </div>
            </div>

            {/* Mobile quick status indicator */}
            <div className="sm:hidden">
              <span
                className={`w-2.5 h-2.5 rounded-full inline-block ${
                  apiKey.trim() || hasServerKey ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                }`}
                title={apiKey.trim() || hasServerKey ? 'Engine Connected' : 'Key Required'}
              />
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto">
            {/* Desktop Engine Status Pill */}
            <div
              className={`hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border ${
                apiKey.trim() || hasServerKey
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                  : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  apiKey.trim() || hasServerKey ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                }`}
              />
              <span>
                {apiKey.trim()
                  ? 'Pasted Key Active'
                  : hasServerKey
                  ? 'Gemini 3.8 Ready'
                  : 'API Key Optional'}
              </span>
            </div>

            {/* Mode Switcher */}
            <div className="w-full sm:w-auto bg-white/5 border border-white/10 p-1 rounded-xl flex items-center gap-1 text-xs font-medium backdrop-blur-md justify-stretch">
              <button
                id="mode-single-btn"
                type="button"
                onClick={() => setMode('single')}
                className={`flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg transition-all cursor-pointer min-h-[36px] ${
                  mode === 'single'
                    ? 'bg-gradient-to-r from-indigo-600 to-rose-600 text-white shadow-md font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
                <span>Narrator</span>
              </button>

              <button
                id="mode-dialogue-btn"
                type="button"
                onClick={() => setMode('dialogue')}
                className={`flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg transition-all cursor-pointer min-h-[36px] ${
                  mode === 'dialogue'
                    ? 'bg-gradient-to-r from-indigo-600 to-rose-600 text-white shadow-md font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Dual Dialogue</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Sticky Top Bar: Direct Gemini API Key Input / Server Key Status */}
      <div className="border-b border-white/10 bg-[#0c0c22]/90 backdrop-blur-xl sticky top-[69px] sm:top-16 z-20 px-3 sm:px-6 py-2 shadow-lg shadow-black/20">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-200 shrink-0">
            <div className="w-6 h-6 rounded-lg bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shadow-xs">
              <Key className="w-3 h-3" />
            </div>
            <span className="tracking-wide text-white font-medium hidden sm:inline">
              Gemini 3.8 Engine:
            </span>
            {hasServerKey && !apiKey.trim() ? (
              <span className="text-[10px] text-emerald-300 font-medium px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Server Key Connected
              </span>
            ) : apiKey.trim() ? (
              <span className="text-[10px] text-emerald-300 font-medium px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Custom Key Active
              </span>
            ) : (
              <span className="text-[10px] text-amber-300 font-medium px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30">
                Paste Key to Synthesize
              </span>
            )}
          </div>

          {/* Pasteable Input Box */}
          <div className="flex-1 max-w-xl relative flex items-center">
            <input
              id="gemini-api-key-input"
              type={showApiKey ? 'text' : 'password'}
              value={apiKey}
              onChange={(e) => handleApiKeyChange(e.target.value)}
              placeholder={
                hasServerKey
                  ? 'Cloud Gemini key active (optional: paste custom API key to override)'
                  : 'Paste your Google Gemini API Key here (e.g. AIzaSy...)'
              }
              className={`w-full text-xs font-mono bg-black/40 border rounded-xl py-2 pl-3 pr-20 text-slate-100 placeholder-slate-500 focus:outline-none transition-all min-h-[38px] ${
                apiKey.trim() || hasServerKey
                  ? 'border-emerald-500/40 focus:border-emerald-400 focus:ring-1 focus:ring-emerald-500/30'
                  : 'border-amber-500/50 focus:border-indigo-400 focus:ring-1 focus:ring-indigo-500/30 shadow-[0_0_12px_rgba(245,158,11,0.15)]'
              }`}
            />
            <div className="absolute right-2 flex items-center gap-1.5 text-slate-400">
              {apiKey && (
                <button
                  type="button"
                  onClick={handleClearApiKey}
                  title="Clear custom API Key"
                  className="p-1 hover:text-white transition-colors cursor-pointer rounded hover:bg-white/10"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowApiKey(!showApiKey)}
                title={showApiKey ? 'Hide API key' : 'Show API key'}
                className="p-1 hover:text-white transition-colors cursor-pointer rounded hover:bg-white/10"
              >
                {showApiKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {/* Quick link to Google AI Studio */}
          <div className="flex items-center gap-2 justify-end shrink-0">
            <a
              href="https://aistudio.google.com/app/apikey"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1 text-[11px] text-indigo-400 hover:text-indigo-300 transition-colors font-medium hover:underline py-1"
            >
              <span>Get key at Google AI Studio</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </div>

      {/* Mobile Segmented View Switcher: Script & Emotion vs Studio & Effects */}
      <div className="lg:hidden max-w-7xl mx-auto w-full px-3 pt-3 pb-1">
        <div className="grid grid-cols-2 p-1 bg-white/5 border border-white/10 rounded-2xl backdrop-blur-xl">
          <button
            type="button"
            onClick={() => setMobileTab('script')}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer min-h-[44px] ${
              mobileTab === 'script'
                ? 'bg-gradient-to-r from-indigo-600 to-rose-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Mic className="w-4 h-4" />
            <span>Script & Emotion</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('studio')}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer min-h-[44px] relative ${
              mobileTab === 'studio'
                ? 'bg-gradient-to-r from-indigo-600 to-rose-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Headphones className="w-4 h-4" />
            <span>Studio & Effects</span>
            {activeItem && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse ml-0.5" />
            )}
          </button>
        </div>
      </div>

      {/* Main Container */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
        {/* Left Column: Script & Emotional Controls (7 cols on desktop, tab-switched on mobile) */}
        <section
          className={`lg:col-span-7 space-y-6 ${
            mobileTab === 'script' ? 'block' : 'hidden lg:block'
          }`}
        >
          {/* Error Banner */}
          {errorMessage && (
            <div className="bg-rose-950/50 backdrop-blur-md border border-rose-500/30 rounded-2xl p-4 text-xs text-rose-200 flex items-start gap-2.5 shadow-lg">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div className="flex-1">
                <span className="font-semibold text-rose-300">Synthesis Error: </span>
                <span>{errorMessage}</span>
              </div>
            </div>
          )}

          {mode === 'single' ? (
            /* Single Speaker Workspace */
            <div className="space-y-6">
              {/* Text Input Card with Model Selector, Clear Button & Excerpts */}
              <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-4 sm:p-6 shadow-xl space-y-4">
                {/* Header Row: Title & Action Controls */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="speech-input-text"
                      className="text-xs font-semibold uppercase tracking-widest text-slate-200"
                    >
                      Documentary Script & Narration
                    </label>
                  </div>

                  {/* Narration Actions: Clear Button & Excerpts */}
                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Clear Button */}
                    <button
                      id="clear-script-btn"
                      type="button"
                      onClick={() => setText('')}
                      disabled={!text}
                      className="flex items-center gap-1.5 text-xs text-slate-300 hover:text-rose-400 disabled:opacity-40 disabled:hover:text-slate-400 transition-colors px-2.5 py-1.5 rounded-xl border border-white/10 hover:border-rose-500/40 bg-white/5 cursor-pointer disabled:cursor-not-allowed min-h-[34px]"
                      title="Clear narration script"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-slate-400 hover:text-rose-400" />
                      <span>Clear</span>
                    </button>

                    <div className="flex items-center gap-1.5">
                      <select
                        onChange={(e) => {
                          const sample = SAMPLE_TEXTS.find((s) => s.title === e.target.value);
                          if (sample) handleLoadSample(sample);
                        }}
                        defaultValue=""
                        className="text-xs bg-black/40 border border-white/10 rounded-xl px-2.5 py-1.5 text-slate-200 hover:bg-white/10 cursor-pointer focus:outline-none focus:border-indigo-500/50 min-h-[34px]"
                      >
                        <option value="" disabled className="bg-slate-900 text-white">
                          Sample Excerpts...
                        </option>
                        {SAMPLE_TEXTS.map((s) => (
                          <option key={s.title} value={s.title} className="bg-slate-900 text-white">
                            {s.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Neat & Clean Gemini Model Selector Dropdown */}
                <div className="bg-black/30 border border-white/10 rounded-2xl p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="w-8 h-8 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shadow-sm">
                      <Cpu className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-white">Gemini Voice Model:</span>
                        <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                          {TTS_MODEL_OPTIONS.find((m) => m.id === selectedModel)?.badge || 'Active'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {TTS_MODEL_OPTIONS.find((m) => m.id === selectedModel)?.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <select
                      id="gemini-model-selector"
                      value={selectedModel}
                      onChange={(e) => setSelectedModel(e.target.value as TTSModelName)}
                      className="w-full sm:w-64 text-xs font-semibold bg-black/70 border border-indigo-500/40 hover:border-indigo-400 text-slate-100 rounded-xl px-3 py-2 cursor-pointer focus:outline-none focus:ring-1 focus:ring-indigo-500/50 transition-all shadow-inner"
                      title="Select Gemini Voice Model for synthesis"
                    >
                      {TTS_MODEL_OPTIONS.map((m) => (
                        <option key={m.id} value={m.id} className="bg-slate-950 text-white py-1">
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="relative">
                  <textarea
                    id="speech-input-text"
                    rows={4}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Enter any text you want spoken with genuine documentary emotion (supports acoustic tags like <breath>, <pause>, |mhm|)..."
                    className="w-full text-sm leading-relaxed bg-black/30 border border-white/10 rounded-2xl p-4 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500/60 focus:ring-1 focus:ring-indigo-500/40 transition-all resize-y min-h-[120px]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 mt-2 text-[11px] text-slate-400">
                    <span>{text.length} characters</span>
                    <span className="font-mono text-indigo-300 font-semibold flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      <span>{TTS_MODEL_OPTIONS.find((m) => m.id === selectedModel)?.name || selectedModel}</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Voice Actor Selector */}
              <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-4 sm:p-6 shadow-xl">
                <VoiceSelector
                  selectedVoice={voice}
                  onSelectVoice={setVoice}
                  onPreviewVoice={handlePreviewVoice}
                  isGenerating={isGenerating}
                />
              </div>

              {/* Emotion Director with Documentary Suite */}
              <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-4 sm:p-6 shadow-xl">
                <EmotionDirector
                  selectedPresetId={selectedPresetId}
                  onSelectPreset={handleSelectPreset}
                  intensity={intensity}
                  onChangeIntensity={setIntensity}
                  cadence={cadence}
                  onChangeCadence={setCadence}
                  pitch={pitch}
                  onChangePitch={setPitch}
                  customDirection={customDirection}
                  onChangeCustomDirection={setCustomDirection}
                  documentaryStyle={documentaryStyle}
                  onChangeDocumentaryStyle={setDocumentaryStyle}
                  onApplyAnalysis={handleApplyAnalysis}
                  onInsertTag={handleInsertTag}
                  textToAnalyze={text}
                  apiKey={apiKey}
                />
              </div>
            </div>
          ) : (
            /* Dialogue Workspace */
            <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-4 sm:p-6 shadow-xl">
              <DialogueEditor
                speakers={dialogueSpeakers}
                onChangeSpeakers={setDialogueSpeakers}
                lines={dialogueLines}
                onChangeLines={setDialogueLines}
                sceneDirection={sceneDirection}
                onChangeSceneDirection={setSceneDirection}
                selectedModel={selectedModel}
                onChangeModel={setSelectedModel}
              />
            </div>
          )}

          {/* Primary Action Button */}
          <button
            id="synthesize-btn"
            type="button"
            onClick={handleGenerate}
            disabled={isGenerating}
            className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-indigo-600 via-purple-600 to-rose-600 hover:from-indigo-500 hover:via-purple-500 hover:to-rose-500 active:scale-[0.99] text-white font-semibold text-sm shadow-xl shadow-indigo-950/60 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed min-h-[52px]"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-white" />
                <span>Directing & Synthesizing with {TTS_MODEL_OPTIONS.find((m) => m.id === selectedModel)?.name || 'Gemini'}...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-indigo-200" />
                <span>
                  {mode === 'single'
                    ? `Synthesize Narration (${TTS_MODEL_OPTIONS.find((m) => m.id === selectedModel)?.name || 'Gemini Voice'})`
                    : `Synthesize Dialogue (${TTS_MODEL_OPTIONS.find((m) => m.id === selectedModel)?.name || 'Gemini Voice'})`}
                </span>
              </>
            )}
          </button>
        </section>

        {/* Right Column: Audio Playback, DSP Effects & History (5 cols on desktop, tab-switched on mobile) */}
        <section
          className={`lg:col-span-5 space-y-6 ${
            mobileTab === 'studio' ? 'block' : 'hidden lg:block'
          }`}
        >
          {/* Audio Player Card with Real-Time DSP & Captions */}
          <div>
            <div className="text-xs font-semibold uppercase tracking-widest text-slate-400 mb-2 px-1 flex items-center justify-between">
              <span>Active Take Playback & Effects</span>
              {activeItem && (
                <span className="font-mono text-emerald-400 text-[10px]">
                  Take #{history.length}
                </span>
              )}
            </div>
            <AudioPlayer item={activeItem} />
          </div>

          {/* Directorial Breakdown Card */}
          {activeItem && (
            <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-5 sm:p-6 shadow-xl space-y-3.5">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-400" />
                <h3 className="text-sm font-semibold text-white">Directorial Recipe</h3>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between py-1 border-b border-white/10">
                  <span className="text-slate-400">Gemini 3.8 Engine</span>
                  <span className="font-mono text-indigo-300 font-semibold">
                    {activeItem.model}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-white/10">
                  <span className="text-slate-400">Voice Persona</span>
                  <span className="font-semibold text-slate-200">{activeItem.voice}</span>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-white/10">
                  <span className="text-slate-400">Emotional Tone</span>
                  <span className="font-semibold text-indigo-300">
                    {activeItem.emotion} ({activeItem.intensity})
                  </span>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-white/10">
                  <span className="text-slate-400">Cadence & Pitch</span>
                  <span className="text-slate-300 font-medium">
                    {activeItem.cadence} &bull; {activeItem.pitch}
                  </span>
                </div>
                {activeItem.documentaryStyle && (
                  <div className="py-1 border-b border-white/10">
                    <span className="text-slate-400 block mb-0.5">Documentary Soundstage:</span>
                    <span className="text-slate-200 font-medium">
                      {activeItem.documentaryStyle}
                    </span>
                  </div>
                )}
                <div className="pt-1">
                  <span className="text-slate-400 block mb-1">Effective Speech Instruction:</span>
                  <p className="bg-black/30 border border-white/10 rounded-xl p-3 font-mono text-[11px] text-slate-300 leading-relaxed break-words">
                    {activeItem.effectivePrompt}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Session History */}
          <AudioHistory
            items={history}
            activeItemId={activeItem?.id || null}
            onSelectItem={(item) => setActiveItem(item)}
            onClearHistory={() => setHistory([])}
            onDeleteItem={(id) => {
              setHistory((prev) => prev.filter((i) => i.id !== id));
              if (activeItem?.id === id) {
                setActiveItem(history.find((i) => i.id !== id) || null);
              }
            }}
          />
        </section>
      </main>
    </div>
  );
}
