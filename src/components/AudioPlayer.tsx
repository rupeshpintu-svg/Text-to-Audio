import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Download,
  Volume2,
  VolumeX,
  Repeat,
  Sparkles,
  Sliders,
  FileText,
  Copy,
  Check,
  ChevronDown,
  Layers,
  Subtitles,
  ExternalLink,
  Music,
} from 'lucide-react';
import { GeneratedAudioItem } from '../types';
import {
  AudioEffectsRack,
  AudioEffectsConfig,
  DEFAULT_EFFECTS_CONFIG,
} from './AudioEffectsRack';
import { AudioDspEngine } from '../utils/audioDsp';
import {
  generateTimedCues,
  cuesToSrt,
  cuesToWebVtt,
  cuesToJson,
  SubtitleCue,
  formatSrtTimestamp,
} from '../utils/captionUtils';
import {
  wavDataUrlToMp3Blob,
  triggerFileDownload,
} from '../utils/audioExport';

interface AudioPlayerProps {
  item: GeneratedAudioItem | null;
  onReplay?: () => void;
}

export function AudioPlayer({ item }: AudioPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isLooping, setIsLooping] = useState(false);

  // Audio Effects Rack state
  const [showEffects, setShowEffects] = useState(false);
  const [effectsConfig, setEffectsConfig] = useState<AudioEffectsConfig>(DEFAULT_EFFECTS_CONFIG);

  // Captions & Export UI state
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showCaptionMenu, setShowCaptionMenu] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [mp3Bitrate, setMp3Bitrate] = useState<192 | 320>(320);
  const [isEncodingMp3, setIsEncodingMp3] = useState(false);
  const [showCaptionViewer, setShowCaptionViewer] = useState(true);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const dspEngineRef = useRef<AudioDspEngine | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);

  // Initialize or retrieve DSP engine
  const getDspEngine = () => {
    if (!dspEngineRef.current) {
      dspEngineRef.current = new AudioDspEngine();
    }
    return dspEngineRef.current;
  };

  const setupAudioDsp = () => {
    if (!audioRef.current) return;
    const engine = getDspEngine();
    const analyser = engine.attach(audioRef.current, effectsConfig);
    if (analyser) {
      analyserRef.current = analyser;
    }
  };

  // Dynamically apply DSP config changes in real time
  const handleConfigChange = (newConfig: AudioEffectsConfig) => {
    setEffectsConfig(newConfig);
    const engine = getDspEngine();
    engine.applyConfig(newConfig);
  };

  // Timed subtitle cues computed accurately against duration
  const activeDuration = duration || item?.duration || 1;
  const timedCues: SubtitleCue[] = useMemo(() => {
    if (!item) return [];
    return generateTimedCues(item.text, activeDuration, {
      dialogueLines: item.dialogueLines,
      maxWordsPerCue: 7,
    });
  }, [item, activeDuration]);

  // Current active cue based on currentTime
  const currentCue = useMemo(() => {
    if (!timedCues.length) return null;
    return (
      timedCues.find(
        (c) => currentTime >= c.startTime && currentTime <= c.endTime
      ) ||
      timedCues.find((c) => currentTime >= c.startTime) ||
      timedCues[0]
    );
  }, [timedCues, currentTime]);

  // Draw visualizer loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let bars = 44;
    const render = () => {
      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);

      if (analyserRef.current && isPlaying) {
        const bufferLength = analyserRef.current.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        analyserRef.current.getByteFrequencyData(dataArray);

        const barWidth = width / bars - 2;
        for (let i = 0; i < bars; i++) {
          const index = Math.floor((i / bars) * (bufferLength * 0.75));
          const val = dataArray[index] || 0;
          const barHeight = Math.max(4, (val / 255) * (height - 8));
          const x = i * (barWidth + 2);
          const y = (height - barHeight) / 2;

          // Gradient color - Frosted Glass theme (Indigo -> Purple -> Rose)
          const gradient = ctx.createLinearGradient(0, y, 0, y + barHeight);
          gradient.addColorStop(0, '#6366f1');
          gradient.addColorStop(0.5, '#a855f7');
          gradient.addColorStop(1, '#f43f5e');

          ctx.fillStyle = gradient;
          ctx.beginPath();
          ctx.roundRect(x, y, barWidth, barHeight, 3);
          ctx.fill();
        }
      } else {
        // Idle gentle waveform wave in frosted glass white opacity
        const barWidth = width / bars - 2;
        const time = Date.now() * 0.002;
        for (let i = 0; i < bars; i++) {
          const wave = Math.sin(time + i * 0.2);
          const barHeight = 4 + Math.abs(wave) * 6;
          const x = i * (barWidth + 2);
          const y = (height - barHeight) / 2;

          ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
          ctx.beginPath();
          ctx.roundRect(x, y, barWidth, barHeight, 2);
          ctx.fill();
        }
      }

      animationFrameRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [isPlaying]);

  // Handle item change
  useEffect(() => {
    if (item && audioRef.current) {
      audioRef.current.src = item.audioDataUrl;
      audioRef.current.load();
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(item.duration || 0);

      // Reset or align DSP
      setupAudioDsp();
      getDspEngine().applyConfig(effectsConfig);
    }
  }, [item]);

  const togglePlay = async () => {
    if (!audioRef.current) return;

    setupAudioDsp();
    await getDspEngine().resume();

    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current
        .play()
        .then(() => {
          setIsPlaying(true);
        })
        .catch((err) => {
          console.error('Audio playback error:', err);
        });
    }
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      setDuration(audioRef.current.duration || item?.duration || 0);
    }
  };

  const handleEnded = () => {
    setIsPlaying(false);
    setCurrentTime(0);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    setCurrentTime(time);
    if (audioRef.current) {
      audioRef.current.currentTime = time;
    }
  };

  const jumpToCue = (cue: SubtitleCue) => {
    if (audioRef.current) {
      audioRef.current.currentTime = cue.startTime;
      setCurrentTime(cue.startTime);
      if (!isPlaying) {
        togglePlay();
      }
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    setIsMuted(val === 0);
    if (audioRef.current) {
      audioRef.current.volume = val;
    }
  };

  const toggleMute = () => {
    if (audioRef.current) {
      if (isMuted) {
        audioRef.current.volume = volume || 1;
        setIsMuted(false);
      } else {
        audioRef.current.volume = 0;
        setIsMuted(true);
      }
    }
  };

  const handleSpeedChange = (rate: number) => {
    setPlaybackRate(rate);
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  };

  // High Quality WAV Export
  const handleDownloadWav = () => {
    if (!item) return;
    const cleanEmotion = item.emotion.toLowerCase().replace(/[^a-z0-9]/g, '_');
    const filename = `gemini_tts_${item.voice.toLowerCase()}_${cleanEmotion}_studio.wav`;
    triggerFileDownload(item.audioDataUrl, filename);
    setShowExportMenu(false);
  };

  // High Quality MP3 Export (up to 320kbps pure client-side encode)
  const handleDownloadMp3 = async () => {
    if (!item) return;
    setIsEncodingMp3(true);
    try {
      // Yield to let UI show loading state
      await new Promise((r) => setTimeout(r, 20));
      const mp3Blob = wavDataUrlToMp3Blob(item.audioDataUrl, mp3Bitrate);
      const cleanEmotion = item.emotion.toLowerCase().replace(/[^a-z0-9]/g, '_');
      const filename = `gemini_tts_${item.voice.toLowerCase()}_${cleanEmotion}_${mp3Bitrate}k.mp3`;
      triggerFileDownload(mp3Blob, filename);
    } catch (err) {
      console.error('MP3 Encoding error:', err);
      alert('Failed to encode MP3. Downloading lossless WAV instead.');
      handleDownloadWav();
    } finally {
      setIsEncodingMp3(false);
      setShowExportMenu(false);
    }
  };

  // Caption Exports (.SRT, .VTT, .JSON)
  const handleExportSrt = () => {
    if (!item) return;
    const content = cuesToSrt(timedCues);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const filename = `narration_${item.voice.toLowerCase()}_captions.srt`;
    triggerFileDownload(blob, filename);
    setShowCaptionMenu(false);
  };

  const handleExportVtt = () => {
    if (!item) return;
    const content = cuesToWebVtt(timedCues);
    const blob = new Blob([content], { type: 'text/vtt;charset=utf-8' });
    const filename = `narration_${item.voice.toLowerCase()}_captions.vtt`;
    triggerFileDownload(blob, filename);
    setShowCaptionMenu(false);
  };

  const handleExportJson = () => {
    if (!item) return;
    const content = cuesToJson(timedCues, {
      voice: item.voice,
      emotion: item.emotion,
      model: item.model,
      duration: activeDuration,
    });
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const filename = `narration_${item.voice.toLowerCase()}_timing.json`;
    triggerFileDownload(blob, filename);
    setShowCaptionMenu(false);
  };

  const handleCopySrt = () => {
    const content = cuesToSrt(timedCues);
    navigator.clipboard.writeText(content).then(() => {
      setCopiedCaption(true);
      setTimeout(() => setCopiedCaption(false), 2000);
      setShowCaptionMenu(false);
    });
  };

  const formatTime = (seconds: number) => {
    if (isNaN(seconds) || seconds < 0) return '0:00';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  if (!item) {
    return (
      <div
        id="audio-player-empty"
        className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-6 sm:p-8 text-center shadow-xl"
      >
        <div className="w-14 h-14 bg-gradient-to-tr from-indigo-500/20 to-rose-500/20 border border-white/10 rounded-2xl flex items-center justify-center mx-auto mb-4 text-indigo-400 shadow-inner">
          <Sparkles className="w-6 h-6" />
        </div>
        <h3 className="text-base font-semibold text-white mb-1">Studio Ready</h3>
        <p className="text-sm text-slate-400 max-w-md mx-auto leading-relaxed">
          Type your script or dialogue, select an emotion and voice actor, then hit{' '}
          <strong className="text-indigo-300">Synthesize Speech</strong> to hear expressive
          documentary audio with real-time DSP effects.
        </p>
      </div>
    );
  }

  return (
    <div
      id="audio-player-active"
      className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-4 sm:p-6 shadow-2xl space-y-4"
    >
      <audio
        ref={audioRef}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onEnded={handleEnded}
        loop={isLooping}
        preload="auto"
      />

      {/* Header Info & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-500 to-rose-500 text-white flex items-center justify-center font-bold text-sm shadow-md shadow-indigo-900/30 shrink-0">
            {item.voice[0]}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-white text-base truncate">{item.voice}</span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-500/20 text-indigo-300 border border-indigo-500/40">
                {item.emotion}
              </span>
              {effectsConfig.enabled && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  DSP: {effectsConfig.presetId.toUpperCase()}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5 truncate max-w-sm sm:max-w-md">
              &ldquo;{item.text}&rdquo;
            </p>
          </div>
        </div>

        {/* Action Buttons: Audio Effects, Export MP3/WAV, Captions */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Toggle Live DSP Rack */}
          <button
            type="button"
            onClick={() => setShowEffects(!showEffects)}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border transition-all cursor-pointer min-h-[38px] ${
              showEffects
                ? 'bg-indigo-600 text-white border-indigo-500 shadow-md shadow-indigo-950/40'
                : 'bg-white/5 text-slate-300 hover:text-white hover:bg-white/10 border-white/10'
            }`}
            title="Toggle Web Audio Dynamic Effects Rack"
          >
            <Sliders className="w-3.5 h-3.5 text-indigo-300" />
            <span>Audio Effects</span>
          </button>

          {/* Export Audio (.MP3 / .WAV) Dropdown */}
          <div className="relative">
            <button
              id="export-audio-dropdown-btn"
              type="button"
              onClick={() => {
                setShowExportMenu(!showExportMenu);
                setShowCaptionMenu(false);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-gradient-to-r from-indigo-600 to-rose-600 hover:from-indigo-500 hover:to-rose-500 rounded-xl transition-all shadow-md shadow-indigo-950/40 cursor-pointer min-h-[38px]"
              title="Export High Quality Audio (.mp3 or .wav)"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Audio</span>
              <ChevronDown className="w-3 h-3 ml-0.5 opacity-80" />
            </button>

            {showExportMenu && (
              <div className="absolute right-0 top-full mt-2 w-64 bg-[#0f0f29] border border-white/15 rounded-2xl p-2.5 shadow-2xl z-40 space-y-1.5 backdrop-blur-2xl">
                <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 border-b border-white/10 flex items-center justify-between">
                  <span>High-Quality Audio</span>
                  <span className="font-mono text-indigo-300">Studio</span>
                </div>

                {/* Lossless WAV Option */}
                <button
                  type="button"
                  onClick={handleDownloadWav}
                  className="w-full text-left p-2 rounded-xl hover:bg-white/10 transition-colors flex items-center justify-between cursor-pointer group"
                >
                  <div>
                    <div className="text-xs font-semibold text-white group-hover:text-indigo-300 flex items-center gap-1.5">
                      <Music className="w-3.5 h-3.5 text-indigo-400" />
                      <span>Studio WAV (.wav)</span>
                    </div>
                    <p className="text-[10px] text-slate-400">
                      Lossless 24kHz 16-bit uncompressed master
                    </p>
                  </div>
                  <Download className="w-3.5 h-3.5 text-slate-400 group-hover:text-white" />
                </button>

                {/* High-Bitrate MP3 Option */}
                <div className="p-2 rounded-xl bg-white/5 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-rose-400" />
                      <span>Encoded MP3 (.mp3)</span>
                    </div>
                    {/* Bitrate toggle */}
                    <div className="flex items-center gap-1 text-[10px] font-mono">
                      <button
                        type="button"
                        onClick={() => setMp3Bitrate(192)}
                        className={`px-1.5 py-0.5 rounded cursor-pointer ${
                          mp3Bitrate === 192
                            ? 'bg-rose-500/30 text-rose-200 border border-rose-500/50'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        192k
                      </button>
                      <button
                        type="button"
                        onClick={() => setMp3Bitrate(320)}
                        className={`px-1.5 py-0.5 rounded cursor-pointer ${
                          mp3Bitrate === 320
                            ? 'bg-rose-500/30 text-rose-200 border border-rose-500/50 font-bold'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        320k HQ
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleDownloadMp3}
                    disabled={isEncodingMp3}
                    className="w-full py-1.5 px-2.5 rounded-lg bg-gradient-to-r from-rose-600 to-indigo-600 hover:from-rose-500 hover:to-indigo-500 text-white font-medium text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3 h-3" />
                    <span>
                      {isEncodingMp3 ? 'Encoding MP3...' : `Download ${mp3Bitrate}kbps MP3`}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Export Captions (.SRT / .VTT / .JSON) Dropdown */}
          <div className="relative">
            <button
              id="export-captions-dropdown-btn"
              type="button"
              onClick={() => {
                setShowCaptionMenu(!showCaptionMenu);
                setShowExportMenu(false);
              }}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl transition-all cursor-pointer min-h-[38px]"
              title="Export timed subtitles (.srt, .vtt, .json)"
            >
              <Subtitles className="w-3.5 h-3.5 text-indigo-400" />
              <span>Captions</span>
              <ChevronDown className="w-3 h-3 ml-0.5 opacity-80" />
            </button>

            {showCaptionMenu && (
              <div className="absolute right-0 top-full mt-2 w-60 bg-[#0f0f29] border border-white/15 rounded-2xl p-2.5 shadow-2xl z-40 space-y-1 backdrop-blur-2xl">
                <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 border-b border-white/10 flex items-center justify-between">
                  <span>Timed Subtitles</span>
                  <span className="font-mono text-emerald-400">{timedCues.length} cues</span>
                </div>

                {/* SubRip .SRT */}
                <button
                  type="button"
                  onClick={handleExportSrt}
                  className="w-full text-left p-2 rounded-xl hover:bg-white/10 transition-colors flex items-center justify-between cursor-pointer group"
                >
                  <div>
                    <div className="text-xs font-semibold text-white group-hover:text-indigo-300">
                      SubRip Subtitle (.srt)
                    </div>
                    <p className="text-[10px] text-slate-400">Standard video editing subtitle</p>
                  </div>
                  <Download className="w-3.5 h-3.5 text-slate-400 group-hover:text-white" />
                </button>

                {/* WebVTT .VTT */}
                <button
                  type="button"
                  onClick={handleExportVtt}
                  className="w-full text-left p-2 rounded-xl hover:bg-white/10 transition-colors flex items-center justify-between cursor-pointer group"
                >
                  <div>
                    <div className="text-xs font-semibold text-white group-hover:text-indigo-300">
                      WebVTT (.vtt)
                    </div>
                    <p className="text-[10px] text-slate-400">HTML5 web video & YouTube</p>
                  </div>
                  <Download className="w-3.5 h-3.5 text-slate-400 group-hover:text-white" />
                </button>

                {/* JSON Timing */}
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="w-full text-left p-2 rounded-xl hover:bg-white/10 transition-colors flex items-center justify-between cursor-pointer group"
                >
                  <div>
                    <div className="text-xs font-semibold text-white group-hover:text-indigo-300">
                      Timed Cues (.json)
                    </div>
                    <p className="text-[10px] text-slate-400">Raw millisecond cue markers</p>
                  </div>
                  <Download className="w-3.5 h-3.5 text-slate-400 group-hover:text-white" />
                </button>

                {/* Copy to Clipboard */}
                <button
                  type="button"
                  onClick={handleCopySrt}
                  className="w-full text-left p-2 rounded-xl hover:bg-white/10 transition-colors flex items-center justify-between cursor-pointer border-t border-white/5 pt-2 text-indigo-300 hover:text-indigo-200"
                >
                  <div className="text-xs font-medium flex items-center gap-1.5">
                    {copiedCaption ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-300">Copied SRT to Clipboard!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy SRT Text</span>
                      </>
                    )}
                  </div>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Dynamic Audio Effects Rack (Parametric Web Audio DSP) */}
      {showEffects && (
        <div className="transition-all animate-fadeIn">
          <AudioEffectsRack
            config={effectsConfig}
            onChangeConfig={handleConfigChange}
            isPlaying={isPlaying}
          />
        </div>
      )}

      {/* Visualizer Canvas */}
      <div className="relative w-full h-18 bg-black/40 rounded-2xl border border-white/10 flex items-center justify-center overflow-hidden shadow-inner">
        <canvas
          ref={canvasRef}
          width={600}
          height={72}
          className="w-full h-full object-cover"
        />
        <div className="absolute top-2 right-3 text-[10px] font-mono font-medium text-slate-400 bg-black/60 px-2 py-0.5 rounded border border-white/10 backdrop-blur-sm flex items-center gap-2">
          <span>24,000 Hz &bull; 16-bit PCM</span>
          {effectsConfig.radioFilter && (
            <span className="text-amber-300 font-bold">400Hz-3.8kHz</span>
          )}
        </div>
      </div>

      {/* Synchronized Live Teleprompter / Caption Display */}
      {showCaptionViewer && timedCues.length > 0 && (
        <div className="bg-black/30 border border-white/10 rounded-2xl p-3 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-slate-400 font-medium">
            <span className="flex items-center gap-1.5 text-white">
              <Subtitles className="w-3.5 h-3.5 text-indigo-400" />
              <span>Synchronized Subtitle Teleprompter</span>
            </span>
            <span className="font-mono text-indigo-300">
              {currentCue ? `${formatTime(currentCue.startTime)} - ${formatTime(currentCue.endTime)}` : ''}
            </span>
          </div>

          {/* Active Highlight Line */}
          <div className="min-h-[46px] flex items-center justify-center text-center p-2 rounded-xl bg-white/5 border border-indigo-500/20">
            {currentCue ? (
              <p className="text-sm font-medium text-indigo-100 transition-all leading-snug">
                {currentCue.speaker && (
                  <span className="font-bold text-rose-300 mr-1.5">{currentCue.speaker}:</span>
                )}
                &ldquo;{currentCue.text}&rdquo;
              </p>
            ) : (
              <p className="text-xs text-slate-500 italic">Play audio to track synchronized captions...</p>
            )}
          </div>

          {/* Interactive Cue Chips to click and scrub */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full text-[10px] scrollbar-thin">
            {timedCues.map((cue) => {
              const isActive = currentCue?.id === cue.id;
              return (
                <button
                  key={cue.id}
                  type="button"
                  onClick={() => jumpToCue(cue)}
                  className={`px-2 py-1 rounded-lg shrink-0 transition-all cursor-pointer font-mono ${
                    isActive
                      ? 'bg-indigo-600 text-white font-bold shadow-xs'
                      : 'bg-white/5 text-slate-400 hover:text-white hover:bg-white/10'
                  }`}
                  title={`Jump to ${formatTime(cue.startTime)}`}
                >
                  #{cue.id} {formatTime(cue.startTime)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Scrub Bar & Timers */}
      <div className="space-y-1">
        <div className="relative flex items-center">
          <input
            id="audio-scrub-slider"
            type="range"
            min={0}
            max={activeDuration}
            step={0.01}
            value={currentTime}
            onChange={handleSeek}
            className="w-full h-2 bg-white/10 rounded-lg appearance-none cursor-pointer accent-indigo-400 hover:accent-rose-400"
          />
        </div>
        <div className="flex justify-between text-xs font-mono text-slate-400">
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(activeDuration)}</span>
        </div>
      </div>

      {/* Playback Controls Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        {/* Left: Speed presets */}
        <div className="flex items-center gap-1">
          <span className="text-xs text-slate-400 mr-1 hidden sm:inline">Speed:</span>
          {[0.75, 1, 1.25, 1.5].map((rate) => (
            <button
              key={rate}
              type="button"
              onClick={() => handleSpeedChange(rate)}
              className={`px-2.5 py-1 text-xs rounded-lg font-medium transition-all cursor-pointer min-h-[32px] ${
                playbackRate === rate
                  ? 'bg-gradient-to-r from-indigo-600 to-rose-600 text-white shadow-sm font-semibold'
                  : 'text-slate-400 bg-white/5 border border-white/10 hover:bg-white/10 hover:text-white'
              }`}
            >
              {rate}x
            </button>
          ))}
        </div>

        {/* Center: Play / Pause / Replay / Loop */}
        <div className="flex items-center gap-2">
          <button
            id="restart-audio-btn"
            type="button"
            onClick={() => {
              if (audioRef.current) {
                audioRef.current.currentTime = 0;
                setCurrentTime(0);
              }
            }}
            className="p-2.5 text-slate-400 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
            title="Restart track"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            id="play-pause-btn"
            type="button"
            onClick={togglePlay}
            className="flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-600 to-rose-600 hover:from-indigo-500 hover:to-rose-500 text-white shadow-xl shadow-indigo-900/40 active:scale-95 transition-all cursor-pointer"
            title={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? (
              <Pause className="w-5 h-5 fill-current" />
            ) : (
              <Play className="w-5 h-5 fill-current ml-0.5" />
            )}
          </button>

          <button
            id="loop-toggle-btn"
            type="button"
            onClick={() => setIsLooping(!isLooping)}
            className={`p-2.5 rounded-xl border transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center ${
              isLooping
                ? 'text-indigo-300 bg-indigo-500/20 border-indigo-500/50'
                : 'text-slate-400 bg-white/5 border-white/10 hover:text-white hover:bg-white/10'
            }`}
            title={isLooping ? 'Looping enabled' : 'Enable loop'}
          >
            <Repeat className="w-4 h-4" />
          </button>
        </div>

        {/* Right: Volume */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleMute}
            className="p-2 text-slate-400 hover:text-white cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
            title={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted || volume === 0 ? (
              <VolumeX className="w-4 h-4 text-slate-500" />
            ) : (
              <Volume2 className="w-4 h-4 text-slate-300" />
            )}
          </button>
          <input
            id="volume-slider"
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={isMuted ? 0 : volume}
            onChange={handleVolumeChange}
            className="w-16 sm:w-20 h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer accent-indigo-400"
          />
        </div>
      </div>
    </div>
  );
}
