export type SoundEffect = 'eat' | 'bonus' | 'gameOver' | 'newRecord' | 'click' | 'ready';

export const MAX_CONCURRENT_VOICES = 4;

export interface AudioSynth {
  unlock(): void;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
  play(effect: SoundEffect): void;
}

interface ToneSpec {
  freqStart: number;
  freqEnd?: number;
  type: OscillatorType;
  durationSec: number;
  delaySec?: number;
  volume?: number;
  lowPassHz?: number;
}

export function createAudioSynth(
  initialMuted = false,
  contextFactory?: () => AudioContext | null,
): AudioSynth {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let muted = initialMuted;
  let activeVoices = 0;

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
      master.gain.value = muted ? 0 : 0.25;
      master.connect(ctx.destination);
    }
    return ctx;
  }

  function scheduleTone(audioCtx: AudioContext, dest: AudioNode, spec: ToneSpec): void {
    if (activeVoices >= MAX_CONCURRENT_VOICES) {
      return;
    }
    const now = audioCtx.currentTime + (spec.delaySec ?? 0);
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

    const peak = spec.volume ?? 0.6;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + spec.durationSec);

    if (spec.lowPassHz !== undefined) {
      const filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(spec.lowPassHz, now);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(dest);
    activeVoices++;
    osc.onended = () => {
      activeVoices = Math.max(0, activeVoices - 1);
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(now);
    osc.stop(now + spec.durationSec + 0.01);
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
        master.gain.setValueAtTime(muted ? 0 : 0.25, ctx.currentTime);
      }
    },

    isMuted(): boolean {
      return muted;
    },

    play(effect: SoundEffect): void {
      if (muted) {
        return;
      }
      const audioCtx = resolveContext();
      if (!audioCtx || !master) {
        return;
      }
      if (audioCtx.state === 'suspended') {
        void audioCtx.resume().catch(() => undefined);
      }

      switch (effect) {
        case 'eat':
          scheduleTone(audioCtx, master, {
            type: 'triangle',
            freqStart: 520,
            freqEnd: 780,
            durationSec: 0.08,
            volume: 0.7,
          });
          break;
        case 'bonus': {
          const notes = [1046.5, 1318.51, 1567.98, 2093.0];
          notes.forEach((freq, idx) => {
            scheduleTone(audioCtx, master!, {
              type: 'triangle',
              freqStart: freq,
              durationSec: 0.04,
              delaySec: idx * 0.04,
              volume: 0.55,
            });
          });
          break;
        }
        case 'gameOver':
          scheduleTone(audioCtx, master, {
            type: 'sawtooth',
            freqStart: 330,
            freqEnd: 110,
            durationSec: 0.45,
            volume: 0.6,
            lowPassHz: 900,
          });
          break;
        case 'newRecord': {
          const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
          notes.forEach((freq, idx) => {
            scheduleTone(audioCtx, master!, {
              type: 'triangle',
              freqStart: freq,
              durationSec: 0.06,
              delaySec: idx * 0.055,
              volume: 0.6,
            });
          });
          break;
        }
        case 'click':
          scheduleTone(audioCtx, master, {
            type: 'sine',
            freqStart: 1000,
            durationSec: 0.02,
            volume: 0.35,
          });
          break;
        case 'ready':
          scheduleTone(audioCtx, master, {
            type: 'sine',
            freqStart: 440,
            durationSec: 0.05,
            volume: 0.4,
          });
          scheduleTone(audioCtx, master, {
            type: 'sine',
            freqStart: 660,
            durationSec: 0.07,
            delaySec: 0.07,
            volume: 0.45,
          });
          break;
      }
    },
  };
}
