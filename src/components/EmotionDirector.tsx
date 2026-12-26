import React, { useState } from 'react';
import {
  Sparkles,
  Feather,
  CloudRain,
  Flame,
  Moon,
  Shield,
  Smile,
  Compass,
  Zap,
  Heart,
  Wand2,
  Sliders,
  Info,
  Loader2,
  CheckCircle2,
  Film,
  Wind,
  Volume2,
} from 'lucide-react';
import {
  EmotionPreset,
  EmotionIntensity,
  CadenceOption,
  PitchOption,
  EmotionAnalysisResult,
} from '../types';
import { EMOTION_PRESETS } from '../data/presets';
import { analyzeEmotion } from '../services/ttsService';

interface EmotionDirectorProps {
  selectedPresetId: string;
  onSelectPreset: (preset: EmotionPreset) => void;
  intensity: EmotionIntensity;
  onChangeIntensity: (val: EmotionIntensity) => void;
  cadence: CadenceOption;
  onChangeCadence: (val: CadenceOption) => void;
  pitch: PitchOption;
  onChangePitch: (val: PitchOption) => void;
  customDirection: string;
  onChangeCustomDirection: (val: string) => void;
  documentaryStyle: string;
  onChangeDocumentaryStyle: (val: string) => void;
  onApplyAnalysis: (analysis: EmotionAnalysisResult) => void;
  onInsertTag?: (tag: string) => void;
  textToAnalyze: string;
  apiKey?: string;
}

const ICON_MAP: Record<string, React.ReactNode> = {
  Sparkles: <Sparkles className="w-4 h-4" />,
  Feather: <Feather className="w-4 h-4" />,
  CloudRain: <CloudRain className="w-4 h-4" />,
  Flame: <Flame className="w-4 h-4" />,
  Moon: <Moon className="w-4 h-4" />,
  Shield: <Shield className="w-4 h-4" />,
  Smile: <Smile className="w-4 h-4" />,
  Compass: <Compass className="w-4 h-4" />,
  Zap: <Zap className="w-4 h-4" />,
  Heart: <Heart className="w-4 h-4" />,
  Film: <Film className="w-4 h-4" />,
};

const VOCAL_TAGS = [
  { tag: '<breath>', label: 'Breath Intake', desc: 'Natural acoustic breath pause before speaking' },
  { tag: '<pause>', label: 'Cinematic Pause', desc: 'Dramatic silence between profound thoughts' },
  { tag: '|mhm|', label: '|mhm| Backchannel', desc: 'Reflective documentary confirmation sound' },
  { tag: '<sigh>', label: 'Gentle Sigh', desc: 'Thoughtful exhalation of wonder or sorrow' },
  { tag: '<laugh>', label: 'Warm Chuckle', desc: 'Subtle appreciative laugh in speech' },
  { tag: '<gasp>', label: 'Stunned Gasp', desc: 'Breathless revelation or shock' },
];

export function EmotionDirector({
  selectedPresetId,
  onSelectPreset,
  intensity,
  onChangeIntensity,
  cadence,
  onChangeCadence,
  pitch,
  onChangePitch,
  customDirection,
  onChangeCustomDirection,
  documentaryStyle,
  onChangeDocumentaryStyle,
  onApplyAnalysis,
  onInsertTag,
  textToAnalyze,
  apiKey,
}: EmotionDirectorProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('Documentary');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<EmotionAnalysisResult | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const categories = ['Documentary', 'All', 'Positive', 'Dramatic', 'Calm', 'Intense', 'Character'];

  const filteredPresets = EMOTION_PRESETS.filter((p) => {
    if (selectedCategory === 'All') return true;
    return p.category === selectedCategory;
  });

  const activePreset = EMOTION_PRESETS.find((p) => p.id === selectedPresetId);

  const handleAiDirect = async () => {
    if (!textToAnalyze || textToAnalyze.trim().length === 0) {
      setAnalysisError('Please enter some text in the script box first to analyze its emotion.');
      return;
    }

    setIsAnalyzing(true);
    setAnalysisError(null);

    try {
      const analysis = await analyzeEmotion(textToAnalyze, apiKey);
      setAnalysisResult(analysis);
      onApplyAnalysis(analysis);

      if (analysis.documentaryStyle) {
        onChangeDocumentaryStyle(analysis.documentaryStyle);
      }
    } catch (err: any) {
      console.error('Emotion analysis error:', err);
      setAnalysisError(err.message || 'Could not connect to Gemini Director.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header with AI Emotion Director trigger */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <label className="text-xs font-semibold uppercase tracking-widest text-slate-400">
            Documentary Emotion & Atmosphere
          </label>
          <p className="text-xs text-slate-400 mt-0.5">
            Craft cinema-grade documentary narration with deep emotional delivery
          </p>
        </div>

        <button
          id="ai-director-btn"
          type="button"
          onClick={handleAiDirect}
          disabled={isAnalyzing}
          className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-indigo-200 bg-gradient-to-r from-indigo-500/20 via-purple-500/20 to-rose-500/20 hover:from-indigo-500/30 hover:to-rose-500/30 border border-indigo-400/30 rounded-xl transition-all shadow-xs active:scale-98 disabled:opacity-50 cursor-pointer"
          title="Analyze sentiment with Gemini 3.8 and automatically configure optimal voice & documentary cues"
        >
          {isAnalyzing ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-400" />
              <span>Analyzing Documentary Tone...</span>
            </>
          ) : (
            <>
              <Wand2 className="w-3.5 h-3.5 text-indigo-400" />
              <span>AI Tone Auto-Direct</span>
            </>
          )}
        </button>
      </div>

      {/* Analysis Result Banner */}
      {analysisResult && (
        <div className="bg-indigo-950/50 backdrop-blur-md border border-indigo-500/40 rounded-2xl p-4 text-xs text-indigo-100 animate-fadeIn shadow-lg space-y-2">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-1.5 flex-1">
              <div className="font-semibold flex items-center gap-2 flex-wrap">
                <span className="text-white text-sm">
                  {analysisResult.isDocumentaryTone ? '🎥 Documentary Match: ' : 'Tone Match: '}
                  {analysisResult.detectedEmotion}
                </span>
                <span className="text-[11px] font-normal px-2.5 py-0.5 rounded-full bg-indigo-500/30 text-indigo-200 border border-indigo-400/30">
                  Voice: {analysisResult.recommendedVoice}
                </span>
                <span className="text-[11px] font-normal text-rose-300">
                  Cadence: {analysisResult.cadence}
                </span>
              </div>
              <p className="text-slate-300 text-xs leading-relaxed">
                {analysisResult.voiceRationale}
              </p>
              {analysisResult.documentaryStyle && (
                <div className="bg-black/30 border border-white/10 rounded-xl p-2.5 text-[11px] text-indigo-200">
                  <span className="font-semibold text-white">Documentary Soundstage: </span>
                  {analysisResult.documentaryStyle}
                </div>
              )}
              {analysisResult.directorNotes && (
                <p className="text-indigo-200/90 text-[11px] italic">
                  Director Note: &ldquo;{analysisResult.directorNotes}&rdquo;
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {analysisError && (
        <div className="bg-rose-950/40 border border-rose-500/30 rounded-2xl p-3 text-xs text-rose-300 flex items-center gap-2">
          <Info className="w-3.5 h-3.5 shrink-0 text-rose-400" />
          <span>{analysisError}</span>
        </div>
      )}

      {/* Vocal Bursts & Breathing Tags Toolbar */}
      {onInsertTag && (
        <div className="bg-black/30 border border-white/10 rounded-2xl p-3 backdrop-blur-md">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-semibold text-slate-300 flex items-center gap-1.5">
              <Wind className="w-3.5 h-3.5 text-indigo-400" />
              <span>Documentary Acoustic Tags (Click to insert into script):</span>
            </span>
            <span className="text-[11px] text-slate-500">
              Rendered organically by Gemini speech models
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {VOCAL_TAGS.map((vt) => (
              <button
                key={vt.tag}
                type="button"
                onClick={() => onInsertTag(vt.tag)}
                className="px-2.5 py-1 text-xs rounded-xl bg-white/5 hover:bg-indigo-600/30 border border-white/10 hover:border-indigo-400/40 text-slate-200 transition-all cursor-pointer flex items-center gap-1"
                title={vt.desc}
              >
                <span className="font-mono text-indigo-300 font-semibold">{vt.tag}</span>
                <span className="text-[11px] text-slate-400">{vt.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Category Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3.5 py-1 rounded-xl font-medium whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
              selectedCategory === cat
                ? 'bg-gradient-to-r from-indigo-600 to-rose-600 text-white shadow-md font-semibold'
                : 'bg-white/5 border border-white/10 text-slate-400 hover:bg-white/10 hover:text-slate-200'
            }`}
          >
            {cat === 'Documentary' && <Film className="w-3 h-3 text-amber-300" />}
            <span>{cat}</span>
            {cat === 'Documentary' && (
              <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-amber-400/20 text-amber-200 font-bold">
                PRO
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Emotion Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
        {filteredPresets.map((preset) => {
          const isSelected = selectedPresetId === preset.id;
          return (
            <div
              key={preset.id}
              id={`preset-card-${preset.id}`}
              onClick={() => onSelectPreset(preset)}
              className={`p-3.5 rounded-2xl border text-left cursor-pointer select-none transition-all backdrop-blur-md relative overflow-hidden group ${
                isSelected
                  ? 'border-indigo-500/60 bg-indigo-500/20 ring-1 ring-indigo-400/50 shadow-lg shadow-indigo-950/40 text-white'
                  : 'border-white/10 bg-white/5 hover:border-white/20 hover:bg-white/10 text-slate-300'
              }`}
            >
              {preset.category === 'Documentary' && (
                <div className="absolute top-0 right-0 w-8 h-8 bg-gradient-to-bl from-amber-500/30 to-transparent pointer-events-none rounded-bl-xl" />
              )}
              <div className="flex items-center justify-between mb-1.5">
                <span
                  className={`w-6 h-6 rounded-lg flex items-center justify-center ${
                    isSelected
                      ? 'bg-gradient-to-tr from-indigo-500 to-rose-500 text-white shadow-xs'
                      : 'bg-white/10 text-slate-300 group-hover:text-white'
                  }`}
                >
                  {ICON_MAP[preset.icon] || <Sparkles className="w-3.5 h-3.5" />}
                </span>
                <span className="text-[10px] font-mono font-medium text-slate-400">
                  {preset.category}
                </span>
              </div>
              <div
                className={`text-xs font-semibold leading-snug ${
                  isSelected ? 'text-white' : 'text-slate-100'
                }`}
              >
                {preset.name}
              </div>
              <p className="text-[11px] text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                {preset.description}
              </p>
            </div>
          );
        })}
      </div>

      {/* Documentary Soundstage & Directorial Fine-Tuning */}
      <div className="bg-black/30 border border-white/10 rounded-2xl p-4 backdrop-blur-md space-y-3.5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
          >
            <Sliders className="w-3.5 h-3.5 text-indigo-400" />
            <span>Documentary Soundstage & Nuance</span>
            <span className="text-[10px] text-slate-500 font-normal">
              ({showAdvanced ? 'Hide controls' : 'Pacing, cadence & soundstage style'})
            </span>
          </button>
        </div>

        {/* Documentary Style Override */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="font-medium text-slate-300">Documentary Soundstage Prompt:</span>
            <span className="text-[10px] text-slate-500 font-mono">
              Sent via Gemini 3.8 speechMetadata
            </span>
          </div>
          <input
            id="documentary-style-input"
            type="text"
            value={documentaryStyle}
            onChange={(e) => onChangeDocumentaryStyle(e.target.value)}
            placeholder="e.g. BBC Planet Earth wildlife documentary narration, profound reverent awe, hushed whispers of wonder"
            className="w-full text-xs bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500/50"
          />
        </div>

        {/* Intensity Selector */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-medium text-slate-300">Emotional Presence:</span>
            <span className="font-semibold text-indigo-400">{intensity}</span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {(['Subtle', 'Moderate', 'Expressive', 'Dramatic'] as EmotionIntensity[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => onChangeIntensity(lvl)}
                className={`py-1.5 text-xs rounded-xl font-medium transition-all cursor-pointer ${
                  intensity === lvl
                    ? 'bg-gradient-to-r from-indigo-600 to-rose-600 text-white shadow-md'
                    : 'bg-white/5 border border-white/10 text-slate-400 hover:bg-white/10 hover:text-slate-200'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        {/* Advanced Pacing and Pitch */}
        {showAdvanced && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-white/10">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Cadence & Cinematic Pacing
              </label>
              <select
                value={cadence}
                onChange={(e) => onChangeCadence(e.target.value as CadenceOption)}
                className="w-full text-xs bg-black/40 border border-white/10 rounded-xl px-2.5 py-2 text-slate-200 focus:outline-none focus:border-indigo-500/50"
              >
                <option value="Documentary Gravitas" className="bg-slate-900 text-white">
                  Documentary Gravitas (Deep, dignified)
                </option>
                <option value="Hushed Wonder" className="bg-slate-900 text-white">
                  Hushed Wonder (Planet Earth nature reverence)
                </option>
                <option value="Slow & Deliberate" className="bg-slate-900 text-white">
                  Slow & Deliberate (Ancient / Cosmos)
                </option>
                <option value="Natural" className="bg-slate-900 text-white">
                  Natural Conversational
                </option>
                <option value="Rapid & Animated" className="bg-slate-900 text-white">
                  Rapid & Animated (Discovery / Action)
                </option>
                <option value="Hesitant & Breathless" className="bg-slate-900 text-white">
                  Hesitant & Breathless (Crime / Suspense)
                </option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Pitch & Acoustic Resonance
              </label>
              <select
                value={pitch}
                onChange={(e) => onChangePitch(e.target.value as PitchOption)}
                className="w-full text-xs bg-black/40 border border-white/10 rounded-xl px-2.5 py-2 text-slate-200 focus:outline-none focus:border-indigo-500/50"
              >
                <option value="Warm & Resonant" className="bg-slate-900 text-white">
                  Warm & Resonant (Storytelling / Nature)
                </option>
                <option value="Deep & Grounded" className="bg-slate-900 text-white">
                  Deep & Grounded (Cinematic Bass Gravitas)
                </option>
                <option value="Submerged & Cinematic" className="bg-slate-900 text-white">
                  Submerged & Cinematic (Oceanic Abyss)
                </option>
                <option value="Balanced" className="bg-slate-900 text-white">
                  Balanced Standard
                </option>
                <option value="Bright & Cheerful" className="bg-slate-900 text-white">
                  Bright & Cheerful
                </option>
                <option value="Delicate & Soft" className="bg-slate-900 text-white">
                  Delicate & Soft (Intimate Memoir)
                </option>
              </select>
            </div>
          </div>
        )}

        {/* Custom Director Note */}
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1">
            Director Stage Cue <span className="text-slate-500 font-normal">(Custom prompt nuance)</span>
          </label>
          <input
            id="director-note-input"
            type="text"
            value={customDirection}
            onChange={(e) => onChangeCustomDirection(e.target.value)}
            placeholder="e.g. Speak with hushed reverence, delicate pauses, and cinematic weight"
            className="w-full text-xs bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500/50"
          />
        </div>
      </div>
    </div>
  );
}

