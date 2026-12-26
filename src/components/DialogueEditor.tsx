import { useState } from 'react';
import { Plus, Trash2, Users, Sparkles, BookOpen, Cpu } from 'lucide-react';
import { DialogueSpeaker, DialogueLine, VoiceName, TTSModelName, TTS_MODEL_OPTIONS } from '../types';
import { VOICES, SAMPLE_DIALOGUES } from '../data/presets';

interface DialogueEditorProps {
  speakers: DialogueSpeaker[];
  onChangeSpeakers: (speakers: DialogueSpeaker[]) => void;
  lines: DialogueLine[];
  onChangeLines: (lines: DialogueLine[]) => void;
  sceneDirection: string;
  onChangeSceneDirection: (dir: string) => void;
  selectedModel?: TTSModelName;
  onChangeModel?: (model: TTSModelName) => void;
}

export function DialogueEditor({
  speakers,
  onChangeSpeakers,
  lines,
  onChangeLines,
  sceneDirection,
  onChangeSceneDirection,
  selectedModel,
  onChangeModel,
}: DialogueEditorProps) {
  const [activePresetIndex, setActivePresetIndex] = useState<number | null>(null);

  const handleSpeakerVoiceChange = (index: number, voice: VoiceName) => {
    const updated = [...speakers];
    updated[index] = { ...updated[index], voice };
    onChangeSpeakers(updated);
  };

  const handleSpeakerNameChange = (index: number, name: string) => {
    const updated = [...speakers];
    const oldName = updated[index].name;
    updated[index] = { ...updated[index], name };
    onChangeSpeakers(updated);

    // Update lines using this speaker
    const updatedLines = lines.map((line) =>
      line.speaker === oldName ? { ...line, speaker: name } : line
    );
    onChangeLines(updatedLines);
  };

  const handleAddLine = () => {
    const defaultSpeaker = speakers[lines.length % speakers.length]?.name || speakers[0].name;
    const newLine: DialogueLine = {
      id: `line-${Date.now()}`,
      speaker: defaultSpeaker,
      text: '',
      emotion: 'Natural',
    };
    onChangeLines([...lines, newLine]);
  };

  const handleUpdateLine = (id: string, updates: Partial<DialogueLine>) => {
    const updated = lines.map((l) => (l.id === id ? { ...l, ...updates } : l));
    onChangeLines(updated);
  };

  const handleRemoveLine = (id: string) => {
    onChangeLines(lines.filter((l) => l.id !== id));
  };

  const handleLoadSampleDialogue = (index: number) => {
    const sample = SAMPLE_DIALOGUES[index];
    if (!sample) return;
    setActivePresetIndex(index);
    onChangeSpeakers(sample.speakers);
    onChangeLines(sample.lines);
    onChangeSceneDirection(sample.direction);
  };

  return (
    <div className="space-y-4">
      {/* Sample Scenes Picker */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-slate-400">
          <BookOpen className="w-3.5 h-3.5 text-indigo-400" />
          <span>Quick Sample Scenes:</span>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {SAMPLE_DIALOGUES.map((sample, idx) => (
            <button
              key={sample.title}
              type="button"
              onClick={() => handleLoadSampleDialogue(idx)}
              className={`px-3 py-1.5 text-xs rounded-xl font-medium transition-all cursor-pointer ${
                activePresetIndex === idx
                  ? 'bg-gradient-to-r from-indigo-600 to-rose-600 text-white shadow-md'
                  : 'bg-white/5 border border-white/10 text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {sample.title}
            </button>
          ))}
        </div>
      </div>

      {/* Gemini Voice Model Selector Ribbon for Dialogue */}
      {selectedModel && onChangeModel && (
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
              id="dialogue-gemini-model-selector"
              value={selectedModel}
              onChange={(e) => onChangeModel(e.target.value as TTSModelName)}
              className="w-full sm:w-64 text-xs font-semibold bg-black/70 border border-indigo-500/40 hover:border-indigo-400 text-slate-100 rounded-xl px-3 py-2 cursor-pointer focus:outline-none focus:ring-1 focus:ring-indigo-500/50 transition-all shadow-inner"
              title="Select Gemini Voice Model for dialogue synthesis"
            >
              {TTS_MODEL_OPTIONS.map((m) => (
                <option key={m.id} value={m.id} className="bg-slate-950 text-white py-1">
                  {m.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Speaker Configuration Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {speakers.map((spk, idx) => (
          <div
            key={spk.id || idx}
            className="p-4 rounded-2xl border border-white/10 bg-white/5 backdrop-blur-md flex flex-col gap-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-indigo-400" />
                Character {idx + 1}
              </span>
              <span className="text-[11px] font-medium text-indigo-300 bg-indigo-500/20 px-2 py-0.5 rounded-lg border border-indigo-500/30">
                Voice: {spk.voice}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Character Name</label>
                <input
                  type="text"
                  value={spk.name}
                  onChange={(e) => handleSpeakerNameChange(idx, e.target.value)}
                  className="w-full text-xs bg-black/40 border border-white/10 rounded-xl px-2.5 py-1.5 text-slate-100 font-medium focus:border-indigo-500/50 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Narrator Persona</label>
                <select
                  value={spk.voice}
                  onChange={(e) => handleSpeakerVoiceChange(idx, e.target.value as VoiceName)}
                  className="w-full text-xs bg-black/40 border border-white/10 rounded-xl px-2.5 py-1.5 text-slate-100 focus:border-indigo-500/50 focus:outline-none"
                >
                  {VOICES.map((v) => (
                    <option key={v.name} value={v.name} className="bg-slate-900 text-white">
                      {v.name} ({v.tag})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Overall Scene Tone Direction */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-widest text-slate-400 mb-1.5">
          Scene Atmosphere & Context
        </label>
        <input
          type="text"
          value={sceneDirection}
          onChange={(e) => onChangeSceneDirection(e.target.value)}
          placeholder="e.g. A fast-paced thrilling debate with tension rising with each sentence"
          className="w-full text-xs bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500/50"
        />
      </div>

      {/* Dialogue Lines List */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold uppercase tracking-widest text-slate-400">
            Script Dialogue Lines
          </label>
          <button
            type="button"
            onClick={handleAddLine}
            className="flex items-center gap-1 text-xs font-medium text-indigo-400 hover:text-indigo-300 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Line</span>
          </button>
        </div>

        {lines.map((line, idx) => {
          const isFirstSpeaker = line.speaker === speakers[0]?.name;
          return (
            <div
              key={line.id}
              className={`p-3.5 rounded-2xl border transition-all backdrop-blur-md ${
                isFirstSpeaker
                  ? 'bg-white/5 border-white/10'
                  : 'bg-indigo-950/25 border-indigo-500/30'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono text-slate-500 w-4">
                    #{idx + 1}
                  </span>
                  <select
                    value={line.speaker}
                    onChange={(e) => handleUpdateLine(line.id, { speaker: e.target.value })}
                    className="text-xs font-semibold bg-black/40 border border-white/10 rounded-lg px-2.5 py-1 text-slate-100 focus:outline-none"
                  >
                    {speakers.map((s) => (
                      <option key={s.name} value={s.name} className="bg-slate-900 text-white">
                        {s.name} ({s.voice})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] text-slate-400">Delivery:</span>
                    <input
                      type="text"
                      value={line.emotion || ''}
                      onChange={(e) => handleUpdateLine(line.id, { emotion: e.target.value })}
                      placeholder="e.g. Whispered, Dry sarcasm"
                      className="text-xs bg-black/40 border border-white/10 rounded-lg px-2 py-1 text-slate-200 w-36 placeholder-slate-500 focus:outline-none focus:border-indigo-500/50"
                    />
                  </div>

                  {lines.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveLine(line.id)}
                      className="text-slate-500 hover:text-rose-400 p-1 transition-colors cursor-pointer"
                      title="Delete line"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <textarea
                rows={2}
                value={line.text}
                onChange={(e) => handleUpdateLine(line.id, { text: e.target.value })}
                placeholder={`What does ${line.speaker} say here with feeling?`}
                className="w-full text-xs bg-black/30 border border-white/10 rounded-xl p-2.5 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500/50 resize-none"
              />
            </div>
          );
        })}

        <button
          type="button"
          onClick={handleAddLine}
          className="w-full py-3 border border-dashed border-white/20 hover:border-indigo-400/50 rounded-2xl text-xs font-medium text-slate-400 hover:text-white flex items-center justify-center gap-1.5 transition-all cursor-pointer bg-white/5 hover:bg-indigo-500/10"
        >
          <Plus className="w-4 h-4 text-indigo-400" />
          <span>Add Next Dialogue Line</span>
        </button>
      </div>
    </div>
  );
}
