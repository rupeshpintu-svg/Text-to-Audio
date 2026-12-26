import { Mp3Encoder } from '@breezystack/lamejs';

/**
 * Parses WAV audio data from a Base64 data URL or raw Base64 string
 * into PCM samples suitable for processing or encoding.
 */
export function extractPcmFromWavDataUrl(wavDataUrl: string): {
  samples: Int16Array;
  sampleRate: number;
  channels: number;
} {
  const base64Index = wavDataUrl.indexOf('base64,');
  const base64 = base64Index !== -1 ? wavDataUrl.substring(base64Index + 7) : wavDataUrl;
  const binaryString = window.atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }

  const dataView = new DataView(bytes.buffer);

  // Check RIFF header
  const isRiff =
    bytes[0] === 82 && bytes[1] === 73 && bytes[2] === 70 && bytes[3] === 70; // 'RIFF'

  let sampleRate = 24000;
  let channels = 1;
  let pcmOffset = 44;

  if (isRiff && len > 44) {
    channels = dataView.getUint16(22, true);
    sampleRate = dataView.getUint32(24, true);

    // Find "data" chunk
    let offset = 12;
    while (offset < len - 8) {
      const chunkId =
        String.fromCharCode(bytes[offset]) +
        String.fromCharCode(bytes[offset + 1]) +
        String.fromCharCode(bytes[offset + 2]) +
        String.fromCharCode(bytes[offset + 3]);
      const chunkSize = dataView.getUint32(offset + 4, true);

      if (chunkId === 'data') {
        pcmOffset = offset + 8;
        break;
      }
      offset += 8 + chunkSize;
    }
  }

  // Extract 16-bit PCM samples
  const pcmBytes = bytes.subarray(pcmOffset);
  const sampleCount = Math.floor(pcmBytes.length / 2);
  const samples = new Int16Array(sampleCount);
  const pcmView = new DataView(pcmBytes.buffer, pcmBytes.byteOffset, pcmBytes.byteLength);

  for (let i = 0; i < sampleCount; i++) {
    samples[i] = pcmView.getInt16(i * 2, true);
  }

  return { samples, sampleRate, channels };
}

/**
 * Encodes PCM samples to high-quality MP3 (up to 320kbps) using @breezystack/lamejs.
 */
export function pcmToMp3Blob(
  samples: Int16Array,
  sampleRate = 24000,
  bitrateKbps: 192 | 256 | 320 = 320
): Blob {
  const mp3encoder = new Mp3Encoder(1, sampleRate, bitrateKbps);
  const mp3Data: Uint8Array[] = [];

  const sampleBlockSize = 1152;
  const numBlocks = Math.ceil(samples.length / sampleBlockSize);

  for (let i = 0; i < numBlocks; i++) {
    const chunk = samples.subarray(i * sampleBlockSize, (i + 1) * sampleBlockSize);
    const mp3buf = mp3encoder.encodeBuffer(chunk);
    if (mp3buf.length > 0) {
      mp3Data.push(new Uint8Array(mp3buf));
    }
  }

  const endBuf = mp3encoder.flush();
  if (endBuf.length > 0) {
    mp3Data.push(new Uint8Array(endBuf));
  }

  return new Blob(mp3Data, { type: 'audio/mp3' });
}

/**
 * Convert WAV Data URL directly to High-Quality MP3 Blob
 */
export function wavDataUrlToMp3Blob(
  wavDataUrl: string,
  bitrateKbps: 192 | 256 | 320 = 320
): Blob {
  const { samples, sampleRate } = extractPcmFromWavDataUrl(wavDataUrl);
  return pcmToMp3Blob(samples, sampleRate, bitrateKbps);
}

/**
 * Triggers browser download for a Blob or Data URL
 */
export function triggerFileDownload(blobOrUrl: Blob | string, filename: string): void {
  const url = typeof blobOrUrl === 'string' ? blobOrUrl : URL.createObjectURL(blobOrUrl);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  if (typeof blobOrUrl !== 'string') {
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
}
