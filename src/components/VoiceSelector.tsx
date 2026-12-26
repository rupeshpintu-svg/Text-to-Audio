import { useState, useMemo } from 'react';
import { Check, Volume2, Search, SlidersHorizontal, Sparkles } from 'lucide-react';
import { VoiceName } from '../types';
import { VOICES } from '../data/presets';

interface VoiceSelectorProps {
  selectedVoice: VoiceName;
  onSelectVoice: (voice: VoiceName) => void;
  onPreviewVoice?: (voice: VoiceName) => void;
  isGenerating?: boolean;
}

export function VoiceSelector({
  selectedVoice,
  onSelectVoice,
  onPreviewVoice,
}: VoiceSelectorProps) {
  const [filterCategory, setFilterCategory] = useState<'All' | 'Documentary' | 'Conversational' | 'Dynamic' | 'Female' | 'Male'>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredVoices = useMemo(() => {
    return VOICES.filter((voice) => {
      // Category filter
      if (filterCategory === 'Documentary' && voice.category !== 'Documentary') return false;
      if (filterCategory === 'Conversational' && voice.category !== 'Conversational') return false;
      if (filterCategory === 'Dynamic' && voice.category !== 'Dynamic') return false;
      if (filterCategory === 'Female' && !voice.gender.toLowerCase().includes('female')) return false;
      if (filterCategory === 'Male' && !voice.gender.toLowerCase().includes('male')) return false;

      // Text search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = voice.name.toLowerCase().includes(q);
        const matchTag = voice.tag.toLowerCase().includes(q);
        const matchTone = voice.tone.toLowerCase().includes(q);
        const matchSpecialty = voice.specialty.toLowerCase().includes(q);
        return matchName || matchTag || matchTone || matchSpecialty;
      }

      return true;
    });
  }, [filterCategory, searchQuery]);

  const activeVoiceObj = VOICES.find((v) => v.name === selectedVoice) || VOICES[0];

  return (
    <div className="space-y-3">
      {/* Header with active selection badge */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold uppercase tracking-widest text-slate-400">
            Voice Character Persona
          </label>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-slate-300 font-mono">
            {VOICES.length} Available
          </span>
        </div>

        {/* Selected Voice indicator */}
        <div className="flex items-center gap-1.5 text-xs text-indigo-300 bg-indigo-500/10 border border-indigo-500/20 px-2.5 py-1 rounded-xl">
          <Sparkles className="w-3 h-3 text-indigo-400" />
          <span className="text-slate-400">Selected:</span>
          <span className="font-semibold text-white">{activeVoiceObj.name}</span>
          <span className="text-[10px] text-indigo-400">({activeVoiceObj.tag})</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Category Pills */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 scrollbar-none text-xs">
          {(['All', 'Documentary', 'Conversational', 'Dynamic', 'Female', 'Male'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCategory(cat)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                filterCategory === cat
                  ? 'bg-indigo-600 text-white shadow-xs font-semibold'
                  : 'bg-white/5 text-slate-400 hover:text-white hover:bg-white/10 border border-white/5'
              }`}
            >
              {cat === 'All' ? `All (${VOICES.length})` : cat}
            </button>
          ))}
        </div>

        {/* Search input */}
        <div className="relative w-full sm:w-48">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search personas..."
            className="w-full text-xs bg-black/40 border border-white/10 rounded-xl pl-8 pr-2.5 py-1 text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500/50"
          />
        </div>
      </div>

      {/* Voice Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
        {filteredVoices.map((voice) => {
          const isSelected = selectedVoice === voice.name;
          return (
            <div
              key={voice.name}
              id={`voice-card-${voice.name.toLowerCase()}`}
              onClick={() => onSelectVoice(voice.name)}
              className={`relative flex flex-col justify-between p-3 rounded-2xl border transition-all cursor-pointer select-none text-left backdrop-blur-md ${
                isSelected
                  ? 'border-indigo-500/70 bg-indigo-500/20 ring-1 ring-indigo-400/50 shadow-lg shadow-indigo-950/40 text-white'
                  : 'border-white/10 bg-white/5 hover:border-white/20 hover:bg-white/10 text-slate-300'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span
                    className={`w-6 h-6 rounded-lg text-[11px] font-bold flex items-center justify-center border ${
                      isSelected
                        ? 'bg-indigo-500/30 text-indigo-200 border-indigo-400/40'
                        : 'bg-white/10 text-slate-200 border-white/10'
                    }`}
                  >
                    {voice.name[0]}
                  </span>
                  {isSelected ? (
                    <span className="w-4 h-4 rounded-full bg-gradient-to-tr from-indigo-500 to-rose-500 text-white flex items-center justify-center shadow-xs">
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </span>
                  ) : (
                    <span className="text-[10px] font-mono text-slate-400 truncate max-w-[80px]">
                      {voice.tag}
                    </span>
                  )}
                </div>

                <div className={`text-xs font-semibold leading-tight ${isSelected ? 'text-white' : 'text-slate-100'}`}>
                  {voice.name}
                </div>
                <div className="text-[10px] text-indigo-300/80 mt-0.5 font-medium line-clamp-1">
                  {voice.gender}
                </div>
                <p className="text-[10px] text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                  {voice.specialty}
                </p>
              </div>

              {onPreviewVoice && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onPreviewVoice(voice.name);
                  }}
                  className="mt-2 flex items-center justify-center gap-1 text-[10px] font-medium text-indigo-400 hover:text-indigo-300 pt-1.5 border-t border-white/10 transition-colors cursor-pointer w-full"
                  title={`Quick preview timbre of ${voice.name}`}
                >
                  <Volume2 className="w-3 h-3" />
                  <span>Test Timbre</span>
                </button>
              )}
            </div>
          );
        })}

        {filteredVoices.length === 0 && (
          <div className="col-span-full py-8 text-center text-xs text-slate-400 bg-white/5 rounded-2xl border border-white/10">
            No voice characters matched &ldquo;{searchQuery}&rdquo;. Try another search or filter.
          </div>
        )}
      </div>
    </div>
  );
}
