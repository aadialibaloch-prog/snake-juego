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
  | 'restart'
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
export const MUSIC_MIX_CEILING = 0.36;

// D-Major pentatonic combo ladder (harmonized with "Laguna Synth" soundtrack)
const PENTATONIC_LADDER = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66] as const;
const COMBO_RATES = [1.0, 1.0595, 1.1225, 1.2599, 1.3348, 1.4983] as const;

type SfxAssetId =
  | 'game-start'
  | 'food-collect'
  | 'bonus-collect'
  | 'score-milestone'
  | 'collision-soft'
  | 'game-over'
  | 'game-restart'
  | 'high-score'
  | 'ui-click'
  | 'mode-fx';

const SFX_ASSETS: readonly SfxAssetId[] = [
  'game-start',
  'food-collect',
  'bonus-collect',
  'score-milestone',
  'collision-soft',
  'game-over',
  'game-restart',
  'high-score',
  'ui-click',
  'mode-fx',
];

interface SampleRoute {
  readonly asset: SfxAssetId;
  readonly gain: number;
  readonly rate?: number;
  readonly priority?: boolean;
}

const SAMPLE_ROUTES: Partial<Record<SoundEffect, SampleRoute>> = {
  ready: { asset: 'game-start', gain: 0.6, priority: true },
  restart: { asset: 'game-restart', gain: 0.58, priority: true },
  resume: { asset: 'game-restart', gain: 0.52, rate: 1.05 },
  eat: { asset: 'food-collect', gain: 0.62 },
  bonus: { asset: 'bonus-collect', gain: 0.64 },
  powerup: { asset: 'bonus-collect', gain: 0.58, rate: 1.06 },
  chest: { asset: 'bonus-collect', gain: 0.6, rate: 0.96 },
  milestone: { asset: 'score-milestone', gain: 0.56 },
  levelUp: { asset: 'score-milestone', gain: 0.62, rate: 1.08, priority: true },
  key: { asset: 'score-milestone', gain: 0.52, rate: 1.15 },
  defuse: { asset: 'score-milestone', gain: 0.54, rate: 0.94 },
  wallHit: { asset: 'collision-soft', gain: 0.64, priority: true },
  selfHit: { asset: 'collision-soft', gain: 0.6, rate: 0.93, priority: true },
  boom: { asset: 'collision-soft', gain: 0.64, rate: 0.78, priority: true },
  gameOver: { asset: 'game-over', gain: 0.62, priority: true },
  newRecord: { asset: 'high-score', gain: 0.66, priority: true },
  win: { asset: 'high-score', gain: 0.66, rate: 1.04, priority: true },
  click: { asset: 'ui-click', gain: 0.42 },
  pause: { asset: 'ui-click', gain: 0.36, rate: 0.84 },
  portal: { asset: 'mode-fx', gain: 0.5, rate: 1.0 },
  spell: { asset: 'mode-fx', gain: 0.5, rate: 1.12 },
  swap: { asset: 'mode-fx', gain: 0.48, rate: 0.92 },
  ice: { asset: 'mode-fx', gain: 0.46, rate: 1.22 },
  magnet: { asset: 'mode-fx', gain: 0.42, rate: 0.86 },
  bonusSpawn: { asset: 'mode-fx', gain: 0.46, rate: 1.18 },
  bonusExpire: { asset: 'mode-fx', gain: 0.34, rate: 0.72 },
  poison: { asset: 'mode-fx', gain: 0.46, rate: 0.68 },
  crate: { asset: 'ui-click', gain: 0.48, rate: 0.7 },
  dizzyEyes: { asset: 'mode-fx', gain: 0.34, rate: 0.88, priority: true },
};

function preferredAudioExts(): readonly ('ogg' | 'mp3')[] {
  if (typeof document !== 'undefined') {
    try {
      const a = document.createElement('audio');
      if (a && typeof a.canPlayType === 'function' && a.canPlayType('audio/ogg; codecs="vorbis"')) {
        return ['ogg', 'mp3'];
      }
    } catch {
      // Fallback
    }
  }
  return ['mp3', 'ogg'];
}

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
  let lastClickMs = -Infinity;
  const lastEffectMs = new Map<SoundEffect, number>();

  // Sample buffer cache (populated lazily on user interaction in real browsers)
  const sampleBuffers = new Map<SfxAssetId, AudioBuffer>();
  let preloadStarted = false;

  function effectiveMasterGain(): number {
    return muted ? 0 : (masterVolume / 100) * 0.56;
  }

  function effectiveSfxGain(): number {
    return sfxEnabled ? sfxVolume / 100 : 0;
  }

  function effectiveMusicGain(): number {
    return musicEnabled ? (musicVolume / 100) * MUSIC_MIX_CEILING : 0;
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
      curve[i] = Math.tanh(x * 1.25);
    }
    return curve;
  }

  function preloadSfxBuffers(audioCtx: AudioContext): void {
    if (
      preloadStarted ||
      typeof fetch !== 'function' ||
      typeof audioCtx.decodeAudioData !== 'function' ||
      typeof audioCtx.createBufferSource !== 'function'
    ) {
      return;
    }
    preloadStarted = true;
    const exts = preferredAudioExts();
    for (const id of SFX_ASSETS) {
      void (async () => {
        for (const ext of exts) {
          try {
            const resp = await fetch(`/audio/${id}.${ext}`);
            if (!resp.ok) continue;
            const arr = await resp.arrayBuffer();
            const decoded = await audioCtx.decodeAudioData(arr.slice(0));
            sampleBuffers.set(id, decoded);
            return;
          } catch {
            // Try fallback format
          }
        }
      })();
    }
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

      if (typeof ctx.createDynamicsCompressor === 'function') {
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.ratio.value = 3.5;
        comp.connect(postBus);
        bus = comp;
      } else {
        bus = postBus;
      }
    }
    return ctx;
  }

  function packPitchMultiplier(): number {
    if (pack === 'arcade') return 1.04;
    if (pack === 'suave') return 0.94;
    if (pack === 'cartoon') return 1.09;
    return 1.0;
  }

  function playSampleBuffer(
    audioCtx: AudioContext,
    dest: AudioNode,
    buffer: AudioBuffer,
    opts: { gain: number; rate: number; pan: number; priority?: boolean },
  ): boolean {
    if (!opts.priority && activeVoices >= MAX_CONCURRENT_VOICES) {
      return true;
    }
    try {
      const src = audioCtx.createBufferSource();
      src.buffer = buffer;
      if (src.playbackRate) {
        src.playbackRate.value = Math.max(0.5, Math.min(2.0, opts.rate));
      }

      const g = audioCtx.createGain();
      g.gain.setValueAtTime(opts.gain, audioCtx.currentTime);

      let chain: AudioNode = src;
      if (pack === 'suave' && typeof audioCtx.createBiquadFilter === 'function') {
        const lp = audioCtx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(2400, audioCtx.currentTime);
        src.connect(lp);
        chain = lp;
      }
      chain.connect(g);

      if (typeof audioCtx.createStereoPanner === 'function') {
        const panner = audioCtx.createStereoPanner();
        panner.pan.setValueAtTime(opts.pan, audioCtx.currentTime);
        g.connect(panner);
        panner.connect(dest);
      } else {
        g.connect(dest);
      }

      activeVoices++;
      src.onended = () => {
        activeVoices = Math.max(0, activeVoices - 1);
        try {
          src.disconnect();
          g.disconnect();
        } catch {
          // Safe cleanup
        }
      };
      src.start(0);
      return true;
    } catch {
      return false;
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
      let phase = 0;
      for (let i = 0; i < len; i++) {
        const p = i / len;
        let sample = (Math.random() * 2 - 1) * Math.pow(1 - p, 1.4);
        if (spec.thumpHz) {
          phase += (Math.PI * 2 * spec.thumpHz * (1 - 0.55 * p)) / sr;
          sample += Math.sin(phase) * 0.55 * (1 - p);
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
      // Optional foley
    }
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
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = spec.type;
    osc.frequency.setValueAtTime(spec.freqStart, now);
    if (spec.freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, spec.freqEnd),
        now + spec.durationSec,
      );
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(Math.min(1, spec.volume ?? 0.45), now + attackSec);
    gain.gain.exponentialRampToValueAtTime(0.001, now + spec.durationSec);

    let chain: AudioNode = osc;
    if (spec.lowPassHz !== undefined && typeof audioCtx.createBiquadFilter === 'function') {
      const filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(spec.lowPassHz, now);
      if (spec.q !== undefined && filter.Q?.setValueAtTime) {
        filter.Q.setValueAtTime(spec.q, now);
      }
      osc.connect(filter);
      chain = filter;
    }
    chain.connect(gain);

    if (typeof audioCtx.createStereoPanner === 'function') {
      const panner = audioCtx.createStereoPanner();
      panner.pan.setValueAtTime(panValue, now);
      gain.connect(panner);
      panner.connect(dest);
    } else {
      gain.connect(dest);
    }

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
          volume: (spec.volume ?? 0.45) * 0.35,
          octaveUp: false,
          noisePop: false,
        },
        panValue,
      );
    }
    if (spec.noisePop) {
      scheduleFoley(audioCtx, dest, panValue, {
        durationSec: 0.022,
        centerHz: 1900,
        gainPeak: 0.14,
        q: 2.0,
      });
    }
  }

  function playSynthFallback(
    audioCtx: AudioContext,
    dest: AudioNode,
    effect: SoundEffect,
    pan: number,
  ): void {
    const wave: OscillatorType = pack === 'arcade' ? 'triangle' : 'sine';
    switch (effect) {
      case 'eat': {
        const base = PENTATONIC_LADDER[Math.max(0, ladderIdx)]!;
        scheduleTone(
          audioCtx,
          dest,
          {
            type: wave,
            freqStart: base * 0.9,
            freqEnd: base * 1.45,
            durationSec: 0.12,
            volume: 0.44,
            octaveUp: true,
            noisePop: true,
            lowPassHz: 2600,
          },
          pan,
        );
        break;
      }
      case 'bonus':
      case 'powerup':
      case 'chest':
        [587.33, 739.99, 880.0, 1174.66].forEach((f, i) => {
          scheduleTone(
            audioCtx,
            dest,
            {
              type: wave,
              freqStart: f,
              durationSec: 0.11,
              delaySec: i * 0.045,
              volume: 0.4,
              octaveUp: true,
            },
            pan,
          );
        });
        break;
      case 'wallHit':
      case 'selfHit':
      case 'boom':
        scheduleFoley(audioCtx, dest, pan, {
          durationSec: 0.06,
          centerHz: 480,
          gainPeak: 0.16,
          filterType: 'lowpass',
          q: 1.5,
          thumpHz: 96,
        });
        scheduleTone(
          audioCtx,
          dest,
          {
            type: 'sine',
            freqStart: 185,
            freqEnd: 52,
            durationSec: 0.16,
            volume: 0.46,
            lowPassHz: 620,
            priority: true,
          },
          pan,
        );
        scheduleTone(
          audioCtx,
          dest,
          {
            type: 'triangle',
            freqStart: 295,
            freqEnd: 115,
            durationSec: 0.14,
            delaySec: 0.02,
            volume: 0.28,
            lowPassHz: 840,
            priority: true,
          },
          pan,
        );
        break;
      case 'gameOver':
        [369.99, 329.63, 293.66, 220.0].forEach((f, i) => {
          scheduleTone(
            audioCtx,
            dest,
            {
              type: 'triangle',
              freqStart: f,
              durationSec: i === 3 ? 0.34 : 0.13,
              delaySec: i * 0.095,
              volume: 0.42,
              lowPassHz: 1050,
              priority: true,
            },
            pan,
          );
        });
        break;
      case 'newRecord':
      case 'win':
      case 'levelUp':
        [587.33, 739.99, 880.0, 1174.66, 1479.98].forEach((f, i) => {
          scheduleTone(
            audioCtx,
            dest,
            {
              type: wave,
              freqStart: f,
              durationSec: i === 4 ? 0.32 : 0.08,
              delaySec: i * 0.055,
              volume: 0.46,
              octaveUp: i === 4,
              priority: true,
            },
            0,
          );
        });
        break;
      case 'ready':
      case 'restart':
      case 'resume':
      case 'milestone':
        scheduleTone(
          audioCtx,
          dest,
          { type: 'triangle', freqStart: 587.33, durationSec: 0.08, volume: 0.38 },
          0,
        );
        scheduleTone(
          audioCtx,
          dest,
          { type: 'sine', freqStart: 880.0, durationSec: 0.14, delaySec: 0.065, volume: 0.42 },
          0,
        );
        break;
      case 'click':
      case 'pause':
        scheduleTone(
          audioCtx,
          dest,
          {
            type: 'sine',
            freqStart: 680,
            freqEnd: 460,
            durationSec: 0.018,
            volume: 0.18,
            lowPassHz: 1800,
          },
          0,
        );
        break;
      case 'tongue':
        scheduleFoley(audioCtx, dest, pan, {
          durationSec: 0.02,
          centerHz: 4800,
          gainPeak: 0.12,
          filterType: 'highpass',
          q: 3.2,
        });
        scheduleFoley(audioCtx, dest, pan, {
          durationSec: 0.02,
          centerHz: 5600,
          gainPeak: 0.1,
          delaySec: 0.04,
          filterType: 'highpass',
          q: 3.5,
        });
        scheduleTone(
          audioCtx,
          dest,
          { type: 'triangle', freqStart: 1300, freqEnd: 2200, durationSec: 0.024, volume: 0.08 },
          pan,
        );
        break;
      default: {
        // Mode-specific cohesive modern synth chime (portal, spell, swap, key, crate, defuse, ice, magnet, dizzyEyes, turn, etc.)
        const fMap: Partial<Record<SoundEffect, [number, number]>> = {
          portal: [440, 880],
          spell: [587.33, 1174.66],
          swap: [659.25, 493.88],
          key: [739.99, 1174.66],
          crate: [240, 140],
          defuse: [493.88, 739.99],
          ice: [987.77, 1479.98],
          magnet: [392.0, 587.33],
          poison: [329.63, 220.0],
          bonusSpawn: [739.99, 1174.66],
          bonusExpire: [440.0, 293.66],
          dizzyEyes: [880.0, 659.25],
          turn: [440.0, 523.25],
        };
        const [f0, f1] = fMap[effect] ?? [587.33, 739.99];
        scheduleTone(
          audioCtx,
          dest,
          {
            type: 'triangle',
            freqStart: f0,
            freqEnd: f1,
            durationSec: 0.09,
            volume: 0.3,
            lowPassHz: 2000,
          },
          pan,
        );
        scheduleTone(
          audioCtx,
          dest,
          {
            type: 'sine',
            freqStart: f1,
            durationSec: 0.11,
            delaySec: 0.04,
            volume: 0.24,
            lowPassHz: 2200,
          },
          pan,
        );
        break;
      }
    }
  }

  return {
    unlock(): AudioContext | null {
      const audioCtx = resolveContext();
      if (audioCtx) {
        if (audioCtx.state === 'suspended') {
          void audioCtx.resume().catch(() => undefined);
        }
        preloadSfxBuffers(audioCtx);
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
      preloadSfxBuffers(audioCtx);

      const nowMs = options.nowMs ?? (typeof performance !== 'undefined' ? performance.now() : 0);
      if (effect === 'click') {
        if (nowMs - lastClickMs < 38) return;
        lastClickMs = nowMs;
      } else {
        const prev = lastEffectMs.get(effect) ?? -Infinity;
        if (nowMs > 0 && nowMs - prev < 22 && effect !== 'eat') return;
        lastEffectMs.set(effect, nowMs);
      }

      if (effect === 'eat') {
        ladderIdx = nextLadderStep(ladderIdx, nowMs - lastEatMs);
        lastEatMs = nowMs;
      } else if (effect === 'wallHit' || effect === 'selfHit' || effect === 'gameOver') {
        ladderIdx = -1;
      }

      const pan = computeStereoPan(options.xNorm ?? 0.5);
      const route = SAMPLE_ROUTES[effect];
      if (route) {
        const buf = sampleBuffers.get(route.asset);
        if (buf) {
          const comboRate = effect === 'eat' ? COMBO_RATES[Math.max(0, ladderIdx)]! : 1.0;
          const rate = (route.rate ?? 1.0) * comboRate * packPitchMultiplier();
          if (
            playSampleBuffer(audioCtx, bus, buf, {
              gain: route.gain,
              rate,
              pan,
              priority: Boolean(route.priority),
            })
          ) {
            return;
          }
        }
      }

      playSynthFallback(audioCtx, bus, effect, pan);
    },
  };
}
