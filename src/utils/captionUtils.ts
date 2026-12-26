export interface SubtitleCue {
  id: number;
  startTime: number; // in seconds
  endTime: number;   // in seconds
  text: string;
  speaker?: string;
}

/**
 * Formats seconds into SRT timestamp format: HH:MM:SS,mmm
 */
export function formatSrtTimestamp(seconds: number): string {
  const safeSeconds = Math.max(0, seconds);
  const hrs = Math.floor(safeSeconds / 3600);
  const mins = Math.floor((safeSeconds % 3600) / 60);
  const secs = Math.floor(safeSeconds % 60);
  const ms = Math.floor((safeSeconds % 1) * 1000);

  const pad = (n: number, z = 2) => String(n).padStart(z, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)},${pad(ms, 3)}`;
}

/**
 * Formats seconds into WebVTT timestamp format: HH:MM:SS.mmm
 */
export function formatVttTimestamp(seconds: number): string {
  const safeSeconds = Math.max(0, seconds);
  const hrs = Math.floor(safeSeconds / 3600);
  const mins = Math.floor((safeSeconds % 3600) / 60);
  const secs = Math.floor(safeSeconds % 60);
  const ms = Math.floor((safeSeconds % 1) * 1000);

  const pad = (n: number, z = 2) => String(n).padStart(z, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}.${pad(ms, 3)}`;
}

/**
 * Generates accurately timed subtitle cues based on text cadence and total audio duration.
 */
export function generateTimedCues(
  text: string,
  totalDuration: number,
  options?: {
    dialogueLines?: Array<{ speaker: string; text: string }>;
    maxWordsPerCue?: number;
  }
): SubtitleCue[] {
  const maxWords = options?.maxWordsPerCue || 8;
  const duration = Math.max(totalDuration || 1, 1);

  // If we have explicit dialogue lines, distribute across dialogue segments
  if (options?.dialogueLines && options.dialogueLines.length > 0) {
    const lines = options.dialogueLines.filter((l) => l.text.trim().length > 0);
    if (lines.length > 0) {
      // Calculate weight based on text length + punctuation
      const weights = lines.map((line) => {
        const cleanText = line.text.replace(/<[^>]+>/g, '').trim();
        const pauseTagBonus = (line.text.match(/<pause>/gi) || []).length * 15;
        const breathTagBonus = (line.text.match(/<breath>/gi) || []).length * 8;
        return Math.max(cleanText.length + pauseTagBonus + breathTagBonus, 10);
      });

      const totalWeight = weights.reduce((acc, w) => acc + w, 0);
      let currentTime = 0;
      const cues: SubtitleCue[] = [];

      lines.forEach((line, index) => {
        const segDuration = (weights[index] / totalWeight) * duration;
        const startTime = currentTime;
        const endTime = Math.min(currentTime + segDuration, duration);
        currentTime = endTime;

        const cleanText = line.text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        cues.push({
          id: index + 1,
          startTime,
          endTime,
          text: cleanText,
          speaker: line.speaker,
        });
      });

      return cues;
    }
  }

  // Single narration mode: split text into natural subtitle phrases
  // Clean acoustic tags for readability while keeping natural pause weights
  const rawPhrases = splitTextIntoPhrases(text, maxWords);
  if (rawPhrases.length === 0) {
    return [
      {
        id: 1,
        startTime: 0,
        endTime: duration,
        text: text.trim(),
      },
    ];
  }

  // Weight phrases by character count, word count, and punctuation cadence
  const phraseWeights = rawPhrases.map((phrase) => {
    const words = phrase.text.trim().split(/\s+/).length;
    let weight = words * 5 + phrase.text.length;

    // Punctuation bonuses
    if (/[.!?]$/.test(phrase.text.trim())) {
      weight += 12; // End of sentence breath
    } else if (/[,;:—]$/.test(phrase.text.trim())) {
      weight += 6; // Mid-sentence breath
    }
    if (phrase.hadPauseTag) {
      weight += 16;
    }
    return Math.max(weight, 5);
  });

  const totalWeight = phraseWeights.reduce((acc, w) => acc + w, 0);
  let currentTime = 0;
  const cues: SubtitleCue[] = [];

  rawPhrases.forEach((phrase, idx) => {
    const fraction = phraseWeights[idx] / totalWeight;
    const phraseDuration = fraction * duration;

    // Leave a micro gap (0.05s) between subtitles for crisp visual transitions
    const gap = idx < rawPhrases.length - 1 ? 0.05 : 0;
    const startTime = currentTime;
    const endTime = Math.min(currentTime + phraseDuration - gap, duration);
    currentTime = currentTime + phraseDuration;

    cues.push({
      id: idx + 1,
      startTime: Math.round(startTime * 1000) / 1000,
      endTime: Math.round(Math.max(startTime + 0.3, endTime) * 1000) / 1000,
      text: phrase.cleanText,
    });
  });

  return cues;
}

interface RawPhrase {
  text: string;
  cleanText: string;
  hadPauseTag: boolean;
}

function splitTextIntoPhrases(fullText: string, maxWords: number): RawPhrase[] {
  // Split on punctuation or line breaks first
  const sentences = fullText
    .replace(/\r\n/g, '\n')
    .split(/(?<=[.!?…\n])\s+/)
    .filter((s) => s.trim().length > 0);

  const result: RawPhrase[] = [];

  for (const sentence of sentences) {
    const hadPause = /<pause>/i.test(sentence);
    // Remove acoustic tags for subtitles
    const cleanSentence = sentence
      .replace(/<[^>]+>/g, ' ')
      .replace(/\|[^|]+\|/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (!cleanSentence) continue;

    const words = cleanSentence.split(' ');
    if (words.length <= maxWords) {
      result.push({
        text: sentence,
        cleanText: cleanSentence,
        hadPauseTag: hadPause,
      });
    } else {
      // Chunk longer sentences into rhythmic groups
      for (let i = 0; i < words.length; i += maxWords) {
        const chunkWords = words.slice(i, i + maxWords);
        const chunkText = chunkWords.join(' ');
        result.push({
          text: chunkText,
          cleanText: chunkText,
          hadPauseTag: hadPause && i === 0,
        });
      }
    }
  }

  return result;
}

/**
 * Formats cues into standard .SRT string
 */
export function cuesToSrt(cues: SubtitleCue[]): string {
  return cues
    .map((cue) => {
      const speakerPrefix = cue.speaker ? `${cue.speaker}: ` : '';
      return `${cue.id}\n${formatSrtTimestamp(cue.startTime)} --> ${formatSrtTimestamp(
        cue.endTime
      )}\n${speakerPrefix}${cue.text}\n`;
    })
    .join('\n');
}

/**
 * Formats cues into standard WebVTT string (.vtt)
 */
export function cuesToWebVtt(cues: SubtitleCue[]): string {
  const body = cues
    .map((cue) => {
      const speakerPrefix = cue.speaker ? `<v ${cue.speaker}>` : '';
      const speakerSuffix = cue.speaker ? '</v>' : '';
      return `${cue.id}\n${formatVttTimestamp(cue.startTime)} --> ${formatVttTimestamp(
        cue.endTime
      )}\n${speakerPrefix}${cue.text}${speakerSuffix}\n`;
    })
    .join('\n');

  return `WEBVTT - Generated by ExpressVoice AI (Gemini 3.8 TTS)\n\n${body}`;
}

/**
 * Exports JSON formatted subtitles with metadata
 */
export function cuesToJson(cues: SubtitleCue[], metadata?: Record<string, any>): string {
  return JSON.stringify(
    {
      generator: 'ExpressVoice AI',
      timestamp: new Date().toISOString(),
      metadata,
      cues,
    },
    null,
    2
  );
}
