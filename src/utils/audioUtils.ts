/**
 * Converts raw PCM base64 string (16-bit signed, mono, 24000Hz)
 * into a standard RIFF/WAV data URL playable in all modern browsers.
 */
export function pcmBase64ToWavDataUrl(base64Pcm: string, sampleRate = 24000): string {
  // If already a data URL or WAV file
  if (base64Pcm.startsWith('data:audio/wav')) {
    return base64Pcm;
  }

  const binaryString = window.atob(base64Pcm);
  const len = binaryString.length;

  // Check if buffer is already a WAV file (starts with 'RIFF')
  if (len >= 4 && binaryString.slice(0, 4) === 'RIFF') {
    return `data:audio/wav;base64,${base64Pcm}`;
  }

  const numChannels = 1;
  const bitDepth = 16;
  const byteRate = (sampleRate * numChannels * bitDepth) / 8;
  const blockAlign = (numChannels * bitDepth) / 8;
  const subChunk2Size = len;
  const chunkSize = 36 + subChunk2Size;

  const buffer = new ArrayBuffer(44 + len);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  // RIFF chunk descriptor
  writeString(0, 'RIFF');
  view.setUint32(4, chunkSize, true);
  writeString(8, 'WAVE');

  // "fmt " sub-chunk
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // Subchunk1Size (16 for PCM)
  view.setUint16(20, 1, true); // AudioFormat (1 = PCM)
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);

  // "data" sub-chunk
  writeString(36, 'data');
  view.setUint32(40, subChunk2Size, true);

  // Write PCM audio data into buffer
  const uint8 = new Uint8Array(buffer, 44);
  for (let i = 0; i < len; i++) {
    uint8[i] = binaryString.charCodeAt(i);
  }

  // Convert buffer to base64
  let binary = '';
  const bytes = new Uint8Array(buffer);
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + chunk)));
  }

  return `data:audio/wav;base64,${window.btoa(binary)}`;
}
