interface VehicleAudioNodes {
  engMainOsc: OscillatorNode;
  engHalfOsc: OscillatorNode;
  engCamOsc: OscillatorNode;
  flutterLfo: OscillatorNode;
  flutterGain: GainNode;
  engShaper: WaveShaperNode;
  engLowFilter: BiquadFilterNode;
  engBarkFilter: BiquadFilterNode;
  engGain: GainNode;
  valvetrainSrc: AudioBufferSourceNode;
  valvetrainFilter: BiquadFilterNode;
  valvetrainGain: GainNode;
  roadSrc: AudioBufferSourceNode;
  roadFilter: BiquadFilterNode;
  roadGain: GainNode;
  skidSrc: AudioBufferSourceNode;
  skidFilterA: BiquadFilterNode;
  skidFilterB: BiquadFilterNode;
  skidGain: GainNode;
  reverbSend: GainNode;
}

interface AmbientAudioNodes {
  surfaceSrc: AudioBufferSourceNode;
  surfaceFilter: BiquadFilterNode;
  surfaceLfo: OscillatorNode;
  surfaceLfoGain: GainNode;
  surfaceGain: GainNode;
  tunnelSrc: AudioBufferSourceNode;
  tunnelFilter: BiquadFilterNode;
  tunnelGain: GainNode;
}

interface RainAudioNodes {
  rainSrc: AudioBufferSourceNode;
  rainFilter: BiquadFilterNode;
  rainGain: GainNode;
}

interface SirenAudioNodes {
  sirenOsc: OscillatorNode;
  sirenLfo: OscillatorNode;
  sirenLfoGain: GainNode;
  sirenFilter: BiquadFilterNode;
  sirenGain: GainNode;
}

interface ModalPartial {
  freq: number;
  gain: number;
  decay: number;
  type?: OscillatorType;
}

function createSaturationCurve(drive: number, samples = 1024): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  const norm = Math.tanh(drive);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / (samples - 1) - 1;
    // Slight even-order asymmetry for warm mechanical/combustion character
    curve[i] = Math.tanh((x + 0.04 * x * x) * drive) / norm;
  }
  return curve;
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterSaturator: WaveShaperNode | null = null;
  private masterGain: GainNode | null = null;
  private streetReverb: ConvolverNode | null = null;
  private streetReverbGain: GainNode | null = null;
  private undergroundReverb: ConvolverNode | null = null;
  private undergroundReverbGain: GainNode | null = null;

  private whiteNoiseBuf: AudioBuffer | null = null;
  private pinkNoiseBuf: AudioBuffer | null = null;
  private brownNoiseBuf: AudioBuffer | null = null;
  private crackleNoiseBuf: AudioBuffer | null = null;

  private satWarmCurve: Float32Array<ArrayBuffer> | null = null;
  private satHotCurve: Float32Array<ArrayBuffer> | null = null;

  private muted = false;
  private vehicleNodes: VehicleAudioNodes | null = null;
  private ambientNodes: AmbientAudioNodes | null = null;
  private rainNodes: RainAudioNodes | null = null;
  private sirenNodes: SirenAudioNodes | null = null;

  setMuted(m: boolean) {
    this.muted = m;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : 0.94, this.ctx.currentTime, 0.02);
    }
    if (m) {
      this.silenceVehicleNodes();
      this.silenceAmbientNodes();
      this.silenceWeatherNodes();
      this.silenceSirenNodes();
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();

        const masterSaturator = ctx.createWaveShaper();
        this.satWarmCurve = createSaturationCurve(1.45);
        this.satHotCurve = createSaturationCurve(3.4);
        masterSaturator.curve = this.satWarmCurve;
        masterSaturator.oversample = '2x';

        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.setValueAtTime(-12, ctx.currentTime);
        compressor.knee.setValueAtTime(16, ctx.currentTime);
        compressor.ratio.setValueAtTime(4.5, ctx.currentTime);
        compressor.attack.setValueAtTime(0.002, ctx.currentTime);
        compressor.release.setValueAtTime(0.14, ctx.currentTime);

        const masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(this.muted ? 0 : 0.94, ctx.currentTime);

        // Acoustic Environment Convolvers (Street Slapback + Subterranean Vault)
        const streetReverb = ctx.createConvolver();
        streetReverb.buffer = this.buildImpulseResponse(ctx, 0.58, 9.2, [0.017, 0.036, 0.061, 0.094]);
        const streetReverbGain = ctx.createGain();
        streetReverbGain.gain.setValueAtTime(0.75, ctx.currentTime);

        const undergroundReverb = ctx.createConvolver();
        undergroundReverb.buffer = this.buildImpulseResponse(
          ctx,
          1.35,
          3.4,
          [0.013, 0.027, 0.049, 0.078, 0.118],
        );
        const undergroundReverbGain = ctx.createGain();
        undergroundReverbGain.gain.setValueAtTime(0.85, ctx.currentTime);

        masterSaturator.connect(compressor);
        streetReverb.connect(streetReverbGain);
        streetReverbGain.connect(compressor);
        undergroundReverb.connect(undergroundReverbGain);
        undergroundReverbGain.connect(compressor);

        compressor.connect(masterGain);
        masterGain.connect(ctx.destination);

        this.ctx = ctx;
        this.masterSaturator = masterSaturator;
        this.compressor = compressor;
        this.masterGain = masterGain;
        this.streetReverb = streetReverb;
        this.streetReverbGain = streetReverbGain;
        this.undergroundReverb = undergroundReverb;
        this.undergroundReverbGain = undergroundReverbGain;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private get output(): AudioNode {
    return this.masterSaturator ?? this.compressor ?? this.ctx!.destination;
  }

  private buildImpulseResponse(
    ctx: AudioContext,
    durationSec: number,
    decayRate: number,
    earlyTapSeconds: number[],
  ): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buf = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const t = i / ctx.sampleRate;
        const env = Math.exp(-t * decayRate);
        const white = Math.random() * 2 - 1;
        // Air absorption low-pass progressive damping
        const damp = Math.max(0.08, 0.55 - t * 0.35);
        lp = lp + damp * (white - lp);
        data[i] = lp * env * 0.34;
      }
      earlyTapSeconds.forEach((tapSec, idx) => {
        const chOffset = ch === 0 ? 0 : 0.0028 + idx * 0.0012;
        const sampleIdx = Math.floor((tapSec + chOffset) * ctx.sampleRate);
        if (sampleIdx > 0 && sampleIdx < length - 4) {
          const amp = (0.42 / (idx + 1.2)) * (idx % 2 === 0 ? 1 : -0.85);
          data[sampleIdx] += amp;
          data[sampleIdx + 1] += amp * 0.55;
          data[sampleIdx + 2] += amp * 0.25;
        }
      });
    }
    return buf;
  }

  private getNoiseBuffer(
    ctx: AudioContext,
    kind: 'white' | 'pink' | 'brown' | 'crackle' = 'white',
  ): AudioBuffer {
    if (kind === 'white' && this.whiteNoiseBuf) return this.whiteNoiseBuf;
    if (kind === 'pink' && this.pinkNoiseBuf) return this.pinkNoiseBuf;
    if (kind === 'brown' && this.brownNoiseBuf) return this.brownNoiseBuf;
    if (kind === 'crackle' && this.crackleNoiseBuf) return this.crackleNoiseBuf;

    const length = Math.floor(ctx.sampleRate * 2.0);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    if (kind === 'pink') {
      let b0 = 0,
        b1 = 0,
        b2 = 0,
        b3 = 0,
        b4 = 0,
        b5 = 0,
        b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;
      }
      this.pinkNoiseBuf = buffer;
    } else if (kind === 'brown') {
      let last = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.025 * white) / 1.025;
        data[i] = Math.max(-1, Math.min(1, last * 3.4));
      }
      this.brownNoiseBuf = buffer;
    } else if (kind === 'crackle') {
      let last = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        last = 0.82 * last + 0.18 * white;
        const grain = Math.random() < 0.032 ? (Math.random() * 2 - 1) * 0.95 : 0;
        data[i] = Math.max(-1, Math.min(1, last * 0.42 + grain));
      }
      this.crackleNoiseBuf = buffer;
    } else {
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.whiteNoiseBuf = buffer;
    }

    return buffer;
  }

  private jitter(base: number, spread = 0.07): number {
    return base * (1 + (Math.random() * 2 - 1) * spread);
  }

  private connectWithSpace(
    ctx: AudioContext,
    node: AudioNode,
    streetSend = 0,
    undergroundSend = 0,
  ) {
    node.connect(this.output);
    if (streetSend > 0.001 && this.streetReverb) {
      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(streetSend, ctx.currentTime);
      node.connect(sGain);
      sGain.connect(this.streetReverb);
    }
    if (undergroundSend > 0.001 && this.undergroundReverb) {
      const uGain = ctx.createGain();
      uGain.gain.setValueAtTime(undergroundSend, ctx.currentTime);
      node.connect(uGain);
      uGain.connect(this.undergroundReverb);
    }
  }

  private playFilteredNoise(
    ctx: AudioContext,
    startTime: number,
    dur: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    q: number,
    peakGain: number,
    kind: 'white' | 'pink' | 'brown' | 'crackle' = 'white',
    opts?: {
      attackSec?: number;
      streetSend?: number;
      undergroundSend?: number;
      saturate?: boolean;
    },
  ) {
    const safeDur = Math.max(0.012, dur);
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx, kind);
    const offset = Math.random() * Math.max(0.05, src.buffer.duration - safeDur - 0.05);

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(Math.max(25, freqStart), startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), startTime + safeDur);
    filter.Q.setValueAtTime(Math.max(0.2, q), startTime);

    const gain = ctx.createGain();
    const atk = Math.min(opts?.attackSec ?? 0.004, safeDur * 0.35);
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, peakGain), startTime + atk);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + safeDur);

    src.connect(filter);
    let tail: AudioNode = gain;
    if (opts?.saturate && this.satHotCurve) {
      const shaper = ctx.createWaveShaper();
      shaper.curve = this.satHotCurve;
      filter.connect(shaper);
      shaper.connect(gain);
    } else {
      filter.connect(gain);
    }

    this.connectWithSpace(ctx, tail, opts?.streetSend ?? 0, opts?.undergroundSend ?? 0);
    src.start(startTime, offset, safeDur + 0.02);
    src.stop(startTime + safeDur + 0.03);
  }

  /**
   * Short (<45ms) physically damped membrane / chassis pressure impulse —
   * avoids audible cartoon oscillator pitch sweeps.
   */
  private playDampedBodyPulse(
    ctx: AudioContext,
    startTime: number,
    freqStart: number,
    freqEnd: number,
    durSec: number,
    peakGain: number,
    type: OscillatorType = 'sine',
    streetSend = 0,
    undergroundSend = 0,
  ) {
    const safeDur = Math.max(0.015, durSec);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(25, freqStart), startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + safeDur * 0.72);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, peakGain), startTime + 0.0025);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + safeDur);

    osc.connect(gain);
    this.connectWithSpace(ctx, gain, streetSend, undergroundSend);
    osc.start(startTime);
    osc.stop(startTime + safeDur + 0.01);
  }

  /**
   * Inharmonic modal resonance bank for real metal, iron, glass, plastic & bell transients.
   */
  private playModalResonance(
    ctx: AudioContext,
    startTime: number,
    partials: ModalPartial[],
    streetSend = 0,
    undergroundSend = 0,
  ) {
    partials.forEach((p) => {
      const safeDecay = Math.max(0.012, p.decay);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = p.type ?? 'sine';
      osc.frequency.setValueAtTime(Math.max(30, p.freq), startTime);
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(Math.max(0.0002, p.gain), startTime + 0.0015);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + safeDecay);
      osc.connect(gain);
      this.connectWithSpace(ctx, gain, streetSend, undergroundSend);
      osc.start(startTime);
      osc.stop(startTime + safeDecay + 0.01);
    });
  }

  private silenceVehicleNodes() {
    if (!this.ctx || !this.vehicleNodes) return;
    const now = this.ctx.currentTime;
    const n = this.vehicleNodes;
    n.engGain.gain.setTargetAtTime(0, now, 0.05);
    n.valvetrainGain.gain.setTargetAtTime(0, now, 0.04);
    n.roadGain.gain.setTargetAtTime(0, now, 0.05);
    n.skidGain.gain.setTargetAtTime(0, now, 0.04);
    n.reverbSend.gain.setTargetAtTime(0, now, 0.05);
  }

  private silenceAmbientNodes() {
    if (!this.ctx || !this.ambientNodes) return;
    const now = this.ctx.currentTime;
    this.ambientNodes.surfaceGain.gain.setTargetAtTime(0, now, 0.08);
    this.ambientNodes.tunnelGain.gain.setTargetAtTime(0, now, 0.08);
  }

  private silenceWeatherNodes() {
    if (!this.ctx || !this.rainNodes) return;
    const now = this.ctx.currentTime;
    this.rainNodes.rainGain.gain.setTargetAtTime(0, now, 0.08);
  }

  private silenceSirenNodes() {
    if (!this.ctx || !this.sirenNodes) return;
    const now = this.ctx.currentTime;
    this.sirenNodes.sirenGain.gain.setTargetAtTime(0, now, 0.08);
  }

  updateAmbientAudio(active: boolean, isUnderground: boolean, paused: boolean) {
    if (this.muted || paused || !active) {
      this.silenceAmbientNodes();
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (!this.ambientNodes) {
      const now = ctx.currentTime;

      // Subtle urban street air / breeze bed
      const surfaceSrc = ctx.createBufferSource();
      surfaceSrc.buffer = this.getNoiseBuffer(ctx, 'brown');
      surfaceSrc.loop = true;

      const surfaceFilter = ctx.createBiquadFilter();
      surfaceFilter.type = 'lowpass';
      surfaceFilter.frequency.setValueAtTime(175, now);
      surfaceFilter.Q.setValueAtTime(0.65, now);

      const surfaceLfo = ctx.createOscillator();
      surfaceLfo.type = 'sine';
      surfaceLfo.frequency.setValueAtTime(0.14, now);
      const surfaceLfoGain = ctx.createGain();
      surfaceLfoGain.gain.setValueAtTime(42, now);
      surfaceLfo.connect(surfaceLfoGain);
      surfaceLfoGain.connect(surfaceFilter.frequency);

      const surfaceGain = ctx.createGain();
      surfaceGain.gain.setValueAtTime(0.0001, now);

      surfaceSrc.connect(surfaceFilter);
      surfaceFilter.connect(surfaceGain);
      surfaceGain.connect(this.output);
      surfaceSrc.start(now);
      surfaceLfo.start(now);

      // Cool concrete sewer/tunnel ventilation draft
      const tunnelSrc = ctx.createBufferSource();
      tunnelSrc.buffer = this.getNoiseBuffer(ctx, 'pink');
      tunnelSrc.loop = true;

      const tunnelFilter = ctx.createBiquadFilter();
      tunnelFilter.type = 'bandpass';
      tunnelFilter.frequency.setValueAtTime(220, now);
      tunnelFilter.Q.setValueAtTime(1.4, now);

      const tunnelGain = ctx.createGain();
      tunnelGain.gain.setValueAtTime(0.0001, now);

      tunnelSrc.connect(tunnelFilter);
      tunnelFilter.connect(tunnelGain);
      tunnelGain.connect(this.output);
      if (this.undergroundReverb) {
        const ugTap = ctx.createGain();
        ugTap.gain.setValueAtTime(0.35, now);
        tunnelGain.connect(ugTap);
        ugTap.connect(this.undergroundReverb);
      }
      tunnelSrc.start(now);

      this.ambientNodes = {
        surfaceSrc,
        surfaceFilter,
        surfaceLfo,
        surfaceLfoGain,
        surfaceGain,
        tunnelSrc,
        tunnelFilter,
        tunnelGain,
      };
    }

    const now = ctx.currentTime;
    const n = this.ambientNodes;
    n.surfaceGain.gain.setTargetAtTime(isUnderground ? 0.0001 : 0.022, now, 0.25);
    n.tunnelGain.gain.setTargetAtTime(isUnderground ? 0.036 : 0.0001, now, 0.25);
  }

  updateWeatherAudio(
    isRaining: boolean,
    wetness: number,
    isUnderground: boolean,
    paused: boolean,
  ) {
    if (this.muted || paused || !isRaining || isUnderground) {
      this.silenceWeatherNodes();
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (!this.rainNodes) {
      const now = ctx.currentTime;
      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = this.getNoiseBuffer(ctx, 'pink');
      rainSrc.loop = true;

      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.setValueAtTime(1450, now);
      rainFilter.Q.setValueAtTime(1.1, now);

      const rainGain = ctx.createGain();
      rainGain.gain.setValueAtTime(0.0001, now);

      rainSrc.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(this.output);
      if (this.streetReverb) {
        const revSend = ctx.createGain();
        revSend.gain.setValueAtTime(0.18, now);
        rainGain.connect(revSend);
        revSend.connect(this.streetReverb);
      }
      rainSrc.start(now);

      this.rainNodes = { rainSrc, rainFilter, rainGain };
    }

    const now = ctx.currentTime;
    const targetGain = Math.min(0.065, Math.max(0.005, wetness * 0.055));
    this.rainNodes.rainGain.gain.setTargetAtTime(targetGain, now, 0.15);
    this.rainNodes.rainFilter.frequency.setTargetAtTime(1200 + wetness * 600, now, 0.2);
  }

  playThunder() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Distant explosive thunder crack + long subterranean/street reverb tail
    this.playFilteredNoise(ctx, now, 0.35, 'lowpass', 450, 75, 1.4, 0.28, 'brown', {
      attackSec: 0.02,
      saturate: true,
      streetSend: 0.65,
    });
    this.playDampedBodyPulse(ctx, now + 0.01, 75, 24, 0.42, 0.32, 'sine', 0.45);
    this.playFilteredNoise(ctx, now + 0.12, 1.8, 'lowpass', 280, 45, 0.8, 0.22, 'brown', {
      attackSec: 0.15,
      streetSend: 0.75,
    });
  }

  updatePoliceSirens(
    sirenActive: boolean,
    wantedLevel: number,
    isUnderground: boolean,
    paused: boolean,
  ) {
    if (this.muted || paused || !sirenActive || wantedLevel <= 0 || isUnderground) {
      this.silenceSirenNodes();
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (!this.sirenNodes) {
      const now = ctx.currentTime;
      const sirenOsc = ctx.createOscillator();
      sirenOsc.type = 'sawtooth';
      sirenOsc.frequency.setValueAtTime(680, now);

      const sirenLfo = ctx.createOscillator();
      sirenLfo.type = 'sine';
      sirenLfo.frequency.setValueAtTime(0.45, now); // Dual-tone European police siren cycle

      const sirenLfoGain = ctx.createGain();
      sirenLfoGain.gain.setValueAtTime(260, now);
      sirenLfo.connect(sirenLfoGain);
      sirenLfoGain.connect(sirenOsc.frequency);

      const sirenFilter = ctx.createBiquadFilter();
      sirenFilter.type = 'bandpass';
      sirenFilter.frequency.setValueAtTime(850, now);
      sirenFilter.Q.setValueAtTime(2.2, now);

      const sirenGain = ctx.createGain();
      sirenGain.gain.setValueAtTime(0.0001, now);

      sirenOsc.connect(sirenFilter);
      sirenFilter.connect(sirenGain);
      sirenGain.connect(this.output);
      if (this.streetReverb) {
        const revSend = ctx.createGain();
        revSend.gain.setValueAtTime(0.35, now);
        sirenGain.connect(revSend);
        revSend.connect(this.streetReverb);
      }
      sirenOsc.start(now);
      sirenLfo.start(now);

      this.sirenNodes = { sirenOsc, sirenLfo, sirenLfoGain, sirenFilter, sirenGain };
    }

    const now = ctx.currentTime;
    const vol = Math.min(0.055, 0.015 + wantedLevel * 0.008);
    this.sirenNodes.sirenGain.gain.setTargetAtTime(vol, now, 0.12);
  }

  updateVehicleAudio(
    driving: boolean,
    speedAbs: number,
    throttle: number,
    paused: boolean,
    driftSlip = 0,
    isUnderground = false,
    isBraking = false,
  ) {
    if (this.muted || paused || !driving) {
      this.silenceVehicleNodes();
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (!this.vehicleNodes) {
      const now = ctx.currentTime;
      const engMainOsc = ctx.createOscillator();
      const engHalfOsc = ctx.createOscillator();
      const engCamOsc = ctx.createOscillator();
      engMainOsc.type = 'sawtooth';
      engHalfOsc.type = 'triangle';
      engCamOsc.type = 'sawtooth';
      engMainOsc.frequency.setValueAtTime(44, now);
      engHalfOsc.frequency.setValueAtTime(22, now);
      engCamOsc.frequency.setValueAtTime(88.4, now);

      // Idle combustion irregularity / cam lope LFO
      const flutterLfo = ctx.createOscillator();
      flutterLfo.type = 'sine';
      flutterLfo.frequency.setValueAtTime(7.5, now);
      const flutterGain = ctx.createGain();
      flutterGain.gain.setValueAtTime(1.4, now);
      flutterLfo.connect(flutterGain);
      flutterGain.connect(engMainOsc.frequency);
      flutterGain.connect(engCamOsc.frequency);

      const engShaper = ctx.createWaveShaper();
      engShaper.curve = this.satHotCurve ?? createSaturationCurve(2.8);

      const engLowFilter = ctx.createBiquadFilter();
      engLowFilter.type = 'lowpass';
      engLowFilter.frequency.setValueAtTime(165, now);
      engLowFilter.Q.setValueAtTime(1.6, now);

      const engBarkFilter = ctx.createBiquadFilter();
      engBarkFilter.type = 'peaking';
      engBarkFilter.frequency.setValueAtTime(310, now);
      engBarkFilter.Q.setValueAtTime(1.2, now);
      engBarkFilter.gain.setValueAtTime(4.5, now);

      const engGain = ctx.createGain();
      engGain.gain.setValueAtTime(0.0001, now);

      const reverbSend = ctx.createGain();
      reverbSend.gain.setValueAtTime(0.14, now);

      engMainOsc.connect(engShaper);
      engHalfOsc.connect(engLowFilter);
      engCamOsc.connect(engShaper);
      engShaper.connect(engBarkFilter);
      engBarkFilter.connect(engLowFilter);
      engLowFilter.connect(engGain);
      engGain.connect(this.output);
      engGain.connect(reverbSend);
      if (this.streetReverb) reverbSend.connect(this.streetReverb);

      engMainOsc.start(now);
      engHalfOsc.start(now);
      engCamOsc.start(now);
      flutterLfo.start(now);

      // Mechanical valvetrain / turbo intake airflow noise
      const valvetrainSrc = ctx.createBufferSource();
      valvetrainSrc.buffer = this.getNoiseBuffer(ctx, 'white');
      valvetrainSrc.loop = true;

      const valvetrainFilter = ctx.createBiquadFilter();
      valvetrainFilter.type = 'bandpass';
      valvetrainFilter.frequency.setValueAtTime(1950, now);
      valvetrainFilter.Q.setValueAtTime(1.5, now);

      const valvetrainGain = ctx.createGain();
      valvetrainGain.gain.setValueAtTime(0.0001, now);

      valvetrainSrc.connect(valvetrainFilter);
      valvetrainFilter.connect(valvetrainGain);
      valvetrainGain.connect(this.output);
      valvetrainSrc.start(now);

      // Asphalt tire rolling noise
      const roadSrc = ctx.createBufferSource();
      roadSrc.buffer = this.getNoiseBuffer(ctx, 'brown');
      roadSrc.loop = true;

      const roadFilter = ctx.createBiquadFilter();
      roadFilter.type = 'bandpass';
      roadFilter.frequency.setValueAtTime(210, now);
      roadFilter.Q.setValueAtTime(0.75, now);

      const roadGain = ctx.createGain();
      roadGain.gain.setValueAtTime(0.0001, now);

      roadSrc.connect(roadFilter);
      roadFilter.connect(roadGain);
      roadGain.connect(this.output);
      roadGain.connect(reverbSend);
      roadSrc.start(now);

      // Tire drift & brake screech (dual narrow-Q rubber-on-asphalt formants)
      const skidSrc = ctx.createBufferSource();
      skidSrc.buffer = this.getNoiseBuffer(ctx, 'pink');
      skidSrc.loop = true;

      const skidFilterA = ctx.createBiquadFilter();
      skidFilterA.type = 'bandpass';
      skidFilterA.frequency.setValueAtTime(1180, now);
      skidFilterA.Q.setValueAtTime(5.2, now);

      const skidFilterB = ctx.createBiquadFilter();
      skidFilterB.type = 'bandpass';
      skidFilterB.frequency.setValueAtTime(2240, now);
      skidFilterB.Q.setValueAtTime(6.0, now);

      const skidGain = ctx.createGain();
      skidGain.gain.setValueAtTime(0.0001, now);

      skidSrc.connect(skidFilterA);
      skidSrc.connect(skidFilterB);
      skidFilterA.connect(skidGain);
      skidFilterB.connect(skidGain);
      skidGain.connect(this.output);
      skidGain.connect(reverbSend);
      skidSrc.start(now);

      this.vehicleNodes = {
        engMainOsc,
        engHalfOsc,
        engCamOsc,
        flutterLfo,
        flutterGain,
        engShaper,
        engLowFilter,
        engBarkFilter,
        engGain,
        valvetrainSrc,
        valvetrainFilter,
        valvetrainGain,
        roadSrc,
        roadFilter,
        roadGain,
        skidSrc,
        skidFilterA,
        skidFilterB,
        skidGain,
        reverbSend,
      };
    }

    const now = ctx.currentTime;
    const nodes = this.vehicleNodes;
    // 3-speed automatic commercial van diesel/V6 RPM bands
    const normSpeed = Math.min(1, speedAbs / 15.5);
    const gearRatio =
      normSpeed < 0.34
        ? normSpeed / 0.34
        : normSpeed < 0.68
          ? (normSpeed - 0.28) / 0.4
          : (normSpeed - 0.54) / 0.46;
    const throttleMag = Math.abs(throttle);
    const rpm = 0.22 + Math.min(1, gearRatio) * 0.66 + throttleMag * 0.18;
    const baseHz = 36 + rpm * 66;

    nodes.engMainOsc.frequency.setTargetAtTime(baseHz, now, 0.055);
    nodes.engHalfOsc.frequency.setTargetAtTime(baseHz * 0.5, now, 0.055);
    nodes.engCamOsc.frequency.setTargetAtTime(baseHz * 2.01, now, 0.055);
    nodes.flutterLfo.frequency.setTargetAtTime(6.5 + rpm * 7.0, now, 0.08);
    nodes.flutterGain.gain.setTargetAtTime(1.5 - rpm * 0.7, now, 0.08);

    nodes.engLowFilter.frequency.setTargetAtTime(125 + rpm * 240 + throttleMag * 70, now, 0.06);
    nodes.engBarkFilter.frequency.setTargetAtTime(240 + rpm * 360, now, 0.06);
    nodes.engGain.gain.setTargetAtTime(0.036 + throttleMag * 0.022 + normSpeed * 0.012, now, 0.06);

    nodes.valvetrainFilter.frequency.setTargetAtTime(1450 + rpm * 1850, now, 0.07);
    nodes.valvetrainGain.gain.setTargetAtTime(
      0.002 + throttleMag * 0.011 + rpm * 0.005,
      now,
      0.07,
    );

    nodes.roadFilter.frequency.setTargetAtTime(145 + normSpeed * 380, now, 0.07);
    nodes.roadGain.gain.setTargetAtTime(
      speedAbs > 0.45 ? Math.min(0.072, speedAbs * 0.0046) : 0.0001,
      now,
      0.07,
    );

    const effectiveSlip = Math.max(
      driftSlip,
      isBraking && speedAbs > 3.6 ? (speedAbs - 3.6) * 0.35 : 0,
    );
    const skidLevel =
      effectiveSlip > 0.85 ? Math.min(0.048, (effectiveSlip - 0.85) * 0.014) : 0.0001;
    nodes.skidFilterA.frequency.setTargetAtTime(1060 + Math.min(480, speedAbs * 30), now, 0.05);
    nodes.skidFilterB.frequency.setTargetAtTime(2080 + Math.min(700, speedAbs * 42), now, 0.05);
    nodes.skidGain.gain.setTargetAtTime(skidLevel, now, 0.04);

    nodes.reverbSend.gain.setTargetAtTime(isUnderground ? 0.36 : 0.12, now, 0.12);
  }

  stopVehicleAudio() {
    if (this.vehicleNodes) {
      const n = this.vehicleNodes;
      this.vehicleNodes = null;
      try {
        n.engMainOsc.stop();
        n.engHalfOsc.stop();
        n.engCamOsc.stop();
        n.flutterLfo.stop();
        n.valvetrainSrc.stop();
        n.roadSrc.stop();
        n.skidSrc.stop();
        n.engMainOsc.disconnect();
        n.engHalfOsc.disconnect();
        n.engCamOsc.disconnect();
        n.flutterLfo.disconnect();
        n.flutterGain.disconnect();
        n.engShaper.disconnect();
        n.engLowFilter.disconnect();
        n.engBarkFilter.disconnect();
        n.engGain.disconnect();
        n.valvetrainSrc.disconnect();
        n.valvetrainFilter.disconnect();
        n.valvetrainGain.disconnect();
        n.roadSrc.disconnect();
        n.roadFilter.disconnect();
        n.roadGain.disconnect();
        n.skidSrc.disconnect();
        n.skidFilterA.disconnect();
        n.skidFilterB.disconnect();
        n.skidGain.disconnect();
        n.reverbSend.disconnect();
      } catch {
        // ignore audio node teardown races
      }
    }
    if (this.ambientNodes) {
      const a = this.ambientNodes;
      this.ambientNodes = null;
      try {
        a.surfaceSrc.stop();
        a.surfaceLfo.stop();
        a.tunnelSrc.stop();
        a.surfaceSrc.disconnect();
        a.surfaceFilter.disconnect();
        a.surfaceLfo.disconnect();
        a.surfaceLfoGain.disconnect();
        a.surfaceGain.disconnect();
        a.tunnelSrc.disconnect();
        a.tunnelFilter.disconnect();
        a.tunnelGain.disconnect();
      } catch {
        // ignore ambient teardown races
      }
    }
    if (this.rainNodes) {
      const r = this.rainNodes;
      this.rainNodes = null;
      try {
        r.rainSrc.stop();
        r.rainSrc.disconnect();
        r.rainFilter.disconnect();
        r.rainGain.disconnect();
      } catch {
        // ignore teardown race
      }
    }
    if (this.sirenNodes) {
      const s = this.sirenNodes;
      this.sirenNodes = null;
      try {
        s.sirenOsc.stop();
        s.sirenLfo.stop();
        s.sirenOsc.disconnect();
        s.sirenLfo.disconnect();
        s.sirenLfoGain.disconnect();
        s.sirenFilter.disconnect();
        s.sirenGain.disconnect();
      } catch {
        // ignore teardown race
      }
    }
  }

  playFootstep(sprint: boolean, crouch: boolean, underground: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const uSend = underground ? 0.36 : 0;
    const sSend = underground ? 0 : sprint ? 0.08 : 0.04;
    const baseGain = crouch ? 0.028 : sprint ? 0.088 : 0.056;

    // 1. Heel strike: ultra-short damped membrane impulse + dark sole thud
    this.playDampedBodyPulse(
      ctx,
      now,
      this.jitter(underground ? 92 : sprint ? 105 : 82, 0.09),
      32,
      0.028,
      baseGain * 0.85,
      'sine',
      0,
      uSend * 0.45,
    );
    this.playFilteredNoise(
      ctx,
      now,
      sprint ? 0.048 : 0.036,
      'lowpass',
      this.jitter(underground ? 620 : 480, 0.12),
      150,
      0.9,
      baseGain,
      'brown',
      { streetSend: sSend * 0.5, undergroundSend: uSend * 0.7 },
    );

    // 2. Forefoot weight roll & asphalt/concrete grit scuff (~32ms later)
    const toeDelay = sprint ? 0.024 : 0.034;
    this.playFilteredNoise(
      ctx,
      now + toeDelay,
      sprint ? 0.058 : 0.042,
      'bandpass',
      this.jitter(underground ? 860 : sprint ? 1650 : 1220, 0.14),
      underground ? 380 : 620,
      underground ? 1.8 : 1.1,
      baseGain * (crouch ? 0.48 : 0.85),
      'crackle',
      { attackSec: 0.006, streetSend: sSend, undergroundSend: uSend },
    );
  }

  playJump() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Dual-boot asphalt push-off grit + leather/suit cloth shift
    this.playFilteredNoise(
      ctx,
      now,
      0.052,
      'bandpass',
      this.jitter(1450, 0.1),
      560,
      1.1,
      0.075,
      'crackle',
      { streetSend: 0.06 },
    );
    this.playFilteredNoise(
      ctx,
      now + 0.012,
      0.095,
      'bandpass',
      this.jitter(520, 0.09),
      960,
      1.2,
      0.062,
      'pink',
      { attackSec: 0.014 },
    );
    this.playDampedBodyPulse(ctx, now, 88, 40, 0.032, 0.065, 'sine');
  }

  playLand(strength = 0.6) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const s = Math.max(0.2, Math.min(1.0, strength));

    // Left/right boot micro-staggered landing impact
    [0, 0.02].forEach((offset, idx) => {
      const mul = idx === 0 ? 1 : 0.68;
      this.playDampedBodyPulse(
        ctx,
        now + offset,
        this.jitter(82, 0.08),
        28,
        0.036,
        0.14 * s * mul,
        'sine',
        0.05,
      );
      this.playFilteredNoise(
        ctx,
        now + offset,
        0.085,
        'lowpass',
        this.jitter(520, 0.1),
        125,
        0.85,
        0.14 * s * mul,
        'brown',
        { streetSend: 0.08 },
      );
    });

    // Gravel scatter + coat settle
    this.playFilteredNoise(ctx, now + 0.012, 0.095, 'bandpass', 1850, 740, 1.0, 0.085 * s, 'crackle', {
      streetSend: 0.08,
    });
  }

  playBodyImpact(strength = 0.6) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const s = Math.max(0.25, Math.min(1.0, strength));

    // Heavy ragdoll torso cavity thump
    this.playDampedBodyPulse(
      ctx,
      now,
      this.jitter(76, 0.08),
      26,
      0.042,
      0.16 * s,
      'sine',
      0.08,
    );
    this.playFilteredNoise(ctx, now, 0.11, 'lowpass', 340, 82, 0.8, 0.16 * s, 'brown', {
      saturate: true,
      streetSend: 0.08,
    });

    // Suit fabric / flesh pavement slap
    this.playFilteredNoise(
      ctx,
      now + 0.004,
      0.068,
      'bandpass',
      this.jitter(780, 0.12),
      260,
      1.0,
      0.11 * s,
      'pink',
    );

    // Secondary limb / shoulder settle (~78ms later)
    this.playFilteredNoise(
      ctx,
      now + 0.078,
      0.075,
      'lowpass',
      420,
      110,
      0.9,
      0.072 * s,
      'brown',
      { streetSend: 0.06 },
    );
  }

  playPunch(hit: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Sleeve fabric air whip
    this.playFilteredNoise(
      ctx,
      now,
      0.072,
      'bandpass',
      this.jitter(640, 0.1),
      1350,
      1.35,
      hit ? 0.075 : 0.105,
      'pink',
      { attackSec: 0.014 },
    );

    if (hit) {
      const tHit = now + 0.016;
      // 2. Compressed flesh slap (waveshaped)
      this.playFilteredNoise(
        ctx,
        tHit,
        0.052,
        'bandpass',
        this.jitter(1050, 0.1),
        310,
        1.1,
        0.19,
        'white',
        { saturate: true, streetSend: 0.07 },
      );
      // 3. Heavy ribcage / body cavity thump
      this.playDampedBodyPulse(ctx, tHit, this.jitter(118, 0.08), 36, 0.036, 0.22, 'sine', 0.05);
      this.playFilteredNoise(ctx, tHit, 0.088, 'lowpass', 280, 75, 0.9, 0.16, 'brown', {
        saturate: true,
      });
      // 4. Micro-cartilage / leather knuckle snap
      this.playFilteredNoise(ctx, tHit + 0.004, 0.025, 'highpass', 2200, 1400, 1.1, 0.09, 'crackle');
    }
  }

  playKnockout() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Crisp jaw / cartilage fracture crack
    this.playFilteredNoise(
      ctx,
      now,
      0.048,
      'bandpass',
      this.jitter(2100, 0.1),
      720,
      1.4,
      0.22,
      'crackle',
      { saturate: true, streetSend: 0.1 },
    );
    this.playModalResonance(
      ctx,
      now,
      [
        { freq: this.jitter(1380, 0.08), gain: 0.055, decay: 0.022 },
        { freq: this.jitter(2180, 0.08), gain: 0.04, decay: 0.016 },
      ],
      0.06,
    );
    this.playDampedBodyPulse(ctx, now, 112, 30, 0.048, 0.24, 'sine', 0.08);
    this.playFilteredNoise(ctx, now, 0.12, 'lowpass', 320, 70, 0.8, 0.18, 'brown', {
      saturate: true,
    });

    // Delayed limp body slump onto pavement
    this.playFilteredNoise(ctx, now + 0.18, 0.11, 'lowpass', 380, 95, 0.9, 0.11, 'brown', {
      streetSend: 0.09,
    });
  }

  playBulletFleshImpact(isHeadshot = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.012;

    // 1. Sub-bass chest / cranial impact punch
    this.playDampedBodyPulse(
      ctx,
      now,
      this.jitter(isHeadshot ? 145 : 96, 0.08),
      32,
      0.045,
      isHeadshot ? 0.28 : 0.22,
      'sine',
      0.06,
    );

    // 2. Wet arterial flesh splatter squelch
    this.playFilteredNoise(
      ctx,
      now,
      isHeadshot ? 0.14 : 0.095,
      'bandpass',
      this.jitter(isHeadshot ? 1420 : 1120, 0.14),
      this.jitter(540, 0.12),
      1.35,
      isHeadshot ? 0.25 : 0.19,
      'pink',
      { saturate: true, streetSend: 0.08 },
    );

    // 3. Secondary exit-spray mist hiss
    this.playFilteredNoise(
      ctx,
      now + 0.024,
      0.11,
      'bandpass',
      this.jitter(2400, 0.15),
      920,
      0.9,
      isHeadshot ? 0.15 : 0.1,
      'white',
    );

    // 4. Crisp bone/skull crack on headshots
    if (isHeadshot) {
      this.playFilteredNoise(
        ctx,
        now + 0.004,
        0.048,
        'bandpass',
        this.jitter(2650, 0.1),
        900,
        1.7,
        0.22,
        'crackle',
        { saturate: true, streetSend: 0.12 },
      );
    }
  }

  private playGunBang(
    ctx: AudioContext,
    strength: number,
    tailSec: number,
    lowFreqStart: number,
    crackFreq: number,
    isRevolver: boolean,
  ) {
    const now = ctx.currentTime;

    // 1. Sub-ms ballistic supersonic shockwave crack (saturated)
    this.playFilteredNoise(
      ctx,
      now,
      0.032,
      'highpass',
      this.jitter(crackFreq, 0.06),
      920,
      0.8,
      strength * 0.85,
      'white',
      { attackSec: 0.001, saturate: true, streetSend: 0.38 },
    );

    // 2. Propellant gas blast + acoustic street echo via ConvolverNode
    this.playFilteredNoise(
      ctx,
      now + 0.003,
      tailSec,
      'lowpass',
      4200,
      190,
      0.7,
      strength * 0.78,
      'pink',
      { attackSec: 0.002, saturate: true, streetSend: 0.44 },
    );

    // 3. Deep barrel-pressure chest punch (<38ms damped)
    this.playDampedBodyPulse(
      ctx,
      now,
      this.jitter(lowFreqStart, 0.06),
      36,
      0.042,
      strength * 0.56,
      'sine',
      0.16,
    );
    this.playFilteredNoise(ctx, now, 0.11, 'lowpass', 280, 68, 0.85, strength * 0.65, 'brown', {
      saturate: true,
      streetSend: 0.28,
    });

    // 4. Mechanical steel slide cycle or revolver cylinder/hammer clack
    const mechDelay = isRevolver ? 0.002 : 0.022;
    this.playModalResonance(
      ctx,
      now + mechDelay,
      isRevolver
        ? [
            { freq: this.jitter(1920, 0.06), gain: strength * 0.055, decay: 0.02 },
            { freq: this.jitter(3540, 0.06), gain: strength * 0.04, decay: 0.014 },
          ]
        : [
            { freq: this.jitter(2480, 0.06), gain: strength * 0.05, decay: 0.018 },
            { freq: this.jitter(4120, 0.06), gain: strength * 0.035, decay: 0.012 },
          ],
      0.08,
    );
  }

  playPistolShot() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playGunBang(ctx, 0.62, 0.22, 175, 2250, false);
  }

  playRevolverShot() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playGunBang(ctx, 0.78, 0.31, 138, 1720, true);
  }

  playSilencedShot() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Tight baffled suppressor gas puff ("pfft")
    this.playFilteredNoise(
      ctx,
      now,
      0.052,
      'bandpass',
      this.jitter(1280, 0.08),
      320,
      1.3,
      0.24,
      'pink',
      { attackSec: 0.002, saturate: true, streetSend: 0.09 },
    );

    // 2. Muffled subsonic breech thump (<28ms)
    this.playDampedBodyPulse(ctx, now, 165, 48, 0.028, 0.14, 'sine', 0.04);

    // 3. Crisp steel slide unlock + battery lock double click
    [0.012, 0.036].forEach((offset, idx) => {
      this.playFilteredNoise(
        ctx,
        now + offset,
        0.018,
        'highpass',
        idx === 0 ? 3100 : 2500,
        1500,
        1.2,
        0.065,
        'white',
      );
      this.playModalResonance(ctx, now + offset, [
        { freq: this.jitter(idx === 0 ? 3450 : 2890, 0.06), gain: 0.038, decay: 0.014 },
      ]);
    });
  }

  playBulletCasingDrop() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.052, 0.092].forEach((offset, idx) => {
      const vol = 0.045 / (idx + 1);
      const freq = this.jitter(idx === 0 ? 3850 : 4320, 0.08);
      this.playModalResonance(ctx, now + offset, [
        { freq, gain: vol, decay: 0.024 },
        { freq: freq * 1.48, gain: vol * 0.42, decay: 0.014 },
      ]);
    });
  }

  playPickup() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Tactile jacket/gear pocket grab + light metallic snap
    this.playFilteredNoise(
      ctx,
      now,
      0.065,
      'bandpass',
      this.jitter(980, 0.12),
      460,
      1.2,
      0.078,
      'pink',
      { attackSec: 0.008 },
    );
    this.playFilteredNoise(ctx, now + 0.024, 0.026, 'highpass', 2400, 1400, 1.3, 0.045, 'crackle');
    this.playModalResonance(ctx, now + 0.026, [
      { freq: this.jitter(2250, 0.07), gain: 0.028, decay: 0.018 },
      { freq: this.jitter(3680, 0.07), gain: 0.018, decay: 0.012 },
    ]);
  }

  playSewerTransition() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Heavy cast-iron manhole lid grinding across concrete collar
    this.playFilteredNoise(
      ctx,
      now,
      0.26,
      'bandpass',
      this.jitter(520, 0.1),
      210,
      2.8,
      0.19,
      'crackle',
      { attackSec: 0.02, saturate: true, undergroundSend: 0.55 },
    );
    // Heavy cast-iron seat clank with deep underground echo
    this.playModalResonance(
      ctx,
      now + 0.055,
      [
        { freq: this.jitter(168, 0.06), gain: 0.11, decay: 0.24 },
        { freq: this.jitter(316, 0.06), gain: 0.07, decay: 0.17 },
        { freq: this.jitter(545, 0.06), gain: 0.045, decay: 0.11 },
      ],
      0.06,
      0.58,
    );
    this.playDampedBodyPulse(ctx, now + 0.055, 110, 34, 0.048, 0.16, 'sine', 0, 0.45);
  }

  playDoorLatch() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Exterior handle trigger click (0ms)
    this.playFilteredNoise(ctx, now, 0.016, 'highpass', 2600, 1500, 1.4, 0.085, 'white');
    this.playModalResonance(ctx, now, [{ freq: 2740, gain: 0.032, decay: 0.014 }]);

    // 2. Heavy rubber-gasket steel car door "ka-chunk" (+30ms)
    this.playDampedBodyPulse(ctx, now + 0.03, this.jitter(96, 0.07), 32, 0.042, 0.18, 'sine', 0.09);
    this.playFilteredNoise(ctx, now + 0.03, 0.085, 'lowpass', 310, 72, 0.9, 0.17, 'brown', {
      saturate: true,
      streetSend: 0.08,
    });
    this.playModalResonance(
      ctx,
      now + 0.032,
      [
        { freq: this.jitter(112, 0.06), gain: 0.075, decay: 0.055 },
        { freq: this.jitter(228, 0.06), gain: 0.045, decay: 0.038 },
      ],
      0.05,
    );

    // 3. Rotary striker latch engage (+54ms)
    this.playFilteredNoise(ctx, now + 0.054, 0.018, 'bandpass', 2100, 1200, 1.6, 0.06, 'white');
  }

  playHorn() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Dual-tone European commercial van horn (F#4 + A#4) through reed shaper & horn bell
    const shaper = ctx.createWaveShaper();
    shaper.curve = this.satHotCurve ?? createSaturationCurve(2.6);

    const bellLow = ctx.createBiquadFilter();
    bellLow.type = 'bandpass';
    bellLow.frequency.setValueAtTime(790, now);
    bellLow.Q.setValueAtTime(1.5, now);

    const bellHigh = ctx.createBiquadFilter();
    bellHigh.type = 'bandpass';
    bellHigh.frequency.setValueAtTime(1640, now);
    bellHigh.Q.setValueAtTime(1.8, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.088, now + 0.014);
    gain.gain.setValueAtTime(0.084, now + 0.17);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    shaper.connect(bellLow);
    shaper.connect(bellHigh);
    bellLow.connect(gain);
    bellHigh.connect(gain);
    this.connectWithSpace(ctx, gain, 0.22);

    [370, 466.16].forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.connect(shaper);
      osc.start(now);
      osc.stop(now + 0.29);
    });
  }

  playCashRegister() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Mechanical steel drawer spring & rail stop
    this.playFilteredNoise(ctx, now, 0.048, 'bandpass', 1850, 760, 1.5, 0.075, 'crackle');
    this.playModalResonance(ctx, now + 0.012, [{ freq: 420, gain: 0.045, decay: 0.035 }]);

    // Authentic circular brass counter bell partials (1 : 2.0 : 2.76)
    const f0 = this.jitter(1480, 0.02);
    this.playModalResonance(
      ctx,
      now + 0.042,
      [
        { freq: f0, gain: 0.078, decay: 0.28 },
        { freq: f0 * 2.0, gain: 0.042, decay: 0.19 },
        { freq: f0 * 2.76, gain: 0.026, decay: 0.12 },
      ],
      0.08,
    );
  }

  playDrink() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Aluminum pull-tab click + carbonated CO2 hiss
    this.playModalResonance(ctx, now, [{ freq: 2480, gain: 0.036, decay: 0.014 }]);
    this.playFilteredNoise(ctx, now + 0.01, 0.12, 'highpass', 4100, 2200, 0.9, 0.058, 'white');

    // 2. Natural bandpassed formant swallowing pulses (no cartoon sine chirps!)
    [0.09, 0.18, 0.27].forEach((offset, idx) => {
      const f = this.jitter(310 + idx * 24, 0.08);
      this.playFilteredNoise(
        ctx,
        now + offset,
        0.058,
        'bandpass',
        f,
        f * 1.38,
        4.2,
        0.095,
        'pink',
        { attackSec: 0.012 },
      );
      this.playDampedBodyPulse(ctx, now + offset, 115, 78, 0.032, 0.045, 'sine');
    });
  }

  playEat() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Realistic soft bite & jaw chew without synth oscillators
    [0, 0.115].forEach((off, idx) => {
      this.playFilteredNoise(
        ctx,
        now + off,
        0.072,
        'lowpass',
        this.jitter(640 - idx * 60, 0.1),
        190,
        1.1,
        0.11,
        'crackle',
        { attackSec: 0.008 },
      );
      this.playFilteredNoise(
        ctx,
        now + off + 0.01,
        0.055,
        'bandpass',
        this.jitter(220, 0.08),
        145,
        2.4,
        0.075,
        'pink',
      );
    });
  }

  playCrunch() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Crispy wafer/chip multi-fracture chews
    [0, 0.105, 0.22].forEach((offset) => {
      this.playFilteredNoise(
        ctx,
        now + offset,
        0.068,
        'bandpass',
        this.jitter(2350, 0.14),
        1050,
        1.15,
        0.16,
        'crackle',
        { attackSec: 0.003 },
      );
      this.playFilteredNoise(
        ctx,
        now + offset + 0.006,
        0.055,
        'bandpass',
        this.jitter(880, 0.12),
        420,
        1.4,
        0.08,
        'pink',
      );
    });
  }

  playSmoke() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Flint lighter wheel flick + gentle burning tobacco crackle & slow inhale
    this.playFilteredNoise(ctx, now, 0.024, 'highpass', 3600, 1900, 1.3, 0.075, 'crackle');
    this.playFilteredNoise(ctx, now + 0.04, 0.36, 'bandpass', 820, 420, 0.85, 0.095, 'pink', {
      attackSec: 0.06,
    });
    this.playFilteredNoise(ctx, now + 0.05, 0.32, 'highpass', 2900, 2100, 1.0, 0.032, 'crackle', {
      attackSec: 0.05,
    });
  }

  playCarCrash(intensity = 0.7) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const str = Math.max(0.2, Math.min(1.0, intensity));

    // 1. Heavy bumper & chassis frame impact
    this.playDampedBodyPulse(
      ctx,
      now,
      this.jitter(92, 0.08),
      28,
      0.048,
      0.28 * str,
      'sine',
      0.22,
    );
    this.playFilteredNoise(ctx, now, 0.16, 'lowpass', 360, 62, 0.8, 0.28 * str, 'brown', {
      saturate: true,
      streetSend: 0.24,
    });

    // 2. Crumpling sheet-metal groan (inharmonic panel modal cluster + saturated noise)
    this.playFilteredNoise(ctx, now + 0.006, 0.24, 'bandpass', 940, 240, 1.3, 0.24 * str, 'pink', {
      saturate: true,
      streetSend: 0.26,
    });
    this.playModalResonance(
      ctx,
      now + 0.004,
      [
        { freq: this.jitter(215, 0.09), gain: 0.085 * str, decay: 0.14 },
        { freq: this.jitter(348, 0.09), gain: 0.065 * str, decay: 0.11 },
        { freq: this.jitter(592, 0.09), gain: 0.042 * str, decay: 0.085 },
      ],
      0.18,
    );

    // 3. Scattered safety-glass & trim micro-shards
    if (str > 0.28) {
      const shards = str > 0.65 ? 7 : 4;
      for (let i = 0; i < shards; i++) {
        const t = now + 0.025 + i * 0.024 + Math.random() * 0.018;
        this.playModalResonance(
          ctx,
          t,
          [
            {
              freq: this.jitter(3600 + i * 380, 0.18),
              gain: (0.032 - i * 0.003) * str,
              decay: 0.026,
            },
          ],
          0.16,
        );
      }
      this.playFilteredNoise(
        ctx,
        now + 0.025,
        0.18,
        'highpass',
        3400,
        1900,
        1.0,
        0.09 * str,
        'crackle',
        { streetSend: 0.2 },
      );
    }
  }

  playPropHit(light = true) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (light) {
      // Hollow plastic / metal trash bin clatter + bounce
      this.playFilteredNoise(ctx, now, 0.065, 'bandpass', 1120, 440, 1.4, 0.085, 'pink', {
        streetSend: 0.08,
      });
      this.playModalResonance(
        ctx,
        now,
        [
          { freq: this.jitter(285, 0.1), gain: 0.06, decay: 0.055 },
          { freq: this.jitter(455, 0.1), gain: 0.04, decay: 0.04 },
        ],
        0.06,
      );
      this.playFilteredNoise(ctx, now + 0.062, 0.045, 'bandpass', 920, 380, 1.4, 0.048, 'pink', {
        streetSend: 0.06,
      });
    } else {
      // Dense wooden crate / steel post thud
      this.playDampedBodyPulse(ctx, now, this.jitter(115, 0.09), 38, 0.036, 0.14, 'sine', 0.08);
      this.playFilteredNoise(ctx, now, 0.095, 'lowpass', 480, 130, 0.9, 0.13, 'brown', {
        saturate: true,
        streetSend: 0.08,
      });
      this.playModalResonance(
        ctx,
        now,
        [
          { freq: this.jitter(172, 0.08), gain: 0.058, decay: 0.068 },
          { freq: this.jitter(286, 0.08), gain: 0.038, decay: 0.045 },
        ],
        0.06,
      );
    }
  }

  playSuspensionBump(strength = 0.6) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const s = Math.max(0.2, Math.min(1, strength));

    // Pneumatic strut compression hiss + heavy rubber tire hollow bounce
    this.playFilteredNoise(ctx, now, 0.055, 'bandpass', 1550, 620, 1.3, 0.065 * s, 'pink');
    this.playDampedBodyPulse(ctx, now, this.jitter(72, 0.08), 28, 0.042, 0.16 * s, 'sine', 0.04);
    this.playFilteredNoise(ctx, now, 0.095, 'lowpass', 240, 72, 1.1, 0.11 * s, 'brown');
  }

  playDismemberment() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Heavy tire crush pressure + wet fibrous tear
    this.playFilteredNoise(ctx, now, 0.19, 'lowpass', 340, 85, 0.9, 0.22, 'brown', {
      saturate: true,
    });
    this.playFilteredNoise(ctx, now + 0.01, 0.18, 'bandpass', 1420, 360, 1.1, 0.2, 'pink', {
      saturate: true,
      streetSend: 0.07,
    });

    // 2. Crisp multi-partial bone fracture crack
    this.playFilteredNoise(ctx, now + 0.015, 0.045, 'highpass', 1900, 920, 1.4, 0.16, 'crackle', {
      saturate: true,
    });
    this.playModalResonance(ctx, now + 0.015, [
      { freq: this.jitter(960, 0.09), gain: 0.075, decay: 0.025 },
      { freq: this.jitter(1720, 0.09), gain: 0.052, decay: 0.018 },
    ]);

    // 3. Wet ground splatter droplets
    this.playFilteredNoise(ctx, now + 0.085, 0.14, 'bandpass', 1650, 650, 1.3, 0.09, 'crackle');
  }

  playCarUpgrade() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Authentic auto-shop pneumatic impact wrench bursts (4 rapid anvil hits + air exhaust)
    [0, 0.046, 0.092, 0.138].forEach((offset, idx) => {
      const t = now + offset;
      this.playFilteredNoise(
        ctx,
        t,
        0.028,
        'bandpass',
        2100 + idx * 90,
        1150,
        1.8,
        0.095,
        'white',
        { saturate: true, undergroundSend: 0.16 },
      );
      this.playModalResonance(
        ctx,
        t,
        [
          { freq: this.jitter(1460 + idx * 35, 0.04), gain: 0.055, decay: 0.02 },
          { freq: this.jitter(2380 + idx * 50, 0.04), gain: 0.038, decay: 0.015 },
        ],
        0,
        0.15,
      );
      this.playDampedBodyPulse(ctx, t, 175, 72, 0.02, 0.085, 'sine');
    });

    // Pneumatic trigger air-line release hiss + heavy steel torque lock clunk
    this.playFilteredNoise(
      ctx,
      now + 0.185,
      0.11,
      'highpass',
      3100,
      1900,
      1.1,
      0.068,
      'white',
      { undergroundSend: 0.14 },
    );
    this.playDampedBodyPulse(ctx, now + 0.24, 128, 42, 0.038, 0.15, 'sine', 0.06, 0.18);
    this.playModalResonance(
      ctx,
      now + 0.24,
      [
        { freq: 318, gain: 0.058, decay: 0.075 },
        { freq: 610, gain: 0.032, decay: 0.045 },
      ],
      0.06,
      0.18,
    );
  }
}

export const soundEngine = new SoundEngine();
