import React from 'react';
import { Sliders, Sparkles, Radio, Waves, Volume2, RotateCcw } from 'lucide-react';

export type ReverbPreset = 'booth' | 'hall' | 'abyss' | 'chamber';

export interface AudioEffectsConfig {
  enabled: boolean;
  presetId: string;
  warmthDb: number; // Low Shelf (140Hz) -6dB to +12dB
  airDb: number; // High Shelf (8000Hz) -6dB to +10dB
  reverbMix: number; // 0 (dry) to 0.65 (wet)
  reverbType: ReverbPreset;
  radioFilter: boolean; // Bandpass telephone / radio effect
  compression: boolean; // Studio dynamics compressor
}

export const DEFAULT_EFFECTS_CONFIG: AudioEffectsConfig = {
  enabled: true,
  presetId: 'warmth',
  warmthDb: 6,
  airDb: 3,
  reverbMix: 0.15,
  reverbType: 'booth',
  radioFilter: false,
  compression: true,
};

export const EFFECT_PRESETS: {
  id: string;
  name: string;
  badge: string;
  icon: string;
  description: string;
  config: Partial<AudioEffectsConfig>;
}[] = [
  {
    id: 'clean',
    name: 'Studio Clean (Bypass)',
    badge: 'Raw Voice',
    icon: '🎙️',
    description: 'Dry uncolored studio microphone recording without acoustic coloration.',
    config: {
      presetId: 'clean',
      warmthDb: 0,
      airDb: 0,
      reverbMix: 0,
      radioFilter: false,
      compression: false,
    },
  },
  {
    id: 'warmth',
    name: 'Documentary Warmth',
    badge: 'Attenborough / BBC',
    icon: '🦁',
    description: 'Resonant low-end proximity boost and subtle acoustic room sheen.',
    config: {
      presetId: 'warmth',
      warmthDb: 7.5,
      airDb: 3.5,
      reverbMix: 0.16,
      reverbType: 'booth',
      radioFilter: false,
      compression: true,
    },
  },
  {
    id: 'cinema',
    name: 'Cinematic Grandeur',
    badge: 'Cosmos / IMAX',
    icon: '🌌',
    description: 'Expansive reverberation hall tail designed for sweeping cosmological narratives.',
    config: {
      presetId: 'cinema',
      warmthDb: 5,
      airDb: 5,
      reverbMix: 0.38,
      reverbType: 'hall',
      radioFilter: false,
      compression: true,
    },
  },
  {
    id: 'abyss',
    name: 'Oceanic Abyss',
    badge: 'Deep Trenches',
    icon: '🐋',
    description: 'Submerged low-frequency focus with long cavernous decay for subterranean mysteries.',
    config: {
      presetId: 'abyss',
      warmthDb: 10,
      airDb: -3,
      reverbMix: 0.45,
      reverbType: 'abyss',
      radioFilter: false,
      compression: true,
    },
  },
  {
    id: 'radio',
    name: 'Archival Radio / Dispatch',
    badge: 'Vintage 1940s',
    icon: '📻',
    description: 'Authentic 400Hz-3.8kHz telephone bandpass filter for historical recordings.',
    config: {
      presetId: 'radio',
      warmthDb: -2,
      airDb: -4,
      reverbMix: 0.08,
      reverbType: 'chamber',
      radioFilter: true,
      compression: true,
    },
  },
];

interface AudioEffectsRackProps {
  config: AudioEffectsConfig;
  onChangeConfig: (newConfig: AudioEffectsConfig) => void;
  isPlaying?: boolean;
}

export function AudioEffectsRack({ config, onChangeConfig, isPlaying }: AudioEffectsRackProps) {
  const handlePresetSelect = (presetId: string) => {
    const found = EFFECT_PRESETS.find((p) => p.id === presetId);
    if (found) {
      onChangeConfig({
        ...config,
        ...found.config,
        presetId,
      });
    }
  };

  const handleReset = () => {
    onChangeConfig(DEFAULT_EFFECTS_CONFIG);
  };

  return (
    <div className="bg-black/30 border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
            <Sliders className="w-3.5 h-3.5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                Live Acoustic Mastering Rack
              </h4>
              <span className="text-[10px] px-2 py-0.2 rounded-full bg-indigo-500/20 text-indigo-300 font-mono border border-indigo-500/30">
                DSP Active
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Parametric Web Audio DSP applied dynamically in real time
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isPlaying && (
            <span className="flex items-center gap-1.5 text-[11px] font-mono text-emerald-300 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/30">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Real-time DSP
            </span>
          )}
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-white px-2 py-1 rounded bg-white/5 hover:bg-white/10 transition-colors cursor-pointer"
            title="Reset DSP settings to documentary default"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Quick Presets Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
        {EFFECT_PRESETS.map((preset) => {
          const isActive = config.presetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => handlePresetSelect(preset.id)}
              className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                isActive
                  ? 'bg-gradient-to-br from-indigo-950/60 to-purple-950/60 border-indigo-500/60 text-white shadow-md shadow-indigo-950/30'
                  : 'bg-white/5 border-white/5 hover:bg-white/10 text-slate-300'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-base">{preset.icon}</span>
                <span
                  className={`text-[9px] px-1.5 py-0.2 rounded font-mono ${
                    isActive ? 'bg-indigo-500/30 text-indigo-200' : 'text-slate-500'
                  }`}
                >
                  {preset.badge}
                </span>
              </div>
              <div className="text-xs font-semibold truncate text-white">{preset.name}</div>
            </button>
          );
        })}
      </div>

      {/* Dynamic Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 border-t border-white/10 text-xs">
        {/* Warmth (Bass Shelf) */}
        <div className="bg-black/20 border border-white/5 rounded-xl p-3 space-y-1.5">
          <div className="flex items-center justify-between text-slate-300">
            <span className="font-medium flex items-center gap-1 text-white">
              <Volume2 className="w-3.5 h-3.5 text-indigo-400" />
              <span>Voice Warmth (140Hz)</span>
            </span>
            <span className="font-mono text-indigo-300 font-semibold">
              {config.warmthDb > 0 ? `+${config.warmthDb}` : config.warmthDb} dB
            </span>
          </div>
          <input
            type="range"
            min={-6}
            max={12}
            step={0.5}
            value={config.warmthDb}
            onChange={(e) =>
              onChangeConfig({
                ...config,
                warmthDb: parseFloat(e.target.value),
                presetId: 'custom',
              })
            }
            className="w-full h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer accent-indigo-400"
          />
          <div className="flex justify-between text-[10px] text-slate-500 font-mono">
            <span>-6dB Lean</span>
            <span>+12dB Deep Proximity</span>
          </div>
        </div>

        {/* Air & Sheen (High Shelf) */}
        <div className="bg-black/20 border border-white/5 rounded-xl p-3 space-y-1.5">
          <div className="flex items-center justify-between text-slate-300">
            <span className="font-medium flex items-center gap-1 text-white">
              <Sparkles className="w-3.5 h-3.5 text-rose-400" />
              <span>Vocal Air & Clarity (8kHz)</span>
            </span>
            <span className="font-mono text-rose-300 font-semibold">
              {config.airDb > 0 ? `+${config.airDb}` : config.airDb} dB
            </span>
          </div>
          <input
            type="range"
            min={-6}
            max={10}
            step={0.5}
            value={config.airDb}
            onChange={(e) =>
              onChangeConfig({
                ...config,
                airDb: parseFloat(e.target.value),
                presetId: 'custom',
              })
            }
            className="w-full h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer accent-rose-400"
          />
          <div className="flex justify-between text-[10px] text-slate-500 font-mono">
            <span>-6dB Soft</span>
            <span>+10dB Crisp Cinema</span>
          </div>
        </div>

        {/* Spatial Reverb Wet/Dry */}
        <div className="bg-black/20 border border-white/5 rounded-xl p-3 space-y-1.5">
          <div className="flex items-center justify-between text-slate-300">
            <span className="font-medium flex items-center gap-1 text-white">
              <Waves className="w-3.5 h-3.5 text-purple-400" />
              <span>Reverb Dimension</span>
            </span>
            <span className="font-mono text-purple-300 font-semibold">
              {Math.round(config.reverbMix * 100)}% Wet
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={0.65}
            step={0.02}
            value={config.reverbMix}
            onChange={(e) =>
              onChangeConfig({
                ...config,
                reverbMix: parseFloat(e.target.value),
                presetId: 'custom',
              })
            }
            className="w-full h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer accent-purple-400"
          />
          <div className="flex justify-between items-center text-[10px] text-slate-500 font-mono">
            <span>0% Dry Booth</span>
            <select
              value={config.reverbType}
              onChange={(e) =>
                onChangeConfig({
                  ...config,
                  reverbType: e.target.value as ReverbPreset,
                  presetId: 'custom',
                })
              }
              className="bg-black/40 border border-white/10 rounded px-1.5 py-0.5 text-[10px] text-slate-200 cursor-pointer"
            >
              <option value="booth">Studio Booth</option>
              <option value="hall">Cinema Hall</option>
              <option value="abyss">Deep Abyss</option>
              <option value="chamber">Wood Chamber</option>
            </select>
          </div>
        </div>
      </div>

      {/* Toggles: Radio Filter & Studio Broadcast Compression */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
        <label className="flex items-center gap-2 cursor-pointer text-slate-300 hover:text-white select-none">
          <input
            type="checkbox"
            checked={config.radioFilter}
            onChange={(e) =>
              onChangeConfig({
                ...config,
                radioFilter: e.target.checked,
                presetId: 'custom',
              })
            }
            className="w-4 h-4 rounded bg-black/40 border border-white/20 text-indigo-600 focus:ring-0 focus:ring-offset-0 cursor-pointer"
          />
          <span className="flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5 text-amber-400" />
            <span>Radio / Telephone Bandpass (400Hz - 3.8kHz)</span>
          </span>
        </label>

        <label className="flex items-center gap-2 cursor-pointer text-slate-300 hover:text-white select-none">
          <input
            type="checkbox"
            checked={config.compression}
            onChange={(e) =>
              onChangeConfig({
                ...config,
                compression: e.target.checked,
                presetId: 'custom',
              })
            }
            className="w-4 h-4 rounded bg-black/40 border border-white/20 text-indigo-600 focus:ring-0 focus:ring-offset-0 cursor-pointer"
          />
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>Broadcast Leveler & Peak Limiter</span>
          </span>
        </label>
      </div>
    </div>
  );
}
