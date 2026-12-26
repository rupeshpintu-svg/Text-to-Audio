import { AudioEffectsConfig, ReverbPreset } from '../components/AudioEffectsRack';

export class AudioDspEngine {
  private ctx: AudioContext | null = null;
  private sourceNode: MediaElementAudioSourceNode | null = null;
  private analyserNode: AnalyserNode | null = null;

  // Filter nodes
  private radioHpFilter: BiquadFilterNode | null = null;
  private radioLpFilter: BiquadFilterNode | null = null;
  private warmthFilter: BiquadFilterNode | null = null;
  private airFilter: BiquadFilterNode | null = null;
  private compressorNode: DynamicsCompressorNode | null = null;

  // Reverb nodes
  private convolverNode: ConvolverNode | null = null;
  private dryGainNode: GainNode | null = null;
  private reverbGainNode: GainNode | null = null;
  private masterGainNode: GainNode | null = null;

  private currentReverbType: ReverbPreset = 'booth';
  private reverbBuffers: Map<ReverbPreset, AudioBuffer> = new Map();

  /**
   * Initializes or attaches to an HTMLAudioElement.
   */
  public attach(audioEl: HTMLAudioElement, initialConfig: AudioEffectsConfig): AnalyserNode | null {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }

      if (!this.sourceNode) {
        this.sourceNode = this.ctx.createMediaElementSource(audioEl);
      }

      // Create Analyser
      this.analyserNode = this.ctx.createAnalyser();
      this.analyserNode.fftSize = 128;
      this.analyserNode.smoothingTimeConstant = 0.8;

      // Create Radio Bandpass filters (HP + LP)
      this.radioHpFilter = this.ctx.createBiquadFilter();
      this.radioHpFilter.type = 'highpass';
      this.radioHpFilter.frequency.value = 20; // bypass default

      this.radioLpFilter = this.ctx.createBiquadFilter();
      this.radioLpFilter.type = 'lowpass';
      this.radioLpFilter.frequency.value = 20000; // bypass default

      // Create Warmth (Low Shelf at 140Hz)
      this.warmthFilter = this.ctx.createBiquadFilter();
      this.warmthFilter.type = 'lowshelf';
      this.warmthFilter.frequency.value = 140;
      this.warmthFilter.gain.value = initialConfig.warmthDb;

      // Create Air & Clarity (High Shelf at 8000Hz)
      this.airFilter = this.ctx.createBiquadFilter();
      this.airFilter.type = 'highshelf';
      this.airFilter.frequency.value = 8000;
      this.airFilter.gain.value = initialConfig.airDb;

      // Create Dynamics Compressor
      this.compressorNode = this.ctx.createDynamicsCompressor();
      this.compressorNode.threshold.value = -16;
      this.compressorNode.knee.value = 10;
      this.compressorNode.ratio.value = 3.5;
      this.compressorNode.attack.value = 0.003;
      this.compressorNode.release.value = 0.2;

      // Reverb Convolver & Gains
      this.convolverNode = this.ctx.createConvolver();
      this.convolverNode.buffer = this.getReverbBuffer(initialConfig.reverbType);
      this.currentReverbType = initialConfig.reverbType;

      this.dryGainNode = this.ctx.createGain();
      this.dryGainNode.gain.value = 1 - initialConfig.reverbMix * 0.5;

      this.reverbGainNode = this.ctx.createGain();
      this.reverbGainNode.gain.value = initialConfig.reverbMix;

      this.masterGainNode = this.ctx.createGain();
      this.masterGainNode.gain.value = 1;

      // Build Audio Graph:
      // Source -> Radio HP -> Radio LP -> Warmth -> Air -> Compressor ->
      // Split into:
      //   -> Dry Gain -> Analyser -> Master -> Destination
      //   -> Convolver -> Reverb Gain -> Analyser -> Master -> Destination

      this.sourceNode.connect(this.radioHpFilter);
      this.radioHpFilter.connect(this.radioLpFilter);
      this.radioLpFilter.connect(this.warmthFilter);
      this.warmthFilter.connect(this.airFilter);
      this.airFilter.connect(this.compressorNode);

      // Split to dry & wet
      this.compressorNode.connect(this.dryGainNode);
      this.compressorNode.connect(this.convolverNode);
      this.convolverNode.connect(this.reverbGainNode);

      // Merge to analyser
      this.dryGainNode.connect(this.analyserNode);
      this.reverbGainNode.connect(this.analyserNode);

      // Analyser to master and speakers
      this.analyserNode.connect(this.masterGainNode);
      this.masterGainNode.connect(this.ctx.destination);

      // Apply initial dynamic params
      this.applyConfig(initialConfig);

      return this.analyserNode;
    } catch (e) {
      console.warn('AudioDspEngine setup failed (may already be attached):', e);
      return this.analyserNode;
    }
  }

  /**
   * Resumes AudioContext if suspended (browser autoplay policy)
   */
  public async resume(): Promise<void> {
    if (this.ctx && this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  /**
   * Dynamically applies effect updates with smooth audio ramps (no popping or lag)
   */
  public applyConfig(config: AudioEffectsConfig): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const ramp = 0.04; // 40ms smooth transition

    // 1. Warmth
    if (this.warmthFilter) {
      this.warmthFilter.gain.setTargetAtTime(config.warmthDb, now, ramp);
    }

    // 2. Air
    if (this.airFilter) {
      this.airFilter.gain.setTargetAtTime(config.airDb, now, ramp);
    }

    // 3. Radio Bandpass
    if (this.radioHpFilter && this.radioLpFilter) {
      if (config.radioFilter) {
        this.radioHpFilter.frequency.setTargetAtTime(420, now, ramp);
        this.radioHpFilter.Q.setTargetAtTime(1.5, now, ramp);
        this.radioLpFilter.frequency.setTargetAtTime(3600, now, ramp);
        this.radioLpFilter.Q.setTargetAtTime(1.5, now, ramp);
      } else {
        this.radioHpFilter.frequency.setTargetAtTime(20, now, ramp);
        this.radioHpFilter.Q.setTargetAtTime(0.7, now, ramp);
        this.radioLpFilter.frequency.setTargetAtTime(20000, now, ramp);
        this.radioLpFilter.Q.setTargetAtTime(0.7, now, ramp);
      }
    }

    // 4. Dynamics Compression
    if (this.compressorNode) {
      if (config.compression) {
        this.compressorNode.threshold.setTargetAtTime(-18, now, ramp);
        this.compressorNode.ratio.setTargetAtTime(4.0, now, ramp);
      } else {
        this.compressorNode.threshold.setTargetAtTime(0, now, ramp);
        this.compressorNode.ratio.setTargetAtTime(1.0, now, ramp);
      }
    }

    // 5. Reverb Buffer type
    if (this.convolverNode && config.reverbType !== this.currentReverbType) {
      this.convolverNode.buffer = this.getReverbBuffer(config.reverbType);
      this.currentReverbType = config.reverbType;
    }

    // 6. Reverb Mix (Dry / Wet)
    if (this.dryGainNode && this.reverbGainNode) {
      const wet = Math.max(0, Math.min(1, config.reverbMix));
      const dry = Math.max(0, 1 - wet * 0.4);
      this.dryGainNode.gain.setTargetAtTime(dry, now, ramp);
      this.reverbGainNode.gain.setTargetAtTime(wet, now, ramp);
    }
  }

  /**
   * Synthetically generates realistic impulse response buffers for convolution reverb.
   */
  private getReverbBuffer(preset: ReverbPreset): AudioBuffer {
    if (this.reverbBuffers.has(preset)) {
      return this.reverbBuffers.get(preset)!;
    }

    const sampleRate = this.ctx ? this.ctx.sampleRate : 44100;
    let lengthSeconds = 0.5;
    let decayRate = 3.0;
    let reverse = false;

    switch (preset) {
      case 'booth':
        lengthSeconds = 0.25;
        decayRate = 8.0;
        break;
      case 'hall':
        lengthSeconds = 2.4;
        decayRate = 2.2;
        break;
      case 'abyss':
        lengthSeconds = 4.0;
        decayRate = 1.3;
        break;
      case 'chamber':
        lengthSeconds = 1.2;
        decayRate = 3.5;
        break;
    }

    const numSamples = Math.floor(sampleRate * lengthSeconds);
    const audioBuffer = (this.ctx || new AudioContext()).createBuffer(2, numSamples, sampleRate);

    const left = audioBuffer.getChannelData(0);
    const right = audioBuffer.getChannelData(1);

    for (let i = 0; i < numSamples; i++) {
      const t = i / numSamples;
      // Exponential decay envelope
      const env = Math.exp(-t * decayRate);

      // Stereo noise with subtle decorrelation
      const noiseL = (Math.random() * 2 - 1) * env;
      const noiseR = (Math.random() * 2 - 1) * env;

      // Add a couple of early reflection spikes
      const earlyRef = i === Math.floor(sampleRate * 0.012) ? 0.3 : 0;

      left[i] = noiseL + earlyRef;
      right[i] = noiseR + earlyRef * 0.8;
    }

    this.reverbBuffers.set(preset, audioBuffer);
    return audioBuffer;
  }
}
