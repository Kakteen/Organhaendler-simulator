interface Vec3 {
  x: number;
  y: number;
  z: number;
}

type Space = 'street' | 'underground' | 'room';

interface AudioSink {
  /** Dry input for all layers of a single event. */
  input: AudioNode;
  /** Post-pan / post-air-absorption node used for spatial reverb sends. */
  send: AudioNode;
}

interface VehicleAudioNodes {
  engMainOsc: OscillatorNode;
  engHalfOsc: OscillatorNode;
  engCamOsc: OscillatorNode;
  engKnockOsc: OscillatorNode;
  engKnockGain: GainNode;
  flutterLfo: OscillatorNode;
  flutterGain: GainNode;
  idleLfo: OscillatorNode;
  idleGain: GainNode;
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
  road2Src: AudioBufferSourceNode;
  road2Filter: BiquadFilterNode;
  road2Gain: GainNode;
  exhaustSrc: AudioBufferSourceNode;
  exhaustFilter: BiquadFilterNode;
  exhaustGain: GainNode;
  brakeSrc: AudioBufferSourceNode;
  brakeFilter: BiquadFilterNode;
  brakeGain: GainNode;
  skidSrc: AudioBufferSourceNode;
  skidFilterA: BiquadFilterNode;
  skidFilterB: BiquadFilterNode;
  skidFilterC: BiquadFilterNode;
  skidGain: GainNode;
  reverbSend: GainNode;
}

interface AmbientAudioNodes {
  surfaceSrc: AudioBufferSourceNode;
  surfaceFilter: BiquadFilterNode;
  surfaceLfo: OscillatorNode;
  surfaceLfoGain: GainNode;
  surfaceGain: GainNode;
  surfaceAirSrc: AudioBufferSourceNode;
  surfaceAirFilter: BiquadFilterNode;
  surfaceAirGain: GainNode;
  citySrc: AudioBufferSourceNode;
  cityFilter: BiquadFilterNode;
  cityGain: GainNode;
  cityLfo: OscillatorNode;
  cityLfoGain: GainNode;
  tunnelSrc: AudioBufferSourceNode;
  tunnelFilter: BiquadFilterNode;
  tunnelGain: GainNode;
  tunnelRumbleSrc: AudioBufferSourceNode;
  tunnelRumbleFilter: BiquadFilterNode;
  tunnelRumbleGain: GainNode;
}

interface RainAudioNodes {
  rainSrc: AudioBufferSourceNode;
  rainFilter: BiquadFilterNode;
  rainGain: GainNode;
  rainLowSrc: AudioBufferSourceNode;
  rainLowFilter: BiquadFilterNode;
  rainLowGain: GainNode;
  rainHighSrc: AudioBufferSourceNode;
  rainHighFilter: BiquadFilterNode;
  rainHighGain: GainNode;
}

interface SirenAudioNodes {
  sirenOsc: OscillatorNode;
  sirenOsc2: OscillatorNode;
  sirenLfo: OscillatorNode;
  sirenLfoGain: GainNode;
  sirenLfo2: OscillatorNode;
  sirenLfo2Gain: GainNode;
  sirenFilter: BiquadFilterNode;
  sirenGain: GainNode;
}

interface ModalPartial {
  freq: number;
  gain: number;
  decay: number;
  type?: OscillatorType;
  detune?: number;
}

interface NoiseLayerOptions {
  at?: number;
  dur: number;
  type: BiquadFilterType;
  freqStart: number;
  freqEnd: number;
  q?: number;
  gain: number;
  kind?: 'white' | 'pink' | 'brown' | 'crackle';
  attack?: number;
  release?: number;
  saturate?: boolean;
  streetSend?: number;
  undergroundSend?: number;
}

interface ToneLayerOptions {
  at?: number;
  dur: number;
  type: OscillatorType;
  freqStart: number;
  freqEnd: number;
  gain: number;
  attack?: number;
  release?: number;
  filter?: { type: BiquadFilterType; frequency: number; q?: number; gain?: number };
  saturate?: boolean;
  streetSend?: number;
  undergroundSend?: number;
}

interface PartialsOptions {
  at?: number;
  saturate?: boolean;
  filterFrequency?: number;
  filterQ?: number;
  streetSend?: number;
  undergroundSend?: number;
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
  private roomReverb: ConvolverNode | null = null;
  private roomReverbGain: GainNode | null = null;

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

  private listener = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  private lastGear = 0;
  private lastThrottle = 0;
  private ambientClock = 0;
  private dripTimer = 2.5;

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

  /** Updates the 3D listener used by positional one-shots. */
  setListenerPosition(x: number, y: number, z: number, yaw = 0, pitch = 0) {
    this.listener.x = x;
    this.listener.y = y;
    this.listener.z = z;
    this.listener.yaw = yaw;
    this.listener.pitch = pitch;
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const l = ctx.listener;
    if ('positionX' in l) {
      l.positionX.setValueAtTime(x, now);
      l.positionY.setValueAtTime(y, now);
      l.positionZ.setValueAtTime(z, now);
      const forwardX = Math.sin(yaw) * Math.cos(pitch);
      const forwardY = Math.sin(pitch);
      const forwardZ = Math.cos(yaw) * Math.cos(pitch);
      l.forwardX.setValueAtTime(forwardX, now);
      l.forwardY.setValueAtTime(forwardY, now);
      l.forwardZ.setValueAtTime(forwardZ, now);
      l.upX.setValueAtTime(0, now);
      l.upY.setValueAtTime(1, now);
      l.upZ.setValueAtTime(0, now);
    } else {
      const legacy = l as unknown as {
        setPosition?: (cx: number, cy: number, cz: number) => void;
        setOrientation?: (fx: number, fy: number, fz: number, ux: number, uy: number, uz: number) => void;
      };
      legacy.setPosition?.(x, y, z);
      legacy.setOrientation?.(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch), 0, 1, 0);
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

        // Remove inaudible sub-rumble before the limiter so transients stay punchy.
        const masterHighPass = ctx.createBiquadFilter();
        masterHighPass.type = 'highpass';
        masterHighPass.frequency.value = 28;
        masterHighPass.Q.value = 0.5;

        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.setValueAtTime(-12, ctx.currentTime);
        compressor.knee.setValueAtTime(16, ctx.currentTime);
        compressor.ratio.setValueAtTime(4.5, ctx.currentTime);
        compressor.attack.setValueAtTime(0.002, ctx.currentTime);
        compressor.release.setValueAtTime(0.14, ctx.currentTime);

        // Acoustic Environment Convolvers (Street Slapback + Subterranean Vault + Interior Room)
        const streetReverb = ctx.createConvolver();
        streetReverb.buffer = this.buildImpulseResponse(
          ctx,
          0.62,
          8.2,
          [0.013, 0.029, 0.047, 0.071, 0.104],
          0.011,
        );
        const streetReverbGain = ctx.createGain();
        streetReverbGain.gain.setValueAtTime(0.8, ctx.currentTime);

        const undergroundReverb = ctx.createConvolver();
        undergroundReverb.buffer = this.buildImpulseResponse(
          ctx,
          1.5,
          3.1,
          [0.011, 0.023, 0.041, 0.067, 0.101, 0.143],
          0.018,
        );
        const undergroundReverbGain = ctx.createGain();
        undergroundReverbGain.gain.setValueAtTime(0.9, ctx.currentTime);

        const roomReverb = ctx.createConvolver();
        roomReverb.buffer = this.buildImpulseResponse(
          ctx,
          0.42,
          6.5,
          [0.008, 0.019, 0.033, 0.052],
          0.008,
        );
        const roomReverbGain = ctx.createGain();
        roomReverbGain.gain.setValueAtTime(0.7, ctx.currentTime);

        masterSaturator.connect(masterHighPass);
        masterHighPass.connect(compressor);
        streetReverb.connect(streetReverbGain);
        streetReverbGain.connect(compressor);
        undergroundReverb.connect(undergroundReverbGain);
        undergroundReverbGain.connect(compressor);
        roomReverb.connect(roomReverbGain);
        roomReverbGain.connect(compressor);

        compressor.connect(this.masterGain = ctx.createGain());
        this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.94, ctx.currentTime);
        this.masterGain.connect(ctx.destination);

        this.ctx = ctx;
        this.masterSaturator = masterSaturator;
        this.compressor = compressor;
        this.streetReverb = streetReverb;
        this.streetReverbGain = streetReverbGain;
        this.undergroundReverb = undergroundReverb;
        this.undergroundReverbGain = undergroundReverbGain;
        this.roomReverb = roomReverb;
        this.roomReverbGain = roomReverbGain;
        this.applyListener();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private applyListener() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const l = ctx.listener;
    if ('positionX' in l) {
      l.positionX.setValueAtTime(this.listener.x, now);
      l.positionY.setValueAtTime(this.listener.y, now);
      l.positionZ.setValueAtTime(this.listener.z, now);
      l.forwardX.setValueAtTime(Math.sin(this.listener.yaw) * Math.cos(this.listener.pitch), now);
      l.forwardY.setValueAtTime(Math.sin(this.listener.pitch), now);
      l.forwardZ.setValueAtTime(Math.cos(this.listener.yaw) * Math.cos(this.listener.pitch), now);
      l.upX.setValueAtTime(0, now);
      l.upY.setValueAtTime(1, now);
      l.upZ.setValueAtTime(0, now);
    } else {
      const legacy = l as unknown as {
        setPosition?: (cx: number, cy: number, cz: number) => void;
        setOrientation?: (fx: number, fy: number, fz: number, ux: number, uy: number, uz: number) => void;
      };
      legacy.setPosition?.(this.listener.x, this.listener.y, this.listener.z);
      legacy.setOrientation?.(
        Math.sin(this.listener.yaw) * Math.cos(this.listener.pitch),
        Math.sin(this.listener.pitch),
        Math.cos(this.listener.yaw) * Math.cos(this.listener.pitch),
        0,
        1,
        0,
      );
    }
  }

  private get output(): AudioNode {
    return this.masterSaturator ?? this.compressor ?? this.ctx!.destination;
  }

  private buildImpulseResponse(
    ctx: AudioContext,
    durationSec: number,
    decayRate: number,
    earlyTapSeconds: number[],
    preDelaySec = 0.012,
  ): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buf = ctx.createBuffer(2, length, ctx.sampleRate);
    const pre = Math.min(length - 1, Math.floor(preDelaySec * ctx.sampleRate));
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        if (i < pre) {
          data[i] = 0;
          continue;
        }
        const t = (i - pre) / ctx.sampleRate;
        const env = Math.exp(-t * decayRate);
        const white = Math.random() * 2 - 1;
        // Air absorption low-pass progressive damping
        const damp = Math.max(0.05, 0.62 - t * 0.42);
        lp = lp + damp * (white - lp);
        data[i] = lp * env * 0.33;
      }
      earlyTapSeconds.forEach((tapSec, idx) => {
        // Per-channel, slightly detuned early reflections for a wider room.
        const jitter = (Math.random() - 0.5) * 0.0012;
        const sampleIdx = Math.floor((tapSec + jitter) * ctx.sampleRate);
        if (sampleIdx > pre && sampleIdx < length - 8) {
          const amp = (0.5 / (idx + 1.1)) * (idx % 2 === 0 ? 1 : -0.8) * (ch === 0 ? 1 : 0.8);
          data[sampleIdx] += amp;
          data[sampleIdx + 1] += amp * 0.5;
          data[sampleIdx + 2] += amp * 0.22;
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

    const length = Math.floor(ctx.sampleRate * 4.0);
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

  private rand(min: number, max: number): number {
    return min + Math.random() * (max - min);
  }

  /**
   * Creates a per-event dry bus. When a world position is supplied the bus is
   * routed through a panner and a distance-based air-absorption low-pass, so
   * distant impacts get quieter and duller without any extra DSP per layer.
   */
  private createSink(position?: Vec3, space: Space = 'street'): AudioSink {
    const ctx = this.ctx!;
    const input = ctx.createGain();
    let send: AudioNode = input;

    if (position) {
      const panner = ctx.createPanner();
      panner.panningModel = 'equalpower';
      panner.distanceModel = 'inverse';
      panner.refDistance = 1.15;
      panner.maxDistance = 42;
      panner.rolloffFactor = 1.12;
      panner.positionX.value = position.x;
      panner.positionY.value = position.y;
      panner.positionZ.value = position.z;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 0.4;
      const dist = Math.hypot(
        position.x - this.listener.x,
        position.y - this.listener.y,
        position.z - this.listener.z,
      );
      lp.frequency.value = Math.max(420, Math.min(20000, 22000 / (1 + dist * 0.13)));

      input.connect(panner);
      panner.connect(lp);
      lp.connect(this.output);
      send = lp;
    } else {
      input.connect(this.output);
    }

    if (space === 'underground' && this.undergroundReverb) {
      const g = ctx.createGain();
      g.gain.value = 0.22;
      send.connect(g);
      g.connect(this.undergroundReverb);
    } else if (space === 'room' && this.roomReverb) {
      const g = ctx.createGain();
      g.gain.value = 0.18;
      send.connect(g);
      g.connect(this.roomReverb);
    }

    return { input, send };
  }

  private connectToSink(
    ctx: AudioContext,
    node: AudioNode,
    sink: AudioSink,
    streetSend = 0,
    undergroundSend = 0,
  ) {
    node.connect(sink.input);
    if (streetSend > 0.001 && this.streetReverb) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(streetSend, ctx.currentTime);
      sink.send.connect(g);
      g.connect(this.streetReverb);
    }
    if (undergroundSend > 0.001 && this.undergroundReverb) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(undergroundSend, ctx.currentTime);
      sink.send.connect(g);
      g.connect(this.undergroundReverb);
    }
  }

  private playNoise(ctx: AudioContext, sink: AudioSink, opts: NoiseLayerOptions) {
    const at = opts.at ?? ctx.currentTime;
    const dur = Math.max(0.012, opts.dur);
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx, opts.kind ?? 'white');
    const offset = Math.random() * Math.max(0, src.buffer.duration - dur - 0.05);
    src.start(at, offset, dur + 0.02);

    const filter = ctx.createBiquadFilter();
    filter.type = opts.type;
    filter.frequency.setValueAtTime(Math.max(25, opts.freqStart), at);
    filter.frequency.exponentialRampToValueAtTime(Math.max(25, opts.freqEnd), at + dur);
    filter.Q.setValueAtTime(Math.max(0.2, opts.q ?? 0.8), at);

    const gain = ctx.createGain();
    const attack = Math.min(opts.attack ?? 0.004, dur * 0.4);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, opts.gain), at + attack);
    const release = Math.max(attack + 0.004, opts.release ?? dur);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + Math.min(dur, release));

    let tail: AudioNode = gain;
    if (opts.saturate && this.satHotCurve) {
      const shaper = ctx.createWaveShaper();
      shaper.curve = this.satHotCurve;
      filter.connect(shaper);
      shaper.connect(gain);
    } else {
      filter.connect(gain);
    }

    this.connectToSink(
      ctx,
      tail,
      sink,
      opts.streetSend ?? 0,
      opts.undergroundSend ?? 0,
    );
    src.stop(at + dur + 0.03);
  }

  private playTone(ctx: AudioContext, sink: AudioSink, opts: ToneLayerOptions) {
    const at = opts.at ?? ctx.currentTime;
    const dur = Math.max(0.015, opts.dur);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = opts.type;
    osc.frequency.setValueAtTime(Math.max(25, opts.freqStart), at);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), at + dur * 0.75);

    gain.gain.setValueAtTime(0.0001, at);
    const attack = Math.min(opts.attack ?? 0.0025, dur * 0.4);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, opts.gain), at + attack);
    const release = Math.max(attack + 0.004, opts.release ?? dur);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + Math.min(dur, release));

    let tail: AudioNode = gain;
    if (opts.filter) {
      const f = ctx.createBiquadFilter();
      f.type = opts.filter.type;
      f.frequency.value = opts.filter.frequency;
      f.Q.value = opts.filter.q ?? 0.8;
      if (opts.filter.gain) f.gain.value = opts.filter.gain;
      gain.connect(f);
      tail = f;
    }
    if (opts.saturate && this.satHotCurve) {
      const shaper = ctx.createWaveShaper();
      shaper.curve = this.satHotCurve;
      tail.connect(shaper);
      tail = shaper;
    }

    this.connectToSink(
      ctx,
      tail,
      sink,
      opts.streetSend ?? 0,
      opts.undergroundSend ?? 0,
    );
    osc.start(at);
    osc.stop(at + dur + 0.01);
  }

  private playPartials(
    ctx: AudioContext,
    sink: AudioSink,
    partials: readonly ModalPartial[],
    opts: PartialsOptions = {},
  ) {
    const at = opts.at ?? ctx.currentTime;
    const bus = ctx.createGain();
    let tail: AudioNode = bus;

    if (opts.filterFrequency) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = opts.filterFrequency;
      f.Q.value = opts.filterQ ?? 0.7;
      bus.connect(f);
      tail = f;
    }
    if (opts.saturate && this.satHotCurve) {
      const shaper = ctx.createWaveShaper();
      shaper.curve = this.satHotCurve;
      tail.connect(shaper);
      tail = shaper;
    }

    const out = ctx.createGain();
    out.gain.value = 1;
    tail.connect(out);
    this.connectToSink(
      ctx,
      out,
      sink,
      opts.streetSend ?? 0,
      opts.undergroundSend ?? 0,
    );

    for (const p of partials) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = p.type ?? 'sine';
      osc.frequency.setValueAtTime(Math.max(30, p.freq), at);
      if (p.detune) osc.detune.setValueAtTime(p.detune, at);
      const decay = Math.max(0.012, p.decay);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(Math.max(0.0002, p.gain), at + 0.0015);
      g.gain.exponentialRampToValueAtTime(0.0001, at + decay);
      osc.connect(g);
      g.connect(bus);
      osc.start(at);
      osc.stop(at + decay + 0.01);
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
    kind: 'white' | 'pink' | 'brown' | 'crackle',
    opts?: {
      attackSec?: number;
      streetSend?: number;
      undergroundSend?: number;
      saturate?: boolean;
    },
    sink?: AudioSink,
  ) {
    const target = sink ?? this.createSink(undefined, 'street');
    this.playNoise(ctx, target, {
      at: startTime,
      dur,
      type: filterType,
      freqStart,
      freqEnd,
      q,
      gain: peakGain,
      kind,
      attack: opts?.attackSec,
      saturate: opts?.saturate,
      streetSend: opts?.streetSend,
      undergroundSend: opts?.undergroundSend,
    });
  }

  private playDampedBodyPulse(
    ctx: AudioContext,
    startTime: number,
    freqStart: number,
    freqEnd: number,
    durSec: number,
    peakGain: number,
    type: OscillatorType,
    streetSend = 0,
    undergroundSend = 0,
    sink?: AudioSink,
  ) {
    const target = sink ?? this.createSink(undefined, 'street');
    this.playTone(ctx, target, {
      at: startTime,
      dur: durSec,
      type,
      freqStart,
      freqEnd,
      gain: peakGain,
      attack: 0.0025,
      streetSend,
      undergroundSend,
    });
  }

  private playModalResonance(
    ctx: AudioContext,
    startTime: number,
    partials: readonly ModalPartial[],
    streetSend = 0,
    undergroundSend = 0,
    sink?: AudioSink,
  ) {
    const target = sink ?? this.createSink(undefined, 'street');
    this.playPartials(ctx, target, partials, { at: startTime, streetSend, undergroundSend });
  }

  private silenceVehicleNodes() {
    if (!this.ctx || !this.vehicleNodes) return;
    const now = this.ctx.currentTime;
    const n = this.vehicleNodes;
    n.engGain.gain.setTargetAtTime(0, now, 0.05);
    n.valvetrainGain.gain.setTargetAtTime(0, now, 0.04);
    n.roadGain.gain.setTargetAtTime(0, now, 0.05);
    n.road2Gain.gain.setTargetAtTime(0, now, 0.05);
    n.exhaustGain.gain.setTargetAtTime(0, now, 0.05);
    n.brakeGain.gain.setTargetAtTime(0, now, 0.04);
    n.skidGain.gain.setTargetAtTime(0, now, 0.04);
    n.reverbSend.gain.setTargetAtTime(0, now, 0.05);
    this.lastGear = 0;
    this.lastThrottle = 0;
  }

  private silenceAmbientNodes() {
    if (!this.ctx || !this.ambientNodes) return;
    const now = this.ctx.currentTime;
    this.ambientNodes.surfaceGain.gain.setTargetAtTime(0, now, 0.08);
    this.ambientNodes.surfaceAirGain.gain.setTargetAtTime(0, now, 0.08);
    this.ambientNodes.cityGain.gain.setTargetAtTime(0, now, 0.08);
    this.ambientNodes.tunnelGain.gain.setTargetAtTime(0, now, 0.08);
    this.ambientNodes.tunnelRumbleGain.gain.setTargetAtTime(0, now, 0.08);
  }

  private silenceWeatherNodes() {
    if (!this.ctx || !this.rainNodes) return;
    const now = this.ctx.currentTime;
    this.rainNodes.rainGain.gain.setTargetAtTime(0, now, 0.08);
    this.rainNodes.rainLowGain.gain.setTargetAtTime(0, now, 0.08);
    this.rainNodes.rainHighGain.gain.setTargetAtTime(0, now, 0.08);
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

      // High air / room-tone layer so the street does not sound like a single rumble
      const surfaceAirSrc = ctx.createBufferSource();
      surfaceAirSrc.buffer = this.getNoiseBuffer(ctx, 'pink');
      surfaceAirSrc.loop = true;

      const surfaceAirFilter = ctx.createBiquadFilter();
      surfaceAirFilter.type = 'bandpass';
      surfaceAirFilter.frequency.setValueAtTime(1900, now);
      surfaceAirFilter.Q.setValueAtTime(0.55, now);

      const surfaceAirGain = ctx.createGain();
      surfaceAirGain.gain.setValueAtTime(0.0001, now);

      surfaceAirSrc.connect(surfaceAirFilter);
      surfaceAirFilter.connect(surfaceAirGain);
      surfaceAirGain.connect(this.output);
      surfaceAirSrc.start(now);

      // Distant traffic bed: slow swells of low-mid city wash
      const citySrc = ctx.createBufferSource();
      citySrc.buffer = this.getNoiseBuffer(ctx, 'pink');
      citySrc.loop = true;

      const cityFilter = ctx.createBiquadFilter();
      cityFilter.type = 'bandpass';
      cityFilter.frequency.setValueAtTime(520, now);
      cityFilter.Q.setValueAtTime(0.65, now);

      const cityGain = ctx.createGain();
      cityGain.gain.setValueAtTime(0.0001, now);

      const cityLfo = ctx.createOscillator();
      cityLfo.type = 'sine';
      cityLfo.frequency.setValueAtTime(0.055, now);
      const cityLfoGain = ctx.createGain();
      cityLfoGain.gain.setValueAtTime(0.0035, now);
      cityLfo.connect(cityLfoGain);
      cityLfoGain.connect(cityGain.gain);

      citySrc.connect(cityFilter);
      cityFilter.connect(cityGain);
      cityGain.connect(this.output);
      citySrc.start(now);
      cityLfo.start(now);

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

      // Deep tunnel ventilation rumble
      const tunnelRumbleSrc = ctx.createBufferSource();
      tunnelRumbleSrc.buffer = this.getNoiseBuffer(ctx, 'brown');
      tunnelRumbleSrc.loop = true;

      const tunnelRumbleFilter = ctx.createBiquadFilter();
      tunnelRumbleFilter.type = 'lowpass';
      tunnelRumbleFilter.frequency.setValueAtTime(85, now);
      tunnelRumbleFilter.Q.setValueAtTime(0.8, now);

      const tunnelRumbleGain = ctx.createGain();
      tunnelRumbleGain.gain.setValueAtTime(0.0001, now);

      tunnelRumbleSrc.connect(tunnelRumbleFilter);
      tunnelRumbleFilter.connect(tunnelRumbleGain);
      tunnelRumbleGain.connect(this.output);
      tunnelRumbleSrc.start(now);

      this.ambientNodes = {
        surfaceSrc,
        surfaceFilter,
        surfaceLfo,
        surfaceLfoGain,
        surfaceGain,
        surfaceAirSrc,
        surfaceAirFilter,
        surfaceAirGain,
        citySrc,
        cityFilter,
        cityGain,
        cityLfo,
        cityLfoGain,
        tunnelSrc,
        tunnelFilter,
        tunnelGain,
        tunnelRumbleSrc,
        tunnelRumbleFilter,
        tunnelRumbleGain,
      };
      this.ambientClock = now;
    }

    const now = ctx.currentTime;
    const dt = Math.min(0.12, Math.max(0, now - this.ambientClock));
    this.ambientClock = now;

    const n = this.ambientNodes;
    n.surfaceGain.gain.setTargetAtTime(isUnderground ? 0.0001 : 0.022, now, 0.25);
    n.surfaceAirGain.gain.setTargetAtTime(isUnderground ? 0.0001 : 0.0045, now, 0.3);
    n.cityGain.gain.setTargetAtTime(isUnderground ? 0.0001 : 0.006, now, 0.4);
    n.tunnelGain.gain.setTargetAtTime(isUnderground ? 0.036 : 0.0001, now, 0.25);
    n.tunnelRumbleGain.gain.setTargetAtTime(isUnderground ? 0.02 : 0.0001, now, 0.35);

    // Occasional water droplets in the sewers sell the underground space.
    if (isUnderground) {
      this.dripTimer -= dt;
      if (this.dripTimer <= 0) {
        this.dripTimer = this.rand(1.8, 5.5);
        this.playDrip(ctx, now + dt);
      }
    } else {
      this.dripTimer = 2.5;
    }
  }

  private playDrip(ctx: AudioContext, at: number) {
    const sink = this.createSink(undefined, 'underground');
    const f = this.jitter(1650, 0.18);
    this.playNoise(ctx, sink, {
      at,
      dur: 0.05,
      type: 'highpass',
      freqStart: f,
      freqEnd: f * 0.62,
      q: 0.9,
      gain: 0.05,
      kind: 'white',
      undergroundSend: 0.5,
    });
    this.playPartials(
      ctx,
      sink,
      [
        { freq: f * 0.52, gain: 0.02, decay: 0.07 },
        { freq: f * 1.48, gain: 0.008, decay: 0.04 },
      ],
      { at, undergroundSend: 0.45 },
    );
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

      // Low rain on roofs / ground
      const rainLowSrc = ctx.createBufferSource();
      rainLowSrc.buffer = this.getNoiseBuffer(ctx, 'brown');
      rainLowSrc.loop = true;

      const rainLowFilter = ctx.createBiquadFilter();
      rainLowFilter.type = 'lowpass';
      rainLowFilter.frequency.setValueAtTime(700, now);
      rainLowFilter.Q.setValueAtTime(0.6, now);

      const rainLowGain = ctx.createGain();
      rainLowGain.gain.setValueAtTime(0.0001, now);

      rainLowSrc.connect(rainLowFilter);
      rainLowFilter.connect(rainLowGain);
      rainLowGain.connect(this.output);
      rainLowSrc.start(now);

      // High patter / individual drops
      const rainHighSrc = ctx.createBufferSource();
      rainHighSrc.buffer = this.getNoiseBuffer(ctx, 'white');
      rainHighSrc.loop = true;

      const rainHighFilter = ctx.createBiquadFilter();
      rainHighFilter.type = 'highpass';
      rainHighFilter.frequency.setValueAtTime(3800, now);
      rainHighFilter.Q.setValueAtTime(0.5, now);

      const rainHighGain = ctx.createGain();
      rainHighGain.gain.setValueAtTime(0.0001, now);

      rainHighSrc.connect(rainHighFilter);
      rainHighFilter.connect(rainHighGain);
      rainHighGain.connect(this.output);
      if (this.streetReverb) {
        const revSend = ctx.createGain();
        revSend.gain.setValueAtTime(0.1, now);
        rainHighGain.connect(revSend);
        revSend.connect(this.streetReverb);
      }
      rainHighSrc.start(now);

      this.rainNodes = { rainSrc, rainFilter, rainGain, rainLowSrc, rainLowFilter, rainLowGain, rainHighSrc, rainHighFilter, rainHighGain };
    }

    const now = ctx.currentTime;
    const targetGain = Math.min(0.065, Math.max(0.005, wetness * 0.055));
    this.rainNodes.rainGain.gain.setTargetAtTime(targetGain, now, 0.15);
    this.rainNodes.rainFilter.frequency.setTargetAtTime(1200 + wetness * 600, now, 0.2);
    this.rainNodes.rainLowGain.gain.setTargetAtTime(0.012 + wetness * 0.02, now, 0.25);
    this.rainNodes.rainLowFilter.frequency.setTargetAtTime(500 + wetness * 300, now, 0.3);
    this.rainNodes.rainHighGain.gain.setTargetAtTime(0.008 + wetness * 0.012, now, 0.25);
    this.rainNodes.rainHighFilter.frequency.setTargetAtTime(3400 + wetness * 1200, now, 0.3);
  }

  playThunder() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Nearby shock transient + rolling sub-bass
    this.playNoise(
      ctx,
      this.createSink(undefined, 'street'),
      {
        at: now,
        dur: 0.35,
        type: 'lowpass',
        freqStart: 450,
        freqEnd: 75,
        q: 1.4,
        gain: 0.28,
        kind: 'brown',
        attack: 0.02,
        saturate: true,
        streetSend: 0.65,
      },
    );
    this.playDampedBodyPulse(ctx, now + 0.01, 75, 24, 0.42, 0.32, 'sine', 0.45);
    this.playFilteredNoise(ctx, now + 0.12, 1.8, 'lowpass', 280, 45, 0.8, 0.22, 'brown', {
      attackSec: 0.15,
      streetSend: 0.75,
    });

    // Distant rolling rumbles arrive seconds after the first crack.
    const roll = (delay: number, dur: number, gain: number, freq: number) => {
      this.playFilteredNoise(
        ctx,
        now + delay,
        dur,
        'lowpass',
        freq,
        32,
        0.7,
        gain,
        'brown',
        { attackSec: Math.min(0.6, dur * 0.25), streetSend: 0.8 },
      );
    };
    roll(this.rand(0.35, 0.9), 3.2, 0.2, 210);
    roll(this.rand(1.1, 1.9), 3.6, 0.16, 150);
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

      const sirenOsc2 = ctx.createOscillator();
      sirenOsc2.type = 'sawtooth';
      sirenOsc2.frequency.setValueAtTime(682.5, now);
      sirenOsc2.detune.setValueAtTime(7, now);

      const sirenLfo = ctx.createOscillator();
      sirenLfo.type = 'sine';
      sirenLfo.frequency.setValueAtTime(0.45, now); // Dual-tone European police siren cycle

      const sirenLfoGain = ctx.createGain();
      sirenLfoGain.gain.setValueAtTime(260, now);
      sirenLfo.connect(sirenLfoGain);
      sirenLfoGain.connect(sirenOsc.frequency);

      // Slow swell on top of the wail
      const sirenLfo2 = ctx.createOscillator();
      sirenLfo2.type = 'sine';
      sirenLfo2.frequency.setValueAtTime(0.23, now);
      const sirenLfo2Gain = ctx.createGain();
      sirenLfo2Gain.gain.setValueAtTime(0.012, now);
      sirenLfo2.connect(sirenLfo2Gain);
      sirenLfo2Gain.connect(sirenOsc2.frequency);

      const sirenFilter = ctx.createBiquadFilter();
      sirenFilter.type = 'bandpass';
      sirenFilter.frequency.setValueAtTime(850, now);
      sirenFilter.Q.setValueAtTime(2.2, now);

      const sirenGain = ctx.createGain();
      sirenGain.gain.setValueAtTime(0.0001, now);

      sirenOsc.connect(sirenFilter);
      sirenOsc2.connect(sirenFilter);
      sirenFilter.connect(sirenGain);
      sirenGain.connect(this.output);
      if (this.streetReverb) {
        const revSend = ctx.createGain();
        revSend.gain.setValueAtTime(0.35, now);
        sirenGain.connect(revSend);
        revSend.connect(this.streetReverb);
      }
      sirenOsc.start(now);
      sirenOsc2.start(now);
      sirenLfo.start(now);
      sirenLfo2.start(now);

      this.sirenNodes = { sirenOsc, sirenOsc2, sirenLfo, sirenLfoGain, sirenLfo2, sirenLfo2Gain, sirenFilter, sirenGain };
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
      const engKnockOsc = ctx.createOscillator();
      const engKnockGain = ctx.createGain();
      engMainOsc.type = 'sawtooth';
      engHalfOsc.type = 'triangle';
      engCamOsc.type = 'sawtooth';
      engKnockOsc.type = 'triangle';
      engMainOsc.frequency.setValueAtTime(44, now);
      engHalfOsc.frequency.setValueAtTime(22, now);
      engCamOsc.frequency.setValueAtTime(88.4, now);
      engKnockOsc.frequency.setValueAtTime(22, now);
      engKnockGain.gain.setValueAtTime(0.12, now);

      // Idle combustion irregularity / cam lope LFO
      const flutterLfo = ctx.createOscillator();
      flutterLfo.type = 'sine';
      flutterLfo.frequency.setValueAtTime(7.5, now);
      const flutterGain = ctx.createGain();
      flutterGain.gain.setValueAtTime(1.4, now);
      flutterLfo.connect(flutterGain);
      flutterGain.connect(engMainOsc.frequency);
      flutterGain.connect(engCamOsc.frequency);

      // Slow idle surge so the van does not sound like a static machine
      const idleLfo = ctx.createOscillator();
      idleLfo.type = 'sine';
      idleLfo.frequency.setValueAtTime(0.7, now);
      const idleGain = ctx.createGain();
      idleGain.gain.setValueAtTime(0.006, now);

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
      idleLfo.connect(idleGain);
      idleGain.connect(engGain.gain);

      const reverbSend = ctx.createGain();
      reverbSend.gain.setValueAtTime(0.14, now);

      engMainOsc.connect(engShaper);
      engHalfOsc.connect(engLowFilter);
      engCamOsc.connect(engShaper);
      engKnockOsc.connect(engKnockGain);
      engKnockGain.connect(engLowFilter);
      engShaper.connect(engBarkFilter);
      engBarkFilter.connect(engLowFilter);
      engLowFilter.connect(engGain);
      engGain.connect(this.output);
      engGain.connect(reverbSend);
      if (this.streetReverb) reverbSend.connect(this.streetReverb);

      engMainOsc.start(now);
      engHalfOsc.start(now);
      engCamOsc.start(now);
      engKnockOsc.start(now);
      flutterLfo.start(now);
      idleLfo.start(now);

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

      // Tire roar / carcass squash layer
      const road2Src = ctx.createBufferSource();
      road2Src.buffer = this.getNoiseBuffer(ctx, 'white');
      road2Src.loop = true;

      const road2Filter = ctx.createBiquadFilter();
      road2Filter.type = 'bandpass';
      road2Filter.frequency.setValueAtTime(1200, now);
      road2Filter.Q.setValueAtTime(0.55, now);

      const road2Gain = ctx.createGain();
      road2Gain.gain.setValueAtTime(0.0001, now);

      road2Src.connect(road2Filter);
      road2Filter.connect(road2Gain);
      road2Gain.connect(this.output);
      road2Src.start(now);

      // Exhaust blowdown / procelain sheen
      const exhaustSrc = ctx.createBufferSource();
      exhaustSrc.buffer = this.getNoiseBuffer(ctx, 'pink');
      exhaustSrc.loop = true;

      const exhaustFilter = ctx.createBiquadFilter();
      exhaustFilter.type = 'bandpass';
      exhaustFilter.frequency.setValueAtTime(420, now);
      exhaustFilter.Q.setValueAtTime(0.9, now);

      const exhaustGain = ctx.createGain();
      exhaustGain.gain.setValueAtTime(0.0001, now);

      exhaustSrc.connect(exhaustFilter);
      exhaustFilter.connect(exhaustGain);
      exhaustGain.connect(this.output);
      exhaustGain.connect(reverbSend);
      exhaustSrc.start(now);

      // Brake hiss / release
      const brakeSrc = ctx.createBufferSource();
      brakeSrc.buffer = this.getNoiseBuffer(ctx, 'white');
      brakeSrc.loop = true;

      const brakeFilter = ctx.createBiquadFilter();
      brakeFilter.type = 'bandpass';
      brakeFilter.frequency.setValueAtTime(3200, now);
      brakeFilter.Q.setValueAtTime(1.1, now);

      const brakeGain = ctx.createGain();
      brakeGain.gain.setValueAtTime(0.0001, now);

      brakeSrc.connect(brakeFilter);
      brakeFilter.connect(brakeGain);
      brakeGain.connect(this.output);
      brakeSrc.start(now);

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

      const skidFilterC = ctx.createBiquadFilter();
      skidFilterC.type = 'bandpass';
      skidFilterC.frequency.setValueAtTime(3400, now);
      skidFilterC.Q.setValueAtTime(7.5, now);

      const skidGain = ctx.createGain();
      skidGain.gain.setValueAtTime(0.0001, now);

      skidSrc.connect(skidFilterA);
      skidSrc.connect(skidFilterB);
      skidSrc.connect(skidFilterC);
      skidFilterA.connect(skidGain);
      skidFilterB.connect(skidGain);
      skidFilterC.connect(skidGain);
      skidGain.connect(this.output);
      skidGain.connect(reverbSend);
      skidSrc.start(now);

      this.vehicleNodes = {
        engMainOsc,
        engHalfOsc,
        engCamOsc,
        engKnockOsc,
        engKnockGain,
        flutterLfo,
        flutterGain,
        idleLfo,
        idleGain,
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
        road2Src,
        road2Filter,
        road2Gain,
        exhaustSrc,
        exhaustFilter,
        exhaustGain,
        brakeSrc,
        brakeFilter,
        brakeGain,
        skidSrc,
        skidFilterA,
        skidFilterB,
        skidFilterC,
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

    const gear = speedAbs < 0.8 ? 0 : speedAbs < 9 ? 1 : speedAbs < 16 ? 2 : 3;
    if (gear !== this.lastGear && speedAbs > 0.9) {
      this.lastGear = gear;
      this.playTransmissionThunk(ctx, now, gear);
    } else if (speedAbs < 0.5) {
      this.lastGear = 0;
    }

    // Overrun exhaust pops when the driver lifts off the throttle at speed.
    if (this.lastThrottle > 0.08 && throttle <= 0.02 && speedAbs > 3.2 && !isBraking) {
      this.playExhaustPop(ctx, now, speedAbs);
    }
    this.lastThrottle = throttle;

    nodes.engMainOsc.frequency.setTargetAtTime(baseHz, now, 0.055);
    nodes.engHalfOsc.frequency.setTargetAtTime(baseHz * 0.5, now, 0.055);
    nodes.engCamOsc.frequency.setTargetAtTime(baseHz * 2.01, now, 0.055);
    nodes.engKnockOsc.frequency.setTargetAtTime(baseHz * 0.5, now, 0.07);
    nodes.engKnockGain.gain.setTargetAtTime(0.1 + throttleMag * 0.08, now, 0.08);
    nodes.flutterLfo.frequency.setTargetAtTime(6.5 + rpm * 7.0, now, 0.08);
    nodes.flutterGain.gain.setTargetAtTime(1.5 - rpm * 0.7, now, 0.08);
    nodes.idleLfo.frequency.setTargetAtTime(0.55 + rpm * 0.5, now, 0.15);
    nodes.idleGain.gain.setTargetAtTime(0.004 + throttleMag * 0.003, now, 0.12);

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
    nodes.road2Filter.frequency.setTargetAtTime(900 + normSpeed * 1400, now, 0.09);
    nodes.road2Gain.gain.setTargetAtTime(
      speedAbs > 0.6 ? 0.003 + Math.min(0.012, speedAbs * 0.0012) : 0.0001,
      now,
      0.09,
    );
    nodes.exhaustFilter.frequency.setTargetAtTime(340 + rpm * 260, now, 0.1);
    nodes.exhaustGain.gain.setTargetAtTime(
      0.003 + throttleMag * 0.007 + normSpeed * 0.004,
      now,
      0.1,
    );
    nodes.brakeFilter.frequency.setTargetAtTime(2600 + Math.min(1800, speedAbs * 220), now, 0.05);
    nodes.brakeGain.gain.setTargetAtTime(
      isBraking && speedAbs > 1 ? Math.min(0.02, (speedAbs - 1) * 0.004) : 0.0001,
      now,
      0.05,
    );

    const effectiveSlip = Math.max(
      driftSlip,
      isBraking && speedAbs > 3.6 ? (speedAbs - 3.6) * 0.35 : 0,
    );
    const skidLevel =
      effectiveSlip > 0.85 ? Math.min(0.048, (effectiveSlip - 0.85) * 0.014) : 0.0001;
    nodes.skidFilterA.frequency.setTargetAtTime(1060 + Math.min(480, speedAbs * 30), now, 0.05);
    nodes.skidFilterB.frequency.setTargetAtTime(2080 + Math.min(700, speedAbs * 42), now, 0.05);
    nodes.skidFilterC.frequency.setTargetAtTime(3200 + Math.min(900, speedAbs * 70), now, 0.06);
    nodes.skidGain.gain.setTargetAtTime(skidLevel, now, 0.04);

    nodes.reverbSend.gain.setTargetAtTime(isUnderground ? 0.36 : 0.12, now, 0.12);
  }

  private playTransmissionThunk(ctx: AudioContext, now: number, gear: number) {
    const sink = this.createSink(undefined, 'street');
    const base = gear === 1 ? 130 : gear === 2 ? 105 : 88;
    this.playTone(ctx, sink, {
      at: now,
      dur: 0.075,
      type: 'sine',
      freqStart: base,
      freqEnd: 42,
      gain: 0.075,
      attack: 0.0015,
      streetSend: 0.06,
    });
    this.playNoise(ctx, sink, {
      at: now,
      dur: 0.045,
      type: 'bandpass',
      freqStart: 900,
      freqEnd: 320,
      q: 1.2,
      gain: 0.035,
      kind: 'pink',
      attack: 0.001,
      streetSend: 0.05,
    });
  }

  private playExhaustPop(ctx: AudioContext, now: number, speed: number) {
    const sink = this.createSink(undefined, 'street');
    const strength = Math.min(0.05, 0.018 + speed * 0.0025);
    this.playNoise(ctx, sink, {
      at: now,
      dur: 0.16,
      type: 'lowpass',
      freqStart: 620,
      freqEnd: 110,
      q: 0.9,
      gain: strength,
      kind: 'brown',
      attack: 0.004,
      saturate: true,
      streetSend: 0.12,
    });
    this.playTone(ctx, sink, {
      at: now,
      dur: 0.09,
      type: 'sine',
      freqStart: 95,
      freqEnd: 38,
      gain: strength * 0.8,
      attack: 0.002,
    });
  }

  stopVehicleAudio() {
    if (this.vehicleNodes) {
      const n = this.vehicleNodes;
      this.vehicleNodes = null;
      try {
        n.engMainOsc.stop();
        n.engHalfOsc.stop();
        n.engCamOsc.stop();
        n.engKnockOsc.stop();
        n.engKnockGain.disconnect();
        n.flutterLfo.stop();
        n.idleLfo.stop();
        n.valvetrainSrc.stop();
        n.roadSrc.stop();
        n.road2Src.stop();
        n.exhaustSrc.stop();
        n.brakeSrc.stop();
        n.skidSrc.stop();
        n.engMainOsc.disconnect();
        n.engHalfOsc.disconnect();
        n.engCamOsc.disconnect();
        n.engKnockOsc.disconnect();
        n.engKnockGain.disconnect();
        n.flutterLfo.disconnect();
        n.flutterGain.disconnect();
        n.idleLfo.disconnect();
        n.idleGain.disconnect();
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
        n.road2Src.disconnect();
        n.road2Filter.disconnect();
        n.road2Gain.disconnect();
        n.exhaustSrc.disconnect();
        n.exhaustFilter.disconnect();
        n.exhaustGain.disconnect();
        n.brakeSrc.disconnect();
        n.brakeFilter.disconnect();
        n.brakeGain.disconnect();
        n.skidSrc.disconnect();
        n.skidFilterA.disconnect();
        n.skidFilterB.disconnect();
        n.skidFilterC.disconnect();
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
        a.surfaceAirSrc.stop();
        a.citySrc.stop();
        a.cityLfo.stop();
        a.tunnelSrc.stop();
        a.tunnelRumbleSrc.stop();
        a.surfaceSrc.disconnect();
        a.surfaceFilter.disconnect();
        a.surfaceLfo.disconnect();
        a.surfaceLfoGain.disconnect();
        a.surfaceGain.disconnect();
        a.surfaceAirSrc.disconnect();
        a.surfaceAirFilter.disconnect();
        a.surfaceAirGain.disconnect();
        a.citySrc.disconnect();
        a.cityFilter.disconnect();
        a.cityGain.disconnect();
        a.cityLfo.disconnect();
        a.cityLfoGain.disconnect();
        a.tunnelSrc.disconnect();
        a.tunnelFilter.disconnect();
        a.tunnelGain.disconnect();
        a.tunnelRumbleSrc.disconnect();
        a.tunnelRumbleFilter.disconnect();
        a.tunnelRumbleGain.disconnect();
      } catch {
        // ignore ambient teardown races
      }
    }
    if (this.rainNodes) {
      const r = this.rainNodes;
      this.rainNodes = null;
      try {
        r.rainSrc.stop();
        r.rainLowSrc.stop();
        r.rainHighSrc.stop();
        r.rainSrc.disconnect();
        r.rainFilter.disconnect();
        r.rainGain.disconnect();
        r.rainLowSrc.disconnect();
        r.rainLowFilter.disconnect();
        r.rainLowGain.disconnect();
        r.rainHighSrc.disconnect();
        r.rainHighFilter.disconnect();
        r.rainHighGain.disconnect();
      } catch {
        // ignore teardown race
      }
    }
    if (this.sirenNodes) {
      const s = this.sirenNodes;
      this.sirenNodes = null;
      try {
        s.sirenOsc.stop();
        s.sirenOsc2.stop();
        s.sirenLfo.stop();
        s.sirenLfo2.stop();
        s.sirenOsc.disconnect();
        s.sirenLfo.disconnect();
        s.sirenLfoGain.disconnect();
        s.sirenOsc2.disconnect();
        s.sirenLfo2.disconnect();
        s.sirenLfo2Gain.disconnect();
        s.sirenFilter.disconnect();
        s.sirenGain.disconnect();
      } catch {
        // ignore teardown race
      }
    }
  }

  playFootstep(
    sprint: boolean,
    crouch: boolean,
    underground: boolean,
    surface: 'asphalt' | 'grass' | 'wood' | 'concrete' | 'metal' = 'asphalt',
    enclosed = underground,
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const space: Space = underground ? 'underground' : enclosed ? 'room' : 'street';
    const sink = this.createSink(undefined, space);
    const uSend = underground ? 0.3 : 0;
    const sSend = underground ? 0 : sprint ? 0.06 : 0.03;
    const baseGain = crouch ? 0.03 : sprint ? 0.085 : 0.055;

    // Heel strike: membrane impulse + dark sole thud
    const heelFreq = this.jitter(
      surface === 'metal' ? 140 : surface === 'wood' ? 125 : surface === 'grass' ? 70 : 88,
      0.1,
    );
    this.playTone(ctx, sink, {
      at: now,
      dur: 0.03,
      type: 'sine',
      freqStart: heelFreq,
      freqEnd: 28,
      gain: baseGain * 0.9,
      attack: 0.0015,
      streetSend: sSend * 0.5,
      undergroundSend: uSend * 0.45,
    });
    this.playNoise(ctx, sink, {
      at: now,
      dur: sprint ? 0.06 : 0.04,
      type: 'lowpass',
      freqStart:
        surface === 'metal' ? 1800 : surface === 'wood' ? 1400 : surface === 'grass' ? 520 : 780,
      freqEnd: 140,
      q: 0.8,
      gain: baseGain,
      kind: 'brown',
      saturate: surface === 'metal' || surface === 'concrete',
      streetSend: sSend * 0.5,
      undergroundSend: uSend * 0.7,
    });

    // Forefoot weight roll & grit scuff, delayed slightly.
    const toeDelay = sprint ? 0.022 : 0.032;
    let f1: number;
    let f2: number;
    let q: number;
    let kind: 'white' | 'pink' | 'brown' | 'crackle';
    let gainMul: number;
    switch (surface) {
      case 'metal':
        f1 = this.jitter(2400, 0.12);
        f2 = 900;
        q = 1.6;
        kind = 'crackle';
        gainMul = 1.1;
        break;
      case 'wood':
        f1 = this.jitter(1800, 0.12);
        f2 = 700;
        q = 1.4;
        kind = 'pink';
        gainMul = 0.95;
        break;
      case 'grass':
        f1 = this.jitter(900, 0.15);
        f2 = 420;
        q = 1.0;
        kind = 'crackle';
        gainMul = 0.75;
        break;
      case 'concrete':
        f1 = this.jitter(1500, 0.1);
        f2 = 600;
        q = 1.2;
        kind = 'crackle';
        gainMul = 1.0;
        break;
      default:
        f1 = this.jitter(sprint ? 1900 : 1350, 0.12);
        f2 = sprint ? 700 : 520;
        q = 1.1;
        kind = 'crackle';
        gainMul = 0.9;
    }
    this.playNoise(ctx, sink, {
      at: now + toeDelay,
      dur: sprint ? 0.07 : 0.05,
      type: 'bandpass',
      freqStart: f1,
      freqEnd: f2,
      q,
      gain: baseGain * 0.8 * gainMul,
      kind,
      attack: 0.005,
      streetSend: sSend,
      undergroundSend: uSend,
    });

    if (underground) {
      this.playNoise(ctx, sink, {
        at: now + toeDelay + 0.01,
        dur: 0.18,
        type: 'lowpass',
        freqStart: 500,
        freqEnd: 180,
        q: 0.8,
        gain: baseGain * 0.25,
        kind: 'pink',
        undergroundSend: 0.55,
      });
    }
  }

  playJump() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const sink = this.createSink(undefined, 'street');

    // Dual-boot asphalt push-off grit + leather/suit cloth shift
    this.playNoise(ctx, sink, {
      at: now,
      dur: 0.052,
      type: 'bandpass',
      freqStart: this.jitter(1450, 0.1),
      freqEnd: 560,
      q: 1.1,
      gain: 0.075,
      kind: 'crackle',
      streetSend: 0.06,
    });
    this.playNoise(ctx, sink, {
      at: now + 0.012,
      dur: 0.095,
      type: 'bandpass',
      freqStart: this.jitter(520, 0.09),
      freqEnd: 960,
      q: 1.2,
      gain: 0.062,
      kind: 'pink',
      attack: 0.014,
    });
    this.playTone(ctx, sink, {
      at: now,
      dur: 0.032,
      type: 'sine',
      freqStart: 88,
      freqEnd: 40,
      gain: 0.065,
      attack: 0.002,
    });
    // Cloth/body stretch as the player leaves the ground
    this.playNoise(ctx, sink, {
      at: now + 0.02,
      dur: 0.11,
      type: 'bandpass',
      freqStart: 1200,
      freqEnd: 520,
      q: 1.0,
      gain: 0.03,
      kind: 'pink',
      attack: 0.02,
      streetSend: 0.04,
    });
  }

  playLand(
    strength = 0.6,
    surface: 'asphalt' | 'grass' | 'wood' | 'concrete' | 'metal' = 'asphalt',
    space: Space = 'street',
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const s = Math.max(0.2, Math.min(1.0, strength));
    const sink = this.createSink(undefined, space);
    const uSend = space === 'underground' ? 0.35 : 0;
    const sSend = space === 'street' ? 0.06 : 0;
    const mul = surface === 'metal' ? 1.15 : surface === 'wood' ? 1.05 : 1;
    const base = 0.14 * s * mul;

    // Left/right boot micro-staggered landing impact
    [0, 0.02].forEach((offset, idx) => {
      const m = idx === 0 ? 1 : 0.68;
      const f =
        surface === 'metal'
          ? this.jitter(120, 0.08)
          : surface === 'wood'
            ? this.jitter(95, 0.08)
            : surface === 'grass'
              ? this.jitter(68, 0.1)
              : this.jitter(82, 0.08);
      this.playTone(ctx, sink, {
        at: now + offset,
        dur: 0.036 + s * 0.02,
        type: 'sine',
        freqStart: f,
        freqEnd: 26,
        gain: base * 0.9 * m,
        attack: 0.0015,
        streetSend: sSend * 0.5,
        undergroundSend: uSend * 0.45,
      });
      this.playNoise(ctx, sink, {
        at: now + offset,
        dur: 0.085 + s * 0.03,
        type: 'lowpass',
        freqStart:
          surface === 'metal' ? 1400 : surface === 'wood' ? 1100 : surface === 'grass' ? 420 : 520,
        freqEnd: 120,
        q: 0.85,
        gain: base * m,
        kind: 'brown',
        saturate: surface === 'metal',
        streetSend: sSend * 0.5,
        undergroundSend: uSend * 0.7,
      });
    });

    // Gravel scatter + coat settle
    this.playNoise(ctx, sink, {
      at: now + 0.012,
      dur: 0.095,
      type: 'bandpass',
      freqStart: surface === 'metal' ? 2600 : 1850,
      freqEnd: 740,
      q: 1.0,
      gain: 0.085 * s * mul,
      kind: 'crackle',
      attack: 0.004,
      streetSend: sSend,
      undergroundSend: uSend,
    });

    if (s > 0.7) {
      this.playNoise(ctx, sink, {
        at: now + 0.03,
        dur: 0.16,
        type: 'lowpass',
        freqStart: 900,
        freqEnd: 220,
        q: 0.9,
        gain: 0.06 * s,
        kind: 'brown',
        streetSend: sSend * 0.8,
        undergroundSend: uSend * 0.6,
      });
      this.playTone(ctx, sink, {
        at: now + 0.02,
        dur: 0.06,
        type: 'sine',
        freqStart: 70,
        freqEnd: 24,
        gain: 0.09 * s,
        attack: 0.002,
        streetSend: sSend * 0.5,
        undergroundSend: uSend * 0.4,
      });
    }
    if (space !== 'street') {
      this.playNoise(ctx, sink, {
        at: now + 0.04,
        dur: 0.22,
        type: 'lowpass',
        freqStart: 420,
        freqEnd: 140,
        q: 0.8,
        gain: 0.05 * s,
        kind: 'pink',
        undergroundSend: space === 'underground' ? 0.5 : 0,
      });
    }
  }

  playBodyImpact(strength = 0.6, position?: Vec3, space: Space = 'street') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const s = Math.max(0.25, Math.min(1.0, strength));
    const sink = this.createSink(position, space);

    // Heavy ragdoll torso cavity thump
    this.playDampedBodyPulse(
      ctx,
      now,
      this.jitter(76, 0.08),
      26,
      0.042,
      0.16 * s,
      'sine',
      0,
      space === 'underground' ? 0.25 : 0,
      sink,
    );
    this.playFilteredNoise(ctx, now, 0.11, 'lowpass', 340, 82, 0.8, 0.16 * s, 'brown', {
      saturate: true,
      streetSend: 0.08,
      undergroundSend: space === 'underground' ? 0.2 : 0,
    }, sink);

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
      { streetSend: 0.04, undergroundSend: space === 'underground' ? 0.12 : 0 },
      sink,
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
      { streetSend: 0.06, undergroundSend: space === 'underground' ? 0.14 : 0 },
      sink,
    );

    if (s > 0.55 && Math.random() < 0.65) {
      // Bone / joint crack under heavier impacts
      this.playFilteredNoise(
        ctx,
        now + 0.012,
        0.045,
        'highpass',
        this.jitter(1900, 0.14),
        900,
        1.4,
        0.06 * (s - 0.5) * 2,
        'crackle',
        { streetSend: 0.1 },
        sink,
      );
    }
    if (s > 0.8) {
      this.playFilteredNoise(ctx, now + 0.025, 0.14, 'bandpass', 1250, 420, 1.0, 0.06 * s, 'crackle', {
        streetSend: 0.14,
        undergroundSend: space === 'underground' ? 0.2 : 0,
      }, sink);
      this.playTone(ctx, sink, {
        at: now + 0.015,
        dur: 0.07,
        type: 'sine',
        freqStart: 62,
        freqEnd: 22,
        gain: 0.08 * s,
        attack: 0.002,
        streetSend: 0.05,
      });
    }
    if (space === 'room') {
      this.playNoise(ctx, sink, {
        at: now + 0.06,
        dur: 0.22,
        type: 'lowpass',
        freqStart: 420,
        freqEnd: 140,
        q: 0.8,
        gain: 0.05 * s,
        kind: 'pink',
        undergroundSend: 0,
      });
    }
  }

  playPunch(hit: boolean, position?: Vec3, space: Space = 'street') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const sink = this.createSink(position, space);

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
      { attackSec: 0.014, streetSend: 0.03 },
      sink,
    );
    // Cloth snap at the end of the swing
    this.playFilteredNoise(
      ctx,
      now + 0.055,
      0.022,
      'highpass',
      this.jitter(2400, 0.15),
      1600,
      1.2,
      0.035,
      'white',
      { streetSend: 0.02 },
      sink,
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
        sink,
      );
      // 3. Heavy ribcage / body cavity thump
      this.playDampedBodyPulse(ctx, tHit, this.jitter(118, 0.08), 36, 0.036, 0.22, 'sine', 0.05, 0, sink);
      this.playFilteredNoise(ctx, tHit, 0.088, 'lowpass', 280, 75, 0.9, 0.16, 'brown', {
        saturate: true,
        undergroundSend: space === 'underground' ? 0.12 : 0,
      }, sink);
      // 4. Micro-cartilage / leather knuckle snap
      this.playFilteredNoise(ctx, tHit + 0.004, 0.025, 'highpass', 2200, 1400, 1.1, 0.09, 'crackle', {
        streetSend: 0.04,
      }, sink);
      // 5. Secondary impact resonance
      this.playFilteredNoise(
        ctx,
        tHit + 0.028,
        0.05,
        'bandpass',
        this.jitter(620, 0.12),
        240,
        1.2,
        0.065,
        'pink',
        { streetSend: 0.05 },
        sink,
      );
    }
  }

  playKnockout(position?: Vec3, space: Space = 'street') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const sink = this.createSink(position, space);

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
      sink,
    );
    this.playModalResonance(
      ctx,
      now,
      [
        { freq: this.jitter(1380, 0.08), gain: 0.055, decay: 0.022 },
        { freq: this.jitter(2180, 0.08), gain: 0.04, decay: 0.016 },
      ],
      0.06,
      0,
      sink,
    );
    this.playDampedBodyPulse(ctx, now, 112, 30, 0.048, 0.24, 'sine', 0.08, 0, sink);
    this.playFilteredNoise(ctx, now, 0.12, 'lowpass', 320, 70, 0.8, 0.18, 'brown', {
      saturate: true,
      undergroundSend: space === 'underground' ? 0.14 : 0,
    }, sink);

    // Delayed limp body slump onto pavement
    this.playFilteredNoise(ctx, now + 0.18, 0.11, 'lowpass', 380, 95, 0.9, 0.11, 'brown', {
      streetSend: 0.09,
      undergroundSend: space === 'underground' ? 0.18 : 0,
    }, sink);
    // Shoulder / hip settle layers sell the body collapsing
    this.playFilteredNoise(
      ctx,
      now + 0.29,
      0.07,
      'bandpass',
      this.jitter(620, 0.12),
      280,
      1.1,
      0.055,
      'pink',
      { streetSend: 0.06 },
      sink,
    );
    this.playDampedBodyPulse(ctx, now + 0.36, 92, 32, 0.05, 0.075, 'sine', 0.04, 0, sink);
    if (space === 'room') {
      this.playNoise(ctx, sink, {
        at: now + 0.1,
        dur: 0.25,
        type: 'lowpass',
        freqStart: 400,
        freqEnd: 140,
        q: 0.8,
        gain: 0.045,
        kind: 'pink',
        undergroundSend: 0,
      });
    }
  }

  playBulletFleshImpact(isHeadshot = false, position?: Vec3, space: Space = 'street') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.012;
    const sink = this.createSink(position, space);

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
      0,
      sink,
    );

    // 2. Wet arterial flesh splatter squelch (two passes for a longer bleed)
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
      sink,
    );
    this.playFilteredNoise(
      ctx,
      now + 0.032,
      isHeadshot ? 0.12 : 0.08,
      'bandpass',
      this.jitter(isHeadshot ? 1250 : 980, 0.15),
      this.jitter(480, 0.14),
      1.5,
      (isHeadshot ? 0.16 : 0.11) * (Math.random() * 0.4 + 0.8),
      'pink',
      { saturate: true, undergroundSend: space === 'underground' ? 0.1 : 0 },
      sink,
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
      { streetSend: 0.05 },
      sink,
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
        sink,
      );
      this.playModalResonance(
        ctx,
        now + 0.004,
        [
          { freq: this.jitter(3150, 0.1), gain: 0.045, decay: 0.02 },
          { freq: this.jitter(4420, 0.1), gain: 0.022, decay: 0.012 },
        ],
        0.1,
        0,
        sink,
      );
    } else {
      this.playFilteredNoise(
        ctx,
        now + 0.008,
        0.032,
        'highpass',
        this.jitter(1800, 0.15),
        1100,
        1.2,
        0.05,
        'crackle',
        { streetSend: 0.04 },
        sink,
      );
    }
  }

  private playGunBang(
    ctx: AudioContext,
    sink: AudioSink,
    strength: number,
    tailSec: number,
    lowFreqStart: number,
    crackFreq: number,
    isRevolver: boolean,
  ) {
    const now = ctx.currentTime;

    // 1. Sub-ms ballistic supersonic shockwave crack (saturated)
    this.playNoise(ctx, sink, {
      at: now,
      dur: 0.032,
      type: 'highpass',
      freqStart: this.jitter(crackFreq, 0.06),
      freqEnd: 920,
      q: 0.8,
      gain: strength * 0.85,
      kind: 'white',
      attack: 0.001,
      saturate: true,
      streetSend: 0.38,
    });

    // 2. Propellant gas blast + acoustic street echo via ConvolverNode
    this.playNoise(ctx, sink, {
      at: now + 0.003,
      dur: tailSec,
      type: 'lowpass',
      freqStart: 4200,
      freqEnd: 190,
      q: 0.7,
      gain: strength * 0.78,
      kind: 'pink',
      attack: 0.002,
      saturate: true,
      streetSend: 0.44,
    });

    // 3. Deep barrel-pressure chest punch (<38ms damped)
    this.playDampedBodyPulse(ctx, now, this.jitter(lowFreqStart, 0.06), 36, 0.042, strength * 0.56, 'sine', 0.16, 0, sink);
    this.playFilteredNoise(ctx, now, 0.11, 'lowpass', 280, 68, 0.85, strength * 0.65, 'brown', {
      saturate: true,
      streetSend: 0.28,
    }, sink);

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
      0,
      sink,
    );
    // Ejector / casing-funnel tick on semi-autos
    if (!isRevolver) {
      this.playModalResonance(
        ctx,
        now + 0.052,
        [
          { freq: this.jitter(3180, 0.08), gain: strength * 0.022, decay: 0.008 },
          { freq: this.jitter(4760, 0.08), gain: strength * 0.012, decay: 0.006 },
        ],
        0.04,
        0,
        sink,
      );
    }

    // 5. Outdoor muzzle echo (suppressed shots never get one)
    if (!isRevolver && strength > 0.3) {
      this.playNoise(ctx, sink, {
        at: now + 0.095,
        dur: 0.2,
        type: 'lowpass',
        freqStart: 1500,
        freqEnd: 320,
        q: 0.9,
        gain: strength * 0.16,
        kind: 'pink',
        attack: 0.004,
        streetSend: 0.3,
      });
    }
  }

  playPistolShot(position?: Vec3, space: Space = 'street') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playGunBang(ctx, this.createSink(position, space), 0.62, 0.22, 175, 2250, false);
  }

  playRevolverShot(position?: Vec3, space: Space = 'street') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playGunBang(ctx, this.createSink(position, space), 0.78, 0.31, 138, 1720, true);
  }

  playSilencedShot(position?: Vec3, space: Space = 'street') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const sink = this.createSink(position, space);

    // 1. Tight baffled suppressor gas puff ("pfft")
    this.playNoise(ctx, sink, {
      at: now,
      dur: 0.052,
      type: 'bandpass',
      freqStart: this.jitter(1280, 0.08),
      freqEnd: 320,
      q: 1.3,
      gain: 0.24,
      kind: 'pink',
      attack: 0.002,
      saturate: true,
      streetSend: 0.09,
    });

    // 2. Muffled subsonic breech thump (<28ms)
    this.playDampedBodyPulse(ctx, now, 165, 48, 0.028, 0.14, 'sine', 0.04, 0, sink);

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
        {},
        sink,
      );
      this.playModalResonance(
        ctx,
        now + offset,
        [{ freq: this.jitter(idx === 0 ? 3450 : 2890, 0.06), gain: 0.038, decay: 0.014 }],
        0,
        0,
        sink,
      );
    });

    // 4. Residual gas tail
    this.playNoise(ctx, sink, {
      at: now + 0.02,
      dur: 0.14,
      type: 'bandpass',
      freqStart: 900,
      freqEnd: 380,
      q: 1.1,
      gain: 0.045,
      kind: 'pink',
      attack: 0.02,
      streetSend: 0.1,
    });
  }

  playBulletCasingDrop(position?: Vec3, space: Space = 'street') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const sink = this.createSink(position, space);
    [0, 0.052, 0.092].forEach((offset, idx) => {
      const vol = 0.045 / (idx + 1);
      const freq = this.jitter(idx === 0 ? 3850 : 4320, 0.08);
      this.playModalResonance(ctx, now + offset, [
        { freq, gain: vol, decay: 0.024 },
        { freq: freq * 1.48, gain: vol * 0.42, decay: 0.014 },
      ], 0, 0, sink);
      if (idx === 1) {
        this.playNoise(ctx, sink, {
          at: now + offset + 0.035,
          dur: 0.045,
          type: 'bandpass',
          freqStart: 1900,
          freqEnd: 800,
          q: 1.1,
          gain: 0.014,
          kind: 'crackle',
          streetSend: 0.04,
        });
      }
    });
  }

  playPickup(position?: Vec3, space: Space = 'street') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const sink = this.createSink(position, space);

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
      { attackSec: 0.008, streetSend: 0.03 },
      sink,
    );
    this.playFilteredNoise(ctx, now + 0.024, 0.026, 'highpass', 2400, 1400, 1.3, 0.045, 'crackle', {
      streetSend: 0.03,
    }, sink);
    this.playModalResonance(ctx, now + 0.026, [
      { freq: this.jitter(2250, 0.07), gain: 0.028, decay: 0.018 },
      { freq: this.jitter(3680, 0.07), gain: 0.018, decay: 0.012 },
    ], 0, 0, sink);
    // Small cloth rustle as the item is pulled free
    this.playFilteredNoise(
      ctx,
      now + 0.035,
      0.06,
      'bandpass',
      this.jitter(1400, 0.15),
      700,
      1.2,
      0.03,
      'pink',
      { attackSec: 0.012, streetSend: 0.03 },
      sink,
    );
  }

  playSewerTransition(position?: Vec3, space: Space = 'underground') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const sink = this.createSink(position, space);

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
      sink,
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
      sink,
    );
    this.playDampedBodyPulse(ctx, now + 0.055, 110, 34, 0.048, 0.16, 'sine', 0, 0.45, sink);
    // Hydraulic / pressure release as the shaft seats
    this.playFilteredNoise(
      ctx,
      now + 0.16,
      0.2,
      'bandpass',
      this.jitter(900, 0.12),
      300,
      1.0,
      0.055,
      'pink',
      { attackSec: 0.05, undergroundSend: 0.45 },
      sink,
    );
    // Distant reflection of the lid grind
    this.playFilteredNoise(
      ctx,
      now + 0.3,
      0.22,
      'lowpass',
      420,
      120,
      0.9,
      0.06,
      'brown',
      { undergroundSend: 0.5 },
      sink,
    );
  }

  playDoorLatch(position?: Vec3, space: Space = 'street') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const sink = this.createSink(position, space);

    // 1. Exterior handle trigger click (0ms)
    this.playFilteredNoise(ctx, now, 0.016, 'highpass', 2600, 1500, 1.4, 0.085, 'white', {
      streetSend: 0.02,
    }, sink);
    this.playModalResonance(ctx, now, [{ freq: 2740, gain: 0.032, decay: 0.014 }], 0, 0, sink);

    // 2. Heavy rubber-gasket steel car door "ka-chunk" (+30ms)
    this.playDampedBodyPulse(ctx, now + 0.03, this.jitter(96, 0.07), 32, 0.042, 0.18, 'sine', 0.09, 0, sink);
    this.playFilteredNoise(ctx, now + 0.03, 0.085, 'lowpass', 310, 72, 0.9, 0.17, 'brown', {
      saturate: true,
      streetSend: 0.08,
    }, sink);
    this.playModalResonance(
      ctx,
      now + 0.032,
      [
        { freq: this.jitter(112, 0.06), gain: 0.075, decay: 0.055 },
        { freq: this.jitter(228, 0.06), gain: 0.045, decay: 0.038 },
      ],
      0.05,
      0,
      sink,
    );

    // 3. Rotary striker latch engage (+54ms) + deadbolt rattle (+86ms)
    this.playFilteredNoise(ctx, now + 0.054, 0.018, 'bandpass', 2100, 1200, 1.6, 0.06, 'white', {
      streetSend: 0.03,
    }, sink);
    this.playModalResonance(
      ctx,
      now + 0.086,
      [
        { freq: this.jitter(1480, 0.08), gain: 0.018, decay: 0.01 },
        { freq: this.jitter(2360, 0.08), gain: 0.012, decay: 0.008 },
      ],
      0.03,
      0,
      sink,
    );
  }

  playHorn(position?: Vec3, space: Space = 'street') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const sink = this.createSink(position, space);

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
    this.connectToSink(ctx, gain, sink, 0.22, 0);

    [370, 466.16].forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      // A second detuned voice adds reed body without turning it into a chord
      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2.005, now);
      const g2 = ctx.createGain();
      g2.gain.value = 0.18;
      osc2.connect(g2);
      g2.connect(shaper);
      osc.connect(shaper);
      osc.start(now);
      osc.stop(now + 0.29);
      osc2.start(now);
      osc2.stop(now + 0.29);
    });
  }

  playCashRegister(position?: Vec3, space: Space = 'street') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const sink = this.createSink(position, space);

    // Mechanical steel drawer spring & rail stop
    this.playFilteredNoise(ctx, now, 0.048, 'bandpass', 1850, 760, 1.5, 0.075, 'crackle', {
      streetSend: 0.03,
    }, sink);
    this.playModalResonance(ctx, now + 0.012, [{ freq: 420, gain: 0.045, decay: 0.035 }], 0, 0, sink);
    // Drawer rail rattle
    this.playFilteredNoise(ctx, now + 0.045, 0.06, 'bandpass', 1200, 500, 1.4, 0.035, 'pink', {
      streetSend: 0.03,
    }, sink);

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
      0,
      sink,
    );
    // Coin clink in the drawer
    this.playModalResonance(
      ctx,
      now + 0.09,
      [
        { freq: this.jitter(3850, 0.08), gain: 0.022, decay: 0.02 },
        { freq: this.jitter(5320, 0.08), gain: 0.012, decay: 0.012 },
      ],
      0.05,
      0,
      sink,
    );
  }

  playDrink(position?: Vec3, space: Space = 'street') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const sink = this.createSink(position, space);

    // 1. Aluminum pull-tab click + carbonated CO2 hiss
    this.playModalResonance(ctx, now, [{ freq: 2480, gain: 0.036, decay: 0.014 }], 0, 0, sink);
    this.playFilteredNoise(ctx, now + 0.01, 0.12, 'highpass', 4100, 2200, 0.9, 0.058, 'white', {
      streetSend: 0.03,
    }, sink);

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
        sink,
      );
      this.playDampedBodyPulse(ctx, now + offset, 115, 78, 0.032, 0.045, 'sine', 0, 0, sink);
    });

    // 3. Faint carbonation bubble tail
    this.playFilteredNoise(
      ctx,
      now + 0.34,
      0.09,
      'highpass',
      this.jitter(2800, 0.15),
      1800,
      1.2,
      0.018,
      'pink',
      { attackSec: 0.03 },
      sink,
    );
  }

  playEat(position?: Vec3, space: Space = 'street') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const sink = this.createSink(position, space);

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
        sink,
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
        {},
        sink,
      );
      // Saliva / jaw flex
      this.playFilteredNoise(
        ctx,
        now + off + 0.035,
        0.045,
        'bandpass',
        this.jitter(900, 0.15),
        420,
        2.0,
        0.035,
        'pink',
        {},
        sink,
      );
    });
  }

  playCrunch(position?: Vec3, space: Space = 'street') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const sink = this.createSink(position, space);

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
        sink,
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
        {},
        sink,
      );
      // Tiny fracture transient
      this.playModalResonance(
        ctx,
        now + offset + 0.004,
        [
          { freq: this.jitter(2900, 0.15), gain: 0.018, decay: 0.008 },
          { freq: this.jitter(4300, 0.15), gain: 0.01, decay: 0.006 },
        ],
        0,
        0,
        sink,
      );
    });
  }

  playSmoke(position?: Vec3, space: Space = 'street') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const sink = this.createSink(position, space);

    // Flint lighter wheel flick + gentle burning tobacco crackle & slow inhale
    this.playFilteredNoise(ctx, now, 0.024, 'highpass', 3600, 1900, 1.3, 0.075, 'crackle', {
      streetSend: 0.03,
    }, sink);
    this.playFilteredNoise(ctx, now + 0.04, 0.36, 'bandpass', 820, 420, 0.85, 0.095, 'pink', {
      attackSec: 0.06,
    }, sink);
    this.playFilteredNoise(ctx, now + 0.05, 0.32, 'highpass', 2900, 2100, 1.0, 0.032, 'crackle', {
      attackSec: 0.05,
    }, sink);
    // Ember spark
    this.playFilteredNoise(
      ctx,
      now + 0.075,
      0.018,
      'highpass',
      this.jitter(5200, 0.2),
      3200,
      1.4,
      0.035,
      'white',
      {},
      sink,
    );
  }

  playCarCrash(intensity = 0.7, position?: Vec3, space: Space = 'street') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const str = Math.max(0.2, Math.min(1.0, intensity));
    const sink = this.createSink(position, space);

    // 1. Heavy bumper & chassis frame impact
    this.playDampedBodyPulse(ctx, now, this.jitter(92, 0.08), 28, 0.048, 0.28 * str, 'sine', 0.22, 0, sink);
    this.playFilteredNoise(ctx, now, 0.16, 'lowpass', 360, 62, 0.8, 0.28 * str, 'brown', {
      saturate: true,
      streetSend: 0.24,
      undergroundSend: space === 'underground' ? 0.2 : 0,
    }, sink);

    // 2. Crumpling sheet-metal groan (inharmonic panel modal cluster + saturated noise)
    this.playFilteredNoise(ctx, now + 0.006, 0.24, 'bandpass', 940, 240, 1.3, 0.24 * str, 'pink', {
      saturate: true,
      streetSend: 0.26,
      undergroundSend: space === 'underground' ? 0.22 : 0,
    }, sink);
    this.playModalResonance(
      ctx,
      now + 0.004,
      [
        { freq: this.jitter(215, 0.09), gain: 0.085 * str, decay: 0.14 },
        { freq: this.jitter(348, 0.09), gain: 0.065 * str, decay: 0.11 },
        { freq: this.jitter(592, 0.09), gain: 0.042 * str, decay: 0.085 },
      ],
      0.18,
      space === 'underground' ? 0.2 : 0,
      sink,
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
          space === 'underground' ? 0.16 : 0,
          sink,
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
        sink,
      );
    }

    // 4. Secondary body/soil impact + dust if it lands hard
    if (str > 0.55) {
      const delay = 0.09 + Math.random() * 0.08;
      this.playFilteredNoise(
        ctx,
        now + delay,
        0.16,
        'lowpass',
        620,
        140,
        0.9,
        0.1 * str,
        'brown',
        { saturate: true, streetSend: 0.2 },
        sink,
      );
      this.playDampedBodyPulse(
        ctx,
        now + delay,
        this.jitter(110, 0.1),
        36,
        0.05,
        0.12 * str,
        'sine',
        0.12,
        0,
        sink,
      );
      if (space !== 'underground') {
        this.playFilteredNoise(
          ctx,
          now + delay + 0.02,
          0.22,
          'bandpass',
          1500,
          500,
          1.1,
          0.05 * str,
          'crackle',
          { streetSend: 0.18 },
          sink,
        );
      }
    }
  }

  playPropHit(light = true, position?: Vec3, space: Space = 'street') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const sink = this.createSink(position, space);

    if (light) {
      // Hollow plastic / metal trash bin clatter + bounce
      this.playFilteredNoise(ctx, now, 0.065, 'bandpass', 1120, 440, 1.4, 0.085, 'pink', {
        streetSend: 0.08,
      }, sink);
      this.playModalResonance(
        ctx,
        now,
        [
          { freq: this.jitter(285, 0.1), gain: 0.06, decay: 0.055 },
          { freq: this.jitter(455, 0.1), gain: 0.04, decay: 0.04 },
        ],
        0.06,
        0,
        sink,
      );
      this.playFilteredNoise(ctx, now + 0.062, 0.045, 'bandpass', 920, 380, 1.4, 0.048, 'pink', {
        streetSend: 0.06,
      }, sink);
      // Bounce ring
      this.playModalResonance(
        ctx,
        now + 0.09,
        [
          { freq: this.jitter(340, 0.12), gain: 0.022, decay: 0.05 },
          { freq: this.jitter(590, 0.12), gain: 0.012, decay: 0.035 },
        ],
        0.04,
        0,
        sink,
      );
    } else {
      // Dense wooden crate / steel post thud
      this.playDampedBodyPulse(ctx, now, this.jitter(115, 0.09), 38, 0.036, 0.14, 'sine', 0.08, 0, sink);
      this.playFilteredNoise(ctx, now, 0.095, 'lowpass', 480, 130, 0.9, 0.13, 'brown', {
        saturate: true,
        streetSend: 0.08,
      }, sink);
      this.playModalResonance(
        ctx,
        now,
        [
          { freq: this.jitter(172, 0.08), gain: 0.058, decay: 0.068 },
          { freq: this.jitter(286, 0.08), gain: 0.038, decay: 0.045 },
        ],
        0.06,
        0,
        sink,
      );
      // Dense secondary thud
      this.playDampedBodyPulse(ctx, now + 0.055, this.jitter(96, 0.1), 34, 0.04, 0.07, 'sine', 0.06, 0, sink);
    }
  }

  playSuspensionBump(strength = 0.6, space: Space = 'street') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const s = Math.max(0.2, Math.min(1, strength));
    const sink = this.createSink(undefined, space);

    // Pneumatic strut compression hiss + heavy rubber tire hollow bounce
    this.playFilteredNoise(ctx, now, 0.055, 'bandpass', 1550, 620, 1.3, 0.065 * s, 'pink', {
      streetSend: space === 'street' ? 0.04 : 0,
      undergroundSend: space === 'underground' ? 0.15 : 0,
    }, sink);
    this.playDampedBodyPulse(ctx, now, this.jitter(72, 0.08), 28, 0.042, 0.16 * s, 'sine', 0.04, 0, sink);
    this.playFilteredNoise(ctx, now, 0.095, 'lowpass', 240, 72, 1.1, 0.11 * s, 'brown', {
      undergroundSend: space === 'underground' ? 0.18 : 0,
    }, sink);
    // Chassis/body settle
    this.playTone(ctx, sink, {
      at: now + 0.015,
      dur: 0.08,
      type: 'sine',
      freqStart: 58,
      freqEnd: 26,
      gain: 0.06 * s,
      attack: 0.003,
      streetSend: 0.03,
    });
  }

  playDismemberment(position?: Vec3, space: Space = 'street') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const sink = this.createSink(position, space);

    // 1. Heavy tire crush pressure + wet fibrous tear
    this.playFilteredNoise(ctx, now, 0.19, 'lowpass', 340, 85, 0.9, 0.22, 'brown', {
      saturate: true,
      undergroundSend: space === 'underground' ? 0.2 : 0,
    }, sink);
    this.playFilteredNoise(ctx, now + 0.01, 0.18, 'bandpass', 1420, 360, 1.1, 0.2, 'pink', {
      saturate: true,
      streetSend: 0.07,
    }, sink);

    // 2. Crisp multi-partial bone fracture crack
    this.playFilteredNoise(ctx, now + 0.015, 0.045, 'highpass', 1900, 920, 1.4, 0.16, 'crackle', {
      saturate: true,
    }, sink);
    this.playModalResonance(ctx, now + 0.015, [
      { freq: this.jitter(960, 0.09), gain: 0.075, decay: 0.025 },
      { freq: this.jitter(1720, 0.09), gain: 0.052, decay: 0.018 },
    ], 0, 0, sink);

    // 3. Wet ground splatter droplets + second tear delayed
    this.playFilteredNoise(ctx, now + 0.085, 0.14, 'bandpass', 1650, 650, 1.3, 0.09, 'crackle', {
      streetSend: 0.08,
    }, sink);
    this.playFilteredNoise(
      ctx,
      now + 0.16,
      0.16,
      'bandpass',
      this.jitter(1200, 0.15),
      380,
      1.2,
      0.1,
      'pink',
      { saturate: true },
      sink,
    );
    this.playDampedBodyPulse(ctx, now + 0.19, 96, 36, 0.05, 0.1, 'sine', 0.06, 0, sink);
  }

  playCarUpgrade() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const sink = this.createSink(undefined, 'street');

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
        sink,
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
        sink,
      );
      this.playDampedBodyPulse(ctx, t, 175, 72, 0.02, 0.085, 'sine', 0, 0, sink);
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
      sink,
    );
    this.playDampedBodyPulse(ctx, now + 0.24, 128, 42, 0.038, 0.15, 'sine', 0.06, 0.18, sink);
    this.playModalResonance(
      ctx,
      now + 0.24,
      [
        { freq: 318, gain: 0.058, decay: 0.075 },
        { freq: 610, gain: 0.032, decay: 0.045 },
      ],
      0.06,
      0.18,
      sink,
    );
    // Final tool ringing in the bay
    this.playModalResonance(
      ctx,
      now + 0.34,
      [
        { freq: this.jitter(1840, 0.05), gain: 0.022, decay: 0.18 },
        { freq: this.jitter(2760, 0.05), gain: 0.012, decay: 0.12 },
      ],
      0.1,
      0.2,
      sink,
    );
  }
}

export const soundEngine = new SoundEngine();