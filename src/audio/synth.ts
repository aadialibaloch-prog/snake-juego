import { type Direction } from '../game/types';

export type SoundEffect =
  | 'eat'
  | 'bonus'
  | 'turn'
  | 'tongue'
  | 'wallHit'
  | 'selfHit'
  | 'dizzyEyes'
  | 'portal'
  | 'powerup'
  | 'boom'
  | 'spell'
  | 'gameOver'
  | 'newRecord'
  | 'milestone'
  | 'click'
  | 'ready';

export type SoundPack = 'cristal' | 'arcade' | 'suave' | 'cartoon';

export const MAX_CONCURRENT_VOICES = 6;
export const COMBO_WINDOW_MS = 2500;
export const DEFAULT_VOLUME = 70;

const PENTATONIC_LADDER = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5] as const;

export function computeStereoPan(xNorm: number): number {
  const clamped = Math.max(0, Math.min(1, xNorm));
  return Math.max(-0.4, Math.min(0.4, (clamped * 2 - 1) * 0.4));
}

export function nextLadderStep(
  prevIndex: number,
  elapsedMs: number,
  windowMs = COMBO_WINDOW_MS,
): number {
  if (elapsedMs > windowMs || prevIndex < 0) {
    return 0;
  }
  return Math.min(PENTATONIC_LADDER.length - 1, prevIndex + 1);
}

export interface AudioSynth {
  unlock(): void;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
  setVolume(volume: number): void;
  getVolume(): number;
  setPack(pack: SoundPack): void;
  play(effect: SoundEffect, options?: { xNorm?: number; nowMs?: number; dir?: Direction }): void;
}

interface ToneSpec {
  freqStart: number;
  freqEnd?: number | undefined;
  type: OscillatorType;
  durationSec: number;
  delaySec?: number;
  volume?: number;
  octaveUp?: boolean;
  noisePop?: boolean;
  lowPassHz?: number;
  priority?: boolean;
}

export function createAudioSynth(
  initialMuted = false,
  contextFactory?: () => AudioContext | null,
  initialVolume = DEFAULT_VOLUME,
): AudioSynth {
  let ctx: AudioContext | null = null;
  let bus: AudioNode | null = null;
  let master: GainNode | null = null;
  let muted = initialMuted;
  let volume = Math.max(0, Math.min(100, initialVolume));
  let pack: SoundPack = 'cristal';
  let activeVoices = 0;
  let ladderIdx = -1;
  let lastEatMs = -Infinity;

  function effectiveGain(): number {
    return muted ? 0 : (volume / 100) * 0.35;
  }

  function resolveContext(): AudioContext | null {
    if (ctx) {
      return ctx;
    }
    if (contextFactory) {
      ctx = contextFactory();
    } else if (typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        try {
          ctx = new AudioCtx();
        } catch {
          ctx = null;
        }
      }
    }
    if (ctx && !master) {
      master = ctx.createGain();
      master.gain.value = effectiveGain();
      master.connect(ctx.destination);

      // AUD-01: SFX bus -> DynamicsCompressor (-18 dB, ratio 3) -> master
      if (typeof ctx.createDynamicsCompressor === 'function') {
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -18;
        comp.ratio.value = 3;
        comp.connect(master);
        bus = comp;

        // 0.35s generated reverb send if createConvolver & createBuffer exist
        if (typeof ctx.createConvolver === 'function' && typeof ctx.createBuffer === 'function') {
          try {
            const len = Math.floor(ctx.sampleRate * 0.35);
            const ir = ctx.createBuffer(1, len, ctx.sampleRate);
            const data = ir.getChannelData(0);
            for (let i = 0; i < len; i++) {
              data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5);
            }
            const convolver = ctx.createConvolver();
            convolver.buffer = ir;
            const reverbGain = ctx.createGain();
            reverbGain.gain.value = 0.16;
            comp.connect(convolver);
            convolver.connect(reverbGain);
            reverbGain.connect(master);
          } catch {
            // Optional reverb send
          }
        }
      } else {
        bus = master;
      }
    }
    return ctx;
  }

  function scheduleTone(
    audioCtx: AudioContext,
    dest: AudioNode,
    spec: ToneSpec,
    panValue: number,
  ): void {
    if (!spec.priority && activeVoices >= MAX_CONCURRENT_VOICES) {
      return;
    }

    const now = audioCtx.currentTime + (spec.delaySec ?? 0);
    const pitchJitter = 1 + (Math.random() * 0.06 - 0.03); // AUD-02: ±3%
    const gainJitter = 1 + (Math.random() * 0.2 - 0.1); // ~±1 dB

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = spec.type;
    osc.frequency.setValueAtTime(spec.freqStart * pitchJitter, now);
    if (spec.freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, spec.freqEnd * pitchJitter),
        now + spec.durationSec,
      );
    }

    const peak = Math.min(1, (spec.volume ?? 0.55) * gainJitter);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + spec.durationSec);

    let chainEnd: AudioNode = gain;
    if (typeof audioCtx.createStereoPanner === 'function') {
      const panner = audioCtx.createStereoPanner();
      panner.pan.setValueAtTime(panValue, now);
      gain.connect(panner);
      chainEnd = panner;
    }

    if (spec.lowPassHz !== undefined && typeof audioCtx.createBiquadFilter === 'function') {
      const filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(spec.lowPassHz, now);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    chainEnd.connect(dest);
    activeVoices++;
    osc.onended = () => {
      activeVoices = Math.max(0, activeVoices - 1);
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(now);
    osc.stop(now + spec.durationSec + 0.015);

    if (spec.octaveUp && activeVoices < MAX_CONCURRENT_VOICES) {
      scheduleTone(
        audioCtx,
        dest,
        {
          ...spec,
          freqStart: spec.freqStart * 2,
          freqEnd: spec.freqEnd !== undefined ? spec.freqEnd * 2 : undefined,
          type: 'triangle',
          volume: (spec.volume ?? 0.5) * 0.35,
          octaveUp: false,
          noisePop: false,
        },
        panValue,
      );
    }

    if (spec.noisePop && typeof audioCtx.createBuffer === 'function') {
      scheduleNoiseBurst(audioCtx, dest, panValue, 0.025, 1900, 0.14, 0);
    }
  }

  function scheduleNoiseBurst(
    audioCtx: AudioContext,
    dest: AudioNode,
    panValue: number,
    durationSec: number,
    centerHz: number,
    gainPeak: number,
    delaySec = 0,
    filterType: BiquadFilterType = 'bandpass',
  ): void {
    if (
      typeof audioCtx.createBuffer !== 'function' ||
      typeof audioCtx.createBufferSource !== 'function'
    ) {
      return;
    }
    try {
      const len = Math.max(1, Math.floor(audioCtx.sampleRate * durationSec));
      const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.4);
      }
      const now = audioCtx.currentTime + delaySec;
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      const nGain = audioCtx.createGain();
      nGain.gain.setValueAtTime(gainPeak, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

      let head: AudioNode = src;
      if (typeof audioCtx.createBiquadFilter === 'function') {
        const filter = audioCtx.createBiquadFilter();
        filter.type = filterType;
        filter.frequency.setValueAtTime(centerHz, now);
        src.connect(filter);
        head = filter;
      }
      head.connect(nGain);

      if (typeof audioCtx.createStereoPanner === 'function') {
        const panner = audioCtx.createStereoPanner();
        panner.pan.setValueAtTime(panValue, now);
        nGain.connect(panner);
        panner.connect(dest);
      } else {
        nGain.connect(dest);
      }
      src.start(now);
    } catch {
      // Optional noise foley
    }
  }

  function packWave(): OscillatorType {
    switch (pack) {
      case 'arcade':
        return 'square';
      case 'suave':
        return 'sine';
      case 'cartoon':
        return 'triangle';
      default:
        return 'sine';
    }
  }

  return {
    unlock(): void {
      const audioCtx = resolveContext();
      if (audioCtx && audioCtx.state === 'suspended') {
        void audioCtx.resume().catch(() => undefined);
      }
    },

    setMuted(nextMuted: boolean): void {
      muted = nextMuted;
      if (master && ctx) {
        master.gain.setValueAtTime(effectiveGain(), ctx.currentTime);
      }
    },

    isMuted(): boolean {
      return muted;
    },

    setVolume(nextVolume: number): void {
      volume = Math.max(0, Math.min(100, nextVolume));
      if (master && ctx) {
        master.gain.setValueAtTime(effectiveGain(), ctx.currentTime);
      }
    },

    getVolume(): number {
      return volume;
    },

    setPack(nextPack: SoundPack): void {
      pack = nextPack;
    },

    play(effect: SoundEffect, options = {}): void {
      if (muted || volume <= 0) {
        return;
      }
      const audioCtx = resolveContext();
      if (!audioCtx || !bus) {
        return;
      }
      if (audioCtx.state === 'suspended') {
        void audioCtx.resume().catch(() => undefined);
      }

      const pan = computeStereoPan(options.xNorm ?? 0.5);
      const nowMs = options.nowMs ?? (typeof performance !== 'undefined' ? performance.now() : 0);
      const wave = packWave();

      switch (effect) {
        case 'eat': {
          ladderIdx = nextLadderStep(ladderIdx, nowMs - lastEatMs);
          lastEatMs = nowMs;
          const baseFreq = PENTATONIC_LADDER[ladderIdx]!;
          const freqScale = pack === 'suave' ? 0.8 : 1;
          // 3-stage crispy fruit crunch cluster (skin snap + 2 juicy bite crunches) + gulp/chime
          scheduleNoiseBurst(audioCtx, bus, pan, 0.022, 2950, 0.34, 0, 'bandpass');
          scheduleNoiseBurst(audioCtx, bus, pan, 0.048, 1550, 0.32, 0.022, 'bandpass');
          scheduleNoiseBurst(audioCtx, bus, pan, 0.042, 2150, 0.24, 0.054, 'bandpass');
          scheduleTone(
            audioCtx,
            bus,
            {
              type: wave,
              freqStart: baseFreq * freqScale,
              freqEnd:
                pack === 'cartoon'
                  ? baseFreq * 1.48
                  : pack === 'arcade'
                    ? baseFreq * 1.25
                    : baseFreq * 1.18 * freqScale,
              durationSec: 0.14,
              volume: pack === 'arcade' ? 0.34 : 0.46,
              octaveUp: pack === 'cristal',
              noisePop: false,
            },
            pan,
          );
          break;
        }
        case 'dizzyEyes': {
          // Enchanting swirling music-box / celesta shimmer synced with revolving dizzy eyes
          const notes = [1318.51, 1567.98, 1174.66, 1479.98, 1046.5];
          const pans = [-0.28, 0.28, -0.22, 0.22, 0];
          notes.forEach((freq, idx) => {
            scheduleTone(
              audioCtx,
              bus!,
              {
                type: idx % 2 === 0 ? 'sine' : 'triangle',
                freqStart: freq,
                freqEnd: freq * 1.03,
                durationSec: idx === notes.length - 1 ? 0.24 : 0.11,
                delaySec: idx * 0.068,
                volume: 0.34,
                priority: true,
              },
              pans[idx] ?? 0,
            );
          });
          break;
        }
        case 'tongue':
          // Crisp snake double tongue-flick ("tss-tss") + light snap
          scheduleNoiseBurst(audioCtx, bus, pan, 0.02, 4600, 0.12, 0, 'highpass');
          scheduleNoiseBurst(audioCtx, bus, pan, 0.022, 5400, 0.1, 0.045, 'highpass');
          scheduleTone(
            audioCtx,
            bus,
            {
              type: 'triangle',
              freqStart: 1150,
              freqEnd: 1850,
              durationSec: 0.024,
              delaySec: 0.015,
              volume: 0.07,
            },
            pan,
          );
          break;
        case 'wallHit':
          // Heavy stone/wall impact thud + brick crack + dizzy stagger
          ladderIdx = -1;
          scheduleNoiseBurst(audioCtx, bus, pan, 0.11, 780, 0.32, 0, 'lowpass');
          scheduleTone(
            audioCtx,
            bus,
            {
              type: 'triangle',
              freqStart: 135,
              freqEnd: 34,
              durationSec: 0.22,
              volume: 0.72,
              priority: true,
            },
            pan,
          );
          scheduleTone(
            audioCtx,
            bus,
            {
              type: pack === 'suave' ? 'triangle' : 'sawtooth',
              freqStart: 250,
              freqEnd: 88,
              durationSec: 0.24,
              delaySec: 0.05,
              volume: 0.36,
              lowPassHz: 680,
              priority: true,
            },
            pan,
          );
          break;
        case 'selfHit':
          // Comical self-bite chomp + rubbery upward boing + dizzy slide down
          ladderIdx = -1;
          scheduleNoiseBurst(audioCtx, bus, pan, 0.04, 1400, 0.2, 0, 'bandpass');
          scheduleTone(
            audioCtx,
            bus,
            {
              type: 'triangle',
              freqStart: 300,
              freqEnd: 590,
              durationSec: 0.09,
              volume: 0.56,
              priority: true,
            },
            pan,
          );
          scheduleTone(
            audioCtx,
            bus,
            {
              type: wave,
              freqStart: 540,
              freqEnd: 115,
              durationSec: 0.25,
              delaySec: 0.075,
              volume: 0.45,
              lowPassHz: 950,
              priority: true,
            },
            pan,
          );
          break;
        case 'portal':
          scheduleTone(
            audioCtx,
            bus,
            {
              type: 'sine',
              freqStart: 340,
              freqEnd: 1120,
              durationSec: 0.14,
              volume: 0.4,
            },
            pan,
          );
          scheduleTone(
            audioCtx,
            bus,
            {
              type: 'triangle',
              freqStart: 980,
              freqEnd: 460,
              durationSec: 0.14,
              delaySec: 0.07,
              volume: 0.32,
            },
            pan,
          );
          break;
        case 'powerup':
        case 'spell': {
          const notes = effect === 'spell' ? [587.33, 880.0, 1174.66] : [523.25, 659.25, 1046.5];
          notes.forEach((freq, idx) => {
            scheduleTone(
              audioCtx,
              bus!,
              {
                type: wave,
                freqStart: freq,
                durationSec: 0.08,
                delaySec: idx * 0.04,
                volume: 0.42,
                octaveUp: pack === 'cristal',
              },
              pan,
            );
          });
          break;
        }
        case 'boom':
          ladderIdx = -1;
          scheduleNoiseBurst(audioCtx, bus, pan, 0.26, 420, 0.42, 0, 'lowpass');
          scheduleTone(
            audioCtx,
            bus,
            {
              type: 'sawtooth',
              freqStart: 120,
              freqEnd: 28,
              durationSec: 0.28,
              volume: 0.72,
              lowPassHz: 500,
              priority: true,
            },
            pan,
          );
          break;
        case 'bonus': {
          const notes = [1046.5, 1318.51, 1567.98, 2093.0];
          notes.forEach((freq, idx) => {
            scheduleTone(
              audioCtx,
              bus!,
              {
                type: wave,
                freqStart: freq,
                durationSec: 0.06,
                delaySec: idx * 0.045,
                volume: 0.48,
                octaveUp: pack === 'cristal',
              },
              pan,
            );
          });
          break;
        }
        case 'turn': {
          const dir = options.dir;
          const dirSpec: Record<
            Direction,
            { f0: number; f1: number; nHz: number; panBias: number }
          > = {
            up: { f0: 440, f1: 587.33, nHz: 3100, panBias: 0 },
            down: { f0: 392, f1: 277.18, nHz: 1900, panBias: 0 },
            left: { f0: 329.63, f1: 369.99, nHz: 2400, panBias: -0.2 },
            right: { f0: 493.88, f1: 554.37, nHz: 2800, panBias: 0.2 },
          };
          const spec = dir ? dirSpec[dir] : { f0: 520, f1: 600, nHz: 2400, panBias: 0 };
          const turnPan = Math.max(-0.4, Math.min(0.4, pan + spec.panBias));
          scheduleNoiseBurst(audioCtx, bus, turnPan, 0.022, spec.nHz, 0.06, 0, 'bandpass');
          scheduleTone(
            audioCtx,
            bus,
            {
              type: pack === 'arcade' ? 'square' : 'triangle',
              freqStart: spec.f0,
              freqEnd: spec.f1,
              durationSec: 0.065,
              volume: pack === 'arcade' ? 0.12 : 0.22,
              lowPassHz: 1800,
            },
            turnPan,
          );
          break;
        }
        case 'gameOver':
          ladderIdx = -1;
          scheduleTone(
            audioCtx,
            bus,
            {
              type: 'sine',
              freqStart: 90,
              freqEnd: 45,
              durationSec: 0.18,
              volume: 0.65,
              priority: true,
            },
            pan,
          );
          scheduleTone(
            audioCtx,
            bus,
            {
              type: wave,
              freqStart: 330,
              freqEnd: 220,
              durationSec: 0.24,
              delaySec: 0.08,
              volume: 0.4,
              lowPassHz: 800,
              priority: true,
            },
            pan,
          );
          break;
        case 'newRecord': {
          const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
          notes.forEach((freq, idx) => {
            scheduleTone(
              audioCtx,
              bus!,
              {
                type: wave,
                freqStart: freq,
                durationSec: idx === notes.length - 1 ? 0.35 : 0.07,
                delaySec: idx * 0.055,
                volume: 0.55,
                octaveUp: true,
                priority: true,
              },
              0,
            );
          });
          break;
        }
        case 'milestone':
          scheduleTone(
            audioCtx,
            bus,
            { type: wave, freqStart: 523.25, durationSec: 0.09, volume: 0.5 },
            0,
          );
          scheduleTone(
            audioCtx,
            bus,
            {
              type: wave,
              freqStart: 783.99,
              durationSec: 0.18,
              delaySec: 0.08,
              volume: 0.55,
              octaveUp: true,
            },
            0,
          );
          break;
        case 'click':
          scheduleTone(
            audioCtx,
            bus,
            {
              type: 'triangle',
              freqStart: 880,
              freqEnd: 620,
              durationSec: 0.025,
              volume: 0.3,
            },
            0,
          );
          break;
        case 'ready':
          scheduleTone(
            audioCtx,
            bus,
            { type: wave, freqStart: 440, durationSec: 0.06, volume: 0.38 },
            0,
          );
          scheduleTone(
            audioCtx,
            bus,
            { type: wave, freqStart: 660, durationSec: 0.08, delaySec: 0.07, volume: 0.42 },
            0,
          );
          break;
      }
    },
  };
}
