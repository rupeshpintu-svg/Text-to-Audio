import React, { useState } from 'react';
import { Play, Download, Trash2, Clock, Music, Sparkles } from 'lucide-react';
import { GeneratedAudioItem } from '../types';
import { triggerFileDownload, wavDataUrlToMp3Blob } from '../utils/audioExport';

interface AudioHistoryProps {
  items: GeneratedAudioItem[];
  activeItemId: string | null;
  onSelectItem: (item: GeneratedAudioItem) => void;
  onClearHistory: () => void;
  onDeleteItem: (id: string) => void;
}

export function AudioHistory({
  items,
  activeItemId,
  onSelectItem,
  onClearHistory,
  onDeleteItem,
}: AudioHistoryProps) {
  const [downloadingTakeId, setDownloadingTakeId] = useState<string | null>(null);

  if (items.length === 0) {
    return null;
  }

  const handleDownloadWav = (e: React.MouseEvent, item: GeneratedAudioItem) => {
    e.stopPropagation();
    const cleanEmotion = item.emotion.toLowerCase().replace(/[^a-z0-9]/g, '_');
    const filename = `gemini_tts_${item.voice.toLowerCase()}_${cleanEmotion}_${item.id}.wav`;
    triggerFileDownload(item.audioDataUrl, filename);
  };

  const handleDownloadMp3 = async (e: React.MouseEvent, item: GeneratedAudioItem) => {
    e.stopPropagation();
    setDownloadingTakeId(item.id);
    try {
      await new Promise((r) => setTimeout(r, 20));
      const blob = wavDataUrlToMp3Blob(item.audioDataUrl, 320);
      const cleanEmotion = item.emotion.toLowerCase().replace(/[^a-z0-9]/g, '_');
      const filename = `gemini_tts_${item.voice.toLowerCase()}_${cleanEmotion}_${item.id}_320k.mp3`;
      triggerFileDownload(blob, filename);
    } catch (err) {
      console.error('History MP3 encode error:', err);
      handleDownloadWav(e, item);
    } finally {
      setDownloadingTakeId(null);
    }
  };

  return (
    <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-5 sm:p-6 shadow-xl">
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/10">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-indigo-400" />
          <h3 className="text-sm font-semibold text-white">Session Takes ({items.length})</h3>
        </div>
        <button
          type="button"
          onClick={onClearHistory}
          className="text-xs text-slate-400 hover:text-rose-400 transition-colors cursor-pointer py-1 px-2 rounded hover:bg-white/5"
        >
          Clear takes
        </button>
      </div>

      <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1 scrollbar-thin">
        {items.map((item) => {
          const isActive = activeItemId === item.id;
          return (
            <div
              key={item.id}
              onClick={() => onSelectItem(item)}
              className={`p-3 sm:p-3.5 rounded-2xl border flex items-center justify-between gap-3 cursor-pointer transition-all ${
                isActive
                  ? 'border-indigo-500/60 bg-indigo-500/20 ring-1 ring-indigo-400/40 text-white shadow-md'
                  : 'border-white/10 bg-white/5 hover:border-white/20 hover:bg-white/10 text-slate-300'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                    isActive
                      ? 'bg-gradient-to-tr from-indigo-500 to-rose-500 text-white shadow-xs'
                      : 'bg-white/10 text-slate-300 hover:bg-white/20 hover:text-white'
                  }`}
                >
                  <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                </button>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                    <span className="text-xs font-semibold text-white truncate">
                      {item.voice}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                      {item.emotion}
                    </span>
                    {item.model && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded font-mono bg-purple-500/20 text-purple-300 border border-purple-500/30 hidden xs:inline">
                        {item.model.includes('flash-tts') ? '3.8 TTS' : '3.8 Lite'}
                      </span>
                    )}
                    <span className="text-[10px] text-slate-400 font-mono">
                      {item.duration}s
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 truncate mt-0.5 max-w-[200px] sm:max-w-xs">
                    {item.text}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {/* Download MP3 */}
                <button
                  type="button"
                  onClick={(e) => handleDownloadMp3(e, item)}
                  disabled={downloadingTakeId === item.id}
                  className="p-2 text-slate-400 hover:text-rose-300 hover:bg-white/10 rounded-lg transition-colors cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center text-[10px] font-mono font-medium"
                  title="Download 320kbps MP3"
                >
                  {downloadingTakeId === item.id ? '...' : 'MP3'}
                </button>

                {/* Download WAV */}
                <button
                  type="button"
                  onClick={(e) => handleDownloadWav(e, item)}
                  className="p-2 text-slate-400 hover:text-indigo-300 hover:bg-white/10 rounded-lg transition-colors cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center"
                  title="Download Lossless WAV"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>

                {/* Delete Take */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteItem(item.id);
                  }}
                  className="p-2 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center"
                  title="Delete take"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
