import { type Direction } from '../game/types';

export type SoundEffect =
  | 'eat'
  | 'bonus'
  | 'bonusSpawn'
  | 'bonusExpire'
  | 'turn'
  | 'tongue'
  | 'wallHit'
  | 'selfHit'
  | 'dizzyEyes'
  | 'portal'
  | 'powerup'
  | 'boom'
  | 'spell'
  | 'poison'
  | 'swap'
  | 'key'
  | 'chest'
  | 'crate'
  | 'defuse'
  | 'ice'
  | 'magnet'
  | 'pause'
  | 'resume'
  | 'win'
  | 'gameOver'
  | 'newRecord'
  | 'milestone'
  | 'levelUp'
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
  unlock(): AudioContext | null;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
  setVolume(volume: number): void;
  getVolume(): number;
  setMasterVolume(volume: number): void;
  getMasterVolume(): number;
  setSfxEnabled(enabled: boolean): void;
  isSfxEnabled(): boolean;
  setSfxVolume(volume: number): void;
  getSfxVolume(): number;
  setMusicEnabled(enabled: boolean): void;
  isMusicEnabled(): boolean;
  setMusicVolume(volume: number): void;
  getMusicVolume(): number;
  getMusicChannel(): { ctx: AudioContext; gain: GainNode } | null;
  setPack(pack: SoundPack): void;
  play(effect: SoundEffect, options?: { xNorm?: number; nowMs?: number; dir?: Direction }): void;
}

interface ToneSpec {
  freqStart: number;
  freqEnd?: number | undefined;
  type: OscillatorType;
  durationSec: number;
  delaySec?: number;
  attackSec?: number;
  volume?: number;
  octaveUp?: boolean;
  noisePop?: boolean;
  lowPassHz?: number;
  q?: number;
  priority?: boolean;
}

interface FoleyBurstSpec {
  durationSec: number;
  centerHz: number;
  gainPeak: number;
  delaySec?: number;
  filterType?: BiquadFilterType;
  q?: number;
  spiky?: boolean;
  thumpHz?: number;
}

export function createAudioSynth(
  initialMuted = false,
  contextFactory?: () => AudioContext | null,
  initialVolume = DEFAULT_VOLUME,
): AudioSynth {
  let ctx: AudioContext | null = null;
  let bus: AudioNode | null = null;
  let master: GainNode | null = null;
  let sfxGain: GainNode | null = null;
  let musicGain: GainNode | null = null;
  let muted = initialMuted;
  let masterVolume = Math.max(0, Math.min(100, initialVolume));
  let sfxEnabled = true;
  let sfxVolume = 80;
  let musicEnabled = true;
  let musicVolume = 65;
  let pack: SoundPack = 'cristal';
  let activeVoices = 0;
  let ladderIdx = -1;
  let lastEatMs = -Infinity;
  let lastTurnMs = -Infinity;
  let lastTurnDir: Direction | undefined;
  let lastClickMs = -Infinity;
  let eatVariant = 0;
  let tongueVariant = 0;
  let dizzyVariant = 0;

  function effectiveMasterGain(): number {
    return muted ? 0 : (masterVolume / 100) * 0.56;
  }

  function effectiveSfxGain(): number {
    return sfxEnabled ? sfxVolume / 100 : 0;
  }

  function effectiveMusicGain(): number {
    return musicEnabled ? (musicVolume / 100) * 0.34 : 0;
  }

  function smoothParam(param: AudioParam | undefined, target: number): void {
    if (!param || !ctx) {
      return;
    }
    if (typeof param.setTargetAtTime === 'function') {
      param.setTargetAtTime(target, ctx.currentTime, 0.018);
    } else if (typeof param.setValueAtTime === 'function') {
      param.setValueAtTime(target, ctx.currentTime);
    } else {
      param.value = target;
    }
  }

  function makeWarmDriveCurve(): Float32Array<ArrayBuffer> {
    const samples = 128;
    const curve = new Float32Array(new ArrayBuffer(samples * 4));
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = Math.tanh(x * 1.45);
    }
    return curve;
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
      master.gain.value = effectiveMasterGain();
      master.connect(ctx.destination);

      sfxGain = ctx.createGain();
      sfxGain.gain.value = effectiveSfxGain();
      sfxGain.connect(master);

      musicGain = ctx.createGain();
      musicGain.gain.value = effectiveMusicGain();
      musicGain.connect(master);

      let postBus: AudioNode = sfxGain;
      if (typeof ctx.createWaveShaper === 'function') {
        try {
          const shaper = ctx.createWaveShaper();
          shaper.curve = makeWarmDriveCurve();
          shaper.connect(sfxGain);
          postBus = shaper;
        } catch {
          postBus = sfxGain;
        }
      }

      // AUD-01: SFX bus -> DynamicsCompressor (-16 dB, ratio 3.5) -> warm saturation -> sfxGain -> master
      if (typeof ctx.createDynamicsCompressor === 'function') {
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.ratio.value = 3.5;
        comp.connect(postBus);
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
            reverbGain.gain.value = 0.14;
            comp.connect(convolver);
            convolver.connect(reverbGain);
            reverbGain.connect(sfxGain);
          } catch {
            // Optional reverb send
          }
        }
      } else {
        bus = postBus;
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
    const attackSec = Math.max(0.002, Math.min(spec.durationSec * 0.45, spec.attackSec ?? 0.004));
    const pitchJitter = 1 + (Math.random() * 0.05 - 0.025);
    const gainJitter = 1 + (Math.random() * 0.16 - 0.08);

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
    gain.gain.linearRampToValueAtTime(peak, now + attackSec);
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
      if (spec.q !== undefined && filter.Q?.setValueAtTime) {
        filter.Q.setValueAtTime(spec.q, now);
      }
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
      scheduleFoley(audioCtx, dest, panValue, {
        durationSec: 0.025,
        centerHz: 1900,
        gainPeak: 0.16,
      });
    }
  }

  function scheduleFoley(
    audioCtx: AudioContext,
    dest: AudioNode,
    panValue: number,
    spec: FoleyBurstSpec,
  ): void {
    if (
      typeof audioCtx.createBuffer !== 'function' ||
      typeof audioCtx.createBufferSource !== 'function'
    ) {
      return;
    }
    try {
      const sr = audioCtx.sampleRate;
      const len = Math.max(1, Math.floor(sr * spec.durationSec));
      const buf = audioCtx.createBuffer(1, len, sr);
      const ch = buf.getChannelData(0);

      // Deterministic pseudo-crackles + optional thump give crisp crispiness vs flat static hiss
      let phase = 0;
      for (let i = 0; i < len; i++) {
        const progress = i / len;
        const env = Math.pow(1 - progress, 1.35);
        let sample = (Math.random() * 2 - 1) * env;
        if (spec.spiky) {
          // Sparse high-crest fracture spikes simulate crisp biting / crumbling cells
          const gate = Math.random() > 0.72 ? 1.45 : 0.22;
          sample *= gate;
        }
        if (spec.thumpHz) {
          const pitch = spec.thumpHz * (1 - 0.55 * progress);
          phase += (Math.PI * 2 * pitch) / sr;
          sample += Math.sin(phase) * 0.55 * (1 - progress);
        }
        ch[i] = Math.max(-1, Math.min(1, sample));
      }

      const now = audioCtx.currentTime + (spec.delaySec ?? 0);
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      const nGain = audioCtx.createGain();
      nGain.gain.setValueAtTime(spec.gainPeak, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + spec.durationSec);

      let head: AudioNode = src;
      if (typeof audioCtx.createBiquadFilter === 'function') {
        const filter = audioCtx.createBiquadFilter();
        filter.type = spec.filterType ?? 'bandpass';
        filter.frequency.setValueAtTime(spec.centerHz, now);
        if (spec.q !== undefined && filter.Q?.setValueAtTime) {
          filter.Q.setValueAtTime(spec.q, now);
        }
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
    unlock(): AudioContext | null {
      const audioCtx = resolveContext();
      if (audioCtx && audioCtx.state === 'suspended') {
        void audioCtx.resume().catch(() => undefined);
      }
      return audioCtx;
    },

    setMuted(nextMuted: boolean): void {
      muted = nextMuted;
      smoothParam(master?.gain, effectiveMasterGain());
    },

    isMuted(): boolean {
      return muted;
    },

    setVolume(nextVolume: number): void {
      masterVolume = Math.max(0, Math.min(100, nextVolume));
      smoothParam(master?.gain, effectiveMasterGain());
    },

    getVolume(): number {
      return masterVolume;
    },

    setMasterVolume(nextVolume: number): void {
      masterVolume = Math.max(0, Math.min(100, nextVolume));
      smoothParam(master?.gain, effectiveMasterGain());
    },

    getMasterVolume(): number {
      return masterVolume;
    },

    setSfxEnabled(enabled: boolean): void {
      sfxEnabled = enabled;
      smoothParam(sfxGain?.gain, effectiveSfxGain());
    },

    isSfxEnabled(): boolean {
      return sfxEnabled;
    },

    setSfxVolume(nextVolume: number): void {
      sfxVolume = Math.max(0, Math.min(100, nextVolume));
      smoothParam(sfxGain?.gain, effectiveSfxGain());
    },

    getSfxVolume(): number {
      return sfxVolume;
    },

    setMusicEnabled(enabled: boolean): void {
      musicEnabled = enabled;
      smoothParam(musicGain?.gain, effectiveMusicGain());
    },

    isMusicEnabled(): boolean {
      return musicEnabled;
    },

    setMusicVolume(nextVolume: number): void {
      musicVolume = Math.max(0, Math.min(100, nextVolume));
      smoothParam(musicGain?.gain, effectiveMusicGain());
    },

    getMusicVolume(): number {
      return musicVolume;
    },

    getMusicChannel(): { ctx: AudioContext; gain: GainNode } | null {
      const audioCtx = resolveContext();
      if (!audioCtx || !musicGain) {
        return null;
      }
      return { ctx: audioCtx, gain: musicGain };
    },

    setPack(nextPack: SoundPack): void {
      pack = nextPack;
    },

    play(effect: SoundEffect, options = {}): void {
      if (muted || masterVolume <= 0 || !sfxEnabled || sfxVolume <= 0) {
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
          const v = eatVariant++ % 4;
          const baseFreq = PENTATONIC_LADDER[ladderIdx]!;
          const freqScale = pack === 'suave' ? 0.8 : 1;

          // 4 rotating crispy organic crunch profiles (skin crack + jagged tooth crunch + wet chew)
          const skinHz = [3150, 3450, 2850, 3600][v]!;
          const biteHz = [1420, 1580, 1280, 1690][v]!;
          const chewHz = [2250, 2500, 1980, 2400][v]!;
          scheduleFoley(audioCtx, bus, pan, {
            durationSec: 0.026,
            centerHz: skinHz,
            gainPeak: 0.44,
            filterType: 'bandpass',
            q: 2.8,
            spiky: true,
            thumpHz: 240,
          });
          scheduleFoley(audioCtx, bus, pan, {
            durationSec: 0.056,
            centerHz: biteHz,
            gainPeak: 0.48,
            delaySec: 0.022,
            filterType: 'bandpass',
            q: 3.1,
            spiky: true,
            thumpHz: 155,
          });
          scheduleFoley(audioCtx, bus, pan, {
            durationSec: 0.044,
            centerHz: chewHz,
            gainPeak: 0.32,
            delaySec: 0.062,
            filterType: 'bandpass',
            q: 2.4,
            spiky: true,
          });

          // Expressive swallow / reward pop synced right behind the crunch
          scheduleTone(
            audioCtx,
            bus,
            {
              type: wave,
              freqStart: baseFreq * freqScale,
              freqEnd:
                pack === 'cartoon'
                  ? baseFreq * 1.56
                  : pack === 'arcade'
                    ? baseFreq * 1.32
                    : baseFreq * 1.24 * freqScale,
              durationSec: 0.145,
              delaySec: 0.045,
              attackSec: 0.003,
              volume: pack === 'arcade' ? 0.38 : 0.48,
              octaveUp: pack === 'cristal',
            },
            pan,
          );
          break;
        }
        case 'dizzyEyes': {
          // Optional subtle whimsical cartoon dizzy stereo swirl
          const v = dizzyVariant++ % 2;
          const notes =
            v === 0
              ? [987.77, 1318.51, 1046.5, 1396.91, 987.77, 880.0]
              : [1046.5, 1396.91, 1174.66, 1567.98, 1046.5, 987.77];
          const pans = [-0.28, 0.28, -0.24, 0.24, -0.14, 0];
          notes.forEach((freq, idx) => {
            scheduleTone(
              audioCtx,
              bus!,
              {
                type: idx % 2 === 0 ? 'sine' : 'triangle',
                freqStart: freq,
                freqEnd: freq * (idx % 2 === 0 ? 1.04 : 0.96),
                durationSec: idx === notes.length - 1 ? 0.22 : 0.088,
                delaySec: idx * 0.068,
                attackSec: 0.006,
                volume: 0.23,
                lowPassHz: 2200,
                priority: true,
              },
              pans[idx] ?? pan,
            );
          });
          break;
        }
        case 'tongue': {
          // Crisp snake double air-snap ("tk-tss") with alternating sibilance
          const v = tongueVariant++ % 2;
          scheduleFoley(audioCtx, bus, pan, {
            durationSec: 0.022,
            centerHz: v === 0 ? 4800 : 5400,
            gainPeak: 0.16,
            filterType: 'highpass',
            q: 3.8,
            spiky: true,
          });
          scheduleFoley(audioCtx, bus, pan, {
            durationSec: 0.024,
            centerHz: v === 0 ? 6100 : 5700,
            gainPeak: 0.13,
            delaySec: 0.044,
            filterType: 'highpass',
            q: 4.2,
            spiky: true,
          });
          scheduleTone(
            audioCtx,
            bus,
            {
              type: 'triangle',
              freqStart: v === 0 ? 1280 : 1420,
              freqEnd: v === 0 ? 2350 : 2620,
              durationSec: 0.026,
              delaySec: 0.012,
              attackSec: 0.002,
              volume: 0.09,
            },
            pan,
          );
          break;
        }
        case 'wallHit':
          // Soft cartoon-style hollow bonk + cushioned wall thump
          ladderIdx = -1;
          scheduleFoley(audioCtx, bus, pan, {
            durationSec: 0.072,
            centerHz: 520,
            gainPeak: 0.24,
            filterType: 'lowpass',
            spiky: true,
            thumpHz: 112,
          });
          scheduleTone(
            audioCtx,
            bus,
            {
              type: pack === 'arcade' ? 'triangle' : 'sine',
              freqStart: 245,
              freqEnd: 68,
              durationSec: 0.16,
              attackSec: 0.003,
              volume: 0.56,
              lowPassHz: 720,
              priority: true,
            },
            pan,
          );
          scheduleTone(
            audioCtx,
            bus,
            {
              type: 'triangle',
              freqStart: 360,
              freqEnd: 135,
              durationSec: 0.16,
              delaySec: 0.028,
              attackSec: 0.004,
              volume: 0.34,
              lowPassHz: 960,
              q: 1.6,
              priority: true,
            },
            pan,
          );
          break;
        case 'selfHit':
          // Soft cartoon rubbery boing-bonk on body bump
          ladderIdx = -1;
          scheduleFoley(audioCtx, bus, pan, {
            durationSec: 0.048,
            centerHz: 1240,
            gainPeak: 0.22,
            filterType: 'bandpass',
            q: 2.4,
            spiky: true,
            thumpHz: 175,
          });
          scheduleTone(
            audioCtx,
            bus,
            {
              type: 'triangle',
              freqStart: 270,
              freqEnd: 480,
              durationSec: 0.075,
              attackSec: 0.003,
              volume: 0.44,
              lowPassHz: 1400,
              priority: true,
            },
            pan,
          );
          scheduleTone(
            audioCtx,
            bus,
            {
              type: pack === 'arcade' ? 'triangle' : wave,
              freqStart: 460,
              freqEnd: 125,
              durationSec: 0.2,
              delaySec: 0.06,
              attackSec: 0.003,
              volume: 0.38,
              lowPassHz: 1050,
              priority: true,
            },
            pan,
          );
          break;
        case 'turn': {
          // Subtle soft movement glide with directional contour & rapid-repeat protection
          const dir = options.dir;
          if (dir !== undefined && nowMs - lastTurnMs < 24 && lastTurnDir === dir) {
            break;
          }
          lastTurnMs = nowMs;
          lastTurnDir = dir;
          const dirSpec: Record<
            Direction,
            { f0: number; f1: number; nHz: number; panBias: number }
          > = {
            up: { f0: 360, f1: 520, nHz: 2400, panBias: 0 },
            down: { f0: 350, f1: 215, nHz: 1200, panBias: 0 },
            left: { f0: 310, f1: 370, nHz: 1700, panBias: -0.24 },
            right: { f0: 420, f1: 510, nHz: 2100, panBias: 0.24 },
          };
          const spec = dir ? dirSpec[dir] : { f0: 390, f1: 470, nHz: 1850, panBias: 0 };
          const turnPan = Math.max(-0.4, Math.min(0.4, pan + spec.panBias));
          scheduleFoley(audioCtx, bus, turnPan, {
            durationSec: 0.024,
            centerHz: spec.nHz,
            gainPeak: 0.095,
            filterType: 'bandpass',
            q: 2.0,
          });
          scheduleTone(
            audioCtx,
            bus,
            {
              type: pack === 'arcade' ? 'square' : 'triangle',
              freqStart: spec.f0,
              freqEnd: spec.f1,
              durationSec: 0.048,
              attackSec: 0.004,
              volume: pack === 'arcade' ? 0.12 : 0.19,
              lowPassHz: 1700,
              q: 1.2,
            },
            turnPan,
          );
          break;
        }
        case 'portal':
          scheduleTone(
            audioCtx,
            bus,
            { type: 'sine', freqStart: 320, freqEnd: 1240, durationSec: 0.14, volume: 0.44 },
            pan,
          );
          scheduleTone(
            audioCtx,
            bus,
            {
              type: 'triangle',
              freqStart: 1080,
              freqEnd: 440,
              durationSec: 0.15,
              delaySec: 0.06,
              volume: 0.36,
            },
            pan,
          );
          break;
        case 'poison':
          // Bubbly toxic bloop-wobble
          scheduleFoley(audioCtx, bus, pan, {
            durationSec: 0.07,
            centerHz: 850,
            gainPeak: 0.24,
            filterType: 'bandpass',
            q: 4.5,
          });
          scheduleTone(
            audioCtx,
            bus,
            {
              type: 'sawtooth',
              freqStart: 360,
              freqEnd: 170,
              durationSec: 0.12,
              attackSec: 0.003,
              volume: 0.35,
              lowPassHz: 900,
            },
            pan,
          );
          scheduleTone(
            audioCtx,
            bus,
            {
              type: 'sine',
              freqStart: 220,
              freqEnd: 130,
              durationSec: 0.14,
              delaySec: 0.08,
              volume: 0.38,
            },
            pan,
          );
          break;
        case 'swap':
          // Two-head directional zip-flip (Dos Bocas)
          scheduleTone(
            audioCtx,
            bus,
            { type: wave, freqStart: 440, freqEnd: 880, durationSec: 0.07, volume: 0.36 },
            -0.25,
          );
          scheduleTone(
            audioCtx,
            bus,
            {
              type: wave,
              freqStart: 880,
              freqEnd: 523.25,
              durationSec: 0.08,
              delaySec: 0.055,
              volume: 0.36,
            },
            0.25,
          );
          break;
        case 'key':
          // Metallic crystalline brass key jingle
          [1174.66, 1567.98, 2093.0].forEach((freq, idx) => {
            scheduleTone(
              audioCtx,
              bus!,
              {
                type: 'triangle',
                freqStart: freq,
                durationSec: 0.08,
                delaySec: idx * 0.036,
                attackSec: 0.002,
                volume: 0.38,
              },
              pan,
            );
          });
          break;
        case 'chest':
          // Wooden latch clack + bright treasure chest major chord
          scheduleFoley(audioCtx, bus, pan, {
            durationSec: 0.045,
            centerHz: 950,
            gainPeak: 0.28,
            thumpHz: 180,
          });
          [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
            scheduleTone(
              audioCtx,
              bus!,
              {
                type: wave,
                freqStart: freq,
                durationSec: idx === 3 ? 0.24 : 0.08,
                delaySec: idx * 0.042,
                volume: 0.45,
              },
              pan,
            );
          });
          break;
        case 'crate':
          // Woody box slide thump + target pad lock-in chime
          scheduleFoley(audioCtx, bus, pan, {
            durationSec: 0.065,
            centerHz: 620,
            gainPeak: 0.32,
            filterType: 'lowpass',
            thumpHz: 145,
          });
          scheduleTone(
            audioCtx,
            bus,
            { type: 'triangle', freqStart: 587.33, freqEnd: 880, durationSec: 0.11, volume: 0.44 },
            pan,
          );
          break;
        case 'defuse':
          // Fuse snip + safe relief bell
          scheduleFoley(audioCtx, bus, pan, {
            durationSec: 0.03,
            centerHz: 4200,
            gainPeak: 0.22,
            filterType: 'highpass',
          });
          scheduleTone(
            audioCtx,
            bus,
            { type: 'sine', freqStart: 987.77, freqEnd: 1479.98, durationSec: 0.12, volume: 0.42 },
            pan,
          );
          break;
        case 'ice':
          // Crystalline ice facet tinkle
          [1760.0, 2349.32, 2637.02].forEach((freq, idx) => {
            scheduleTone(
              audioCtx,
              bus!,
              {
                type: 'sine',
                freqStart: freq,
                durationSec: 0.09,
                delaySec: idx * 0.032,
                attackSec: 0.002,
                volume: 0.34,
              },
              pan,
            );
          });
          break;
        case 'magnet':
          scheduleTone(
            audioCtx,
            bus,
            { type: 'sine', freqStart: 220, freqEnd: 330, durationSec: 0.08, volume: 0.22 },
            pan,
          );
          break;
        case 'bonusSpawn':
          [880, 1174.66, 1567.98].forEach((freq, idx) => {
            scheduleTone(
              audioCtx,
              bus!,
              {
                type: 'sine',
                freqStart: freq,
                durationSec: 0.075,
                delaySec: idx * 0.04,
                volume: 0.3,
              },
              pan,
            );
          });
          break;
        case 'bonusExpire':
          scheduleTone(
            audioCtx,
            bus,
            { type: 'sine', freqStart: 620, freqEnd: 310, durationSec: 0.11, volume: 0.22 },
            pan,
          );
          break;
        case 'pause':
          scheduleTone(
            audioCtx,
            bus,
            { type: 'triangle', freqStart: 580, freqEnd: 360, durationSec: 0.07, volume: 0.32 },
            0,
          );
          break;
        case 'resume':
          scheduleTone(
            audioCtx,
            bus,
            { type: 'triangle', freqStart: 360, freqEnd: 640, durationSec: 0.08, volume: 0.34 },
            0,
          );
          break;
        case 'win':
          [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((freq, idx) => {
            scheduleTone(
              audioCtx,
              bus!,
              {
                type: wave,
                freqStart: freq,
                durationSec: idx === 5 ? 0.38 : 0.08,
                delaySec: idx * 0.058,
                volume: 0.56,
                priority: true,
              },
              0,
            );
          });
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
                volume: 0.44,
                octaveUp: pack === 'cristal',
              },
              pan,
            );
          });
          break;
        }
        case 'boom':
          ladderIdx = -1;
          scheduleFoley(audioCtx, bus, pan, {
            durationSec: 0.28,
            centerHz: 420,
            gainPeak: 0.48,
            filterType: 'lowpass',
            spiky: true,
            thumpHz: 95,
          });
          scheduleTone(
            audioCtx,
            bus,
            {
              type: 'sawtooth',
              freqStart: 125,
              freqEnd: 26,
              durationSec: 0.3,
              attackSec: 0.002,
              volume: 0.76,
              lowPassHz: 520,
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
                durationSec: 0.065,
                delaySec: idx * 0.045,
                volume: 0.5,
                octaveUp: pack === 'cristal',
              },
              pan,
            );
          });
          break;
        }
        case 'gameOver':
          // Dramatic descending defeat cascade
          ladderIdx = -1;
          scheduleFoley(audioCtx, bus, pan, {
            durationSec: 0.16,
            centerHz: 340,
            gainPeak: 0.18,
            filterType: 'lowpass',
            thumpHz: 85,
          });
          scheduleTone(
            audioCtx,
            bus,
            {
              type: 'triangle',
              freqStart: 220,
              freqEnd: 55,
              durationSec: 0.52,
              attackSec: 0.004,
              volume: 0.66,
              priority: true,
            },
            pan,
          );
          scheduleTone(
            audioCtx,
            bus,
            {
              type: pack === 'suave' ? 'triangle' : 'sawtooth',
              freqStart: 440,
              freqEnd: 138.59,
              durationSec: 0.5,
              delaySec: 0.04,
              attackSec: 0.005,
              volume: 0.4,
              lowPassHz: 1120,
              q: 1.8,
              priority: true,
            },
            pan,
          );
          break;
        case 'levelUp':
          // Energetic ascending arcade level-up fanfare
          [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, idx) => {
            scheduleTone(
              audioCtx,
              bus!,
              {
                type: idx === 4 ? 'triangle' : wave,
                freqStart: freq,
                freqEnd: idx === 4 ? freq * 1.015 : undefined,
                durationSec: idx === 4 ? 0.28 : 0.072,
                delaySec: idx * 0.048,
                attackSec: 0.003,
                volume: 0.48,
                octaveUp: idx === 4,
                priority: true,
              },
              0,
            );
          });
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
                durationSec: idx === notes.length - 1 ? 0.36 : 0.072,
                delaySec: idx * 0.055,
                volume: 0.56,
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
              volume: 0.56,
              octaveUp: true,
            },
            0,
          );
          break;
        case 'click':
          if (nowMs - lastClickMs < 35) {
            break;
          }
          lastClickMs = nowMs;
          scheduleFoley(audioCtx, bus, 0, {
            durationSec: 0.012,
            centerHz: 2200,
            gainPeak: 0.085,
          });
          scheduleTone(
            audioCtx,
            bus,
            {
              type: 'triangle',
              freqStart: 740,
              freqEnd: 480,
              durationSec: 0.024,
              attackSec: 0.003,
              volume: 0.26,
              lowPassHz: 1850,
            },
            0,
          );
          break;
        case 'ready':
          scheduleTone(
            audioCtx,
            bus,
            { type: wave, freqStart: 440, durationSec: 0.06, volume: 0.42 },
            0,
          );
          scheduleTone(
            audioCtx,
            bus,
            { type: wave, freqStart: 660, durationSec: 0.085, delaySec: 0.065, volume: 0.46 },
            0,
          );
          break;
      }
    },
  };
}
