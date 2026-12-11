export type MusicPlaybackState = 'stopped' | 'playing' | 'paused' | 'fading_out';

export interface MusicChannel {
  readonly ctx: AudioContext;
  readonly gain: GainNode;
}

export interface MusicPlayer {
  startFadeIn(fadeSec?: number): void;
  pause(fadeSec?: number): void;
  resume(fadeSec?: number): void;
  fadeOutAndStop(fadeSec?: number): void;
  stopImmediate(): void;
  getState(): MusicPlaybackState;
  getStep(): number;
}

// 120 BPM => 0.25s per eighth-note step; 64 steps = 16.0s seamless loop
export const MUSIC_STEP_SEC = 0.25;
export const MUSIC_LOOP_STEPS = 64;
const SCHEDULE_AHEAD_SEC = 0.14;
const SCHEDULER_INTERVAL_MS = 28;

// Bass frequencies (Hz) indexed per 8-step bar across 8 bars (64 eighth notes)
// Progression: C -> G -> Am -> F -> C -> G -> F -> G
const BASS_ROOTS = [130.81, 98.0, 110.0, 87.31, 130.81, 98.0, 87.31, 98.0] as const;

// Warm arpeggio patterns per chord bar (8 eighth notes)
const ARP_CHORDS: readonly (readonly [number, number, number, number])[] = [
  [261.63, 329.63, 392.0, 493.88], // Cmaj7
  [196.0, 246.94, 293.66, 392.0], // G
  [220.0, 261.63, 329.63, 392.0], // Am7
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [261.63, 329.63, 392.0, 523.25], // C
  [196.0, 293.66, 392.0, 493.88], // Gadd9
  [174.61, 261.63, 329.63, 392.0], // Fmaj9
  [196.0, 246.94, 293.66, 392.0], // G (turnaround)
];

// Subtle, catchy pentatonic-pop lead (0 = rest) for 64 steps
const LEAD_PATTERN: readonly number[] = [
  // Bars 1-2: C -> G
  523.25, 0, 659.25, 0, 783.99, 659.25, 587.33, 0, 587.33, 0, 659.25, 783.99, 587.33, 0, 0, 0,
  // Bars 3-4: Am7 -> Fmaj7
  523.25, 0, 659.25, 0, 880.0, 783.99, 659.25, 587.33, 523.25, 0, 587.33, 659.25, 783.99, 0, 587.33,
  0,
  // Bars 5-6: C -> Gadd9 (lifted B-section)
  783.99, 0, 880.0, 783.99, 1046.5, 0, 783.99, 0, 783.99, 659.25, 587.33, 0, 783.99, 0, 659.25, 0,
  // Bars 7-8: Fmaj9 -> G turnaround back cleanly to C5
  659.25, 0, 783.99, 880.0, 659.25, 0, 523.25, 0, 587.33, 0, 659.25, 783.99, 587.33, 0, 493.88, 0,
];

export function createMusicPlayer(getChannel: () => MusicChannel | null): MusicPlayer {
  let state: MusicPlaybackState = 'stopped';
  let stepIndex = 0;
  let nextNoteTime = 0;
  let schedulerId = 0;
  let stopTimeoutId = 0;
  let fadeGain: GainNode | null = null;
  let wiredCtx: AudioContext | null = null;
  let wiredTarget: GainNode | null = null;
  const activeSources = new Set<AudioScheduledSourceNode>();

  function clearTimers(): void {
    if (schedulerId) {
      window.clearInterval(schedulerId);
      schedulerId = 0;
    }
    if (stopTimeoutId) {
      window.clearTimeout(stopTimeoutId);
      stopTimeoutId = 0;
    }
  }

  function ensureFadeGain(channel: MusicChannel): GainNode {
    if (!fadeGain || wiredCtx !== channel.ctx || wiredTarget !== channel.gain) {
      fadeGain = channel.ctx.createGain();
      fadeGain.gain.value = 0.0001;
      fadeGain.connect(channel.gain);
      wiredCtx = channel.ctx;
      wiredTarget = channel.gain;
    }
    return fadeGain;
  }

  function rampFade(ctx: AudioContext, gainNode: GainNode, target: number, durSec: number): void {
    const param = gainNode.gain;
    const now = ctx.currentTime;
    if (typeof param.cancelScheduledValues === 'function') {
      param.cancelScheduledValues(now);
    }
    if (typeof param.setValueAtTime === 'function') {
      param.setValueAtTime(Math.max(0.0001, param.value || 0.0001), now);
    }
    if (typeof param.linearRampToValueAtTime === 'function') {
      param.linearRampToValueAtTime(Math.max(0.0001, target), now + Math.max(0.02, durSec));
    } else {
      param.value = target;
    }
  }

  function stopScheduledSources(afterSec = 0): void {
    const stopAt = wiredCtx ? wiredCtx.currentTime + afterSec : 0;
    for (const src of activeSources) {
      try {
        src.stop(stopAt);
      } catch {
        // Already stopped
      }
      if (afterSec === 0) {
        try {
          src.disconnect();
        } catch {
          // Safe cleanup
        }
        activeSources.delete(src);
      }
    }
  }

  function scheduleVoice(
    ctx: AudioContext,
    dest: AudioNode,
    opts: {
      freq: number;
      time: number;
      dur: number;
      type: OscillatorType;
      peak: number;
      attack: number;
      filterHz: number;
      pan?: number;
    },
  ): void {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = opts.type;
    osc.frequency.setValueAtTime(opts.freq, opts.time);

    env.gain.setValueAtTime(0.0001, opts.time);
    env.gain.linearRampToValueAtTime(opts.peak, opts.time + opts.attack);
    env.gain.exponentialRampToValueAtTime(0.0001, opts.time + opts.dur);

    let chain: AudioNode = osc;
    if (typeof ctx.createBiquadFilter === 'function') {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(opts.filterHz, opts.time);
      osc.connect(filter);
      chain = filter;
    }
    chain.connect(env);

    if (opts.pan !== undefined && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(opts.pan, opts.time);
      env.connect(panner);
      panner.connect(dest);
    } else {
      env.connect(dest);
    }

    activeSources.add(osc);
    osc.onended = () => {
      activeSources.delete(osc);
      osc.disconnect();
      env.disconnect();
    };
    osc.start(opts.time);
    osc.stop(opts.time + opts.dur + 0.02);
  }

  function scheduleStep(step: number, time: number, ctx: AudioContext, dest: GainNode): void {
    const bar = Math.floor(step / 8);
    const inBar = step % 8;

    // 1. Warm bouncy octave bass on quarter & offbeat accents
    const bassFreq = BASS_ROOTS[bar]!;
    if (inBar === 0 || inBar === 3 || inBar === 4 || inBar === 6) {
      const octaveUp = inBar === 3 || inBar === 6 ? 2 : 1;
      scheduleVoice(ctx, dest, {
        freq: bassFreq * octaveUp,
        time,
        dur: 0.21,
        type: 'triangle',
        peak: 0.34,
        attack: 0.006,
        filterHz: 520,
      });
    }

    // 2. Crisp warm chiptune arpeggio pattern
    const chord = ARP_CHORDS[bar]!;
    const arpFreq = chord[(inBar % 4) as 0 | 1 | 2 | 3];
    scheduleVoice(ctx, dest, {
      freq: arpFreq,
      time,
      dur: 0.19,
      type: 'triangle',
      peak: 0.14,
      attack: 0.005,
      filterHz: 1550,
      pan: inBar % 2 === 0 ? -0.14 : 0.14,
    });

    // 3. Playful smoothed chiptune melody lead
    const leadFreq = LEAD_PATTERN[step] ?? 0;
    if (leadFreq > 0) {
      const panSweep = Math.sin(step * 0.25) * 0.16;
      scheduleVoice(ctx, dest, {
        freq: leadFreq,
        time,
        dur: 0.23,
        type: 'square',
        peak: 0.1,
        attack: 0.01,
        filterHz: 1380,
        pan: panSweep,
      });
    }
  }

  function pump(): void {
    if (state !== 'playing' || !wiredCtx || !fadeGain) {
      return;
    }
    const horizon = wiredCtx.currentTime + SCHEDULE_AHEAD_SEC;
    if (nextNoteTime < wiredCtx.currentTime - 0.1) {
      nextNoteTime = wiredCtx.currentTime + 0.02;
    }
    while (nextNoteTime < horizon) {
      scheduleStep(stepIndex, nextNoteTime, wiredCtx, fadeGain);
      stepIndex = (stepIndex + 1) % MUSIC_LOOP_STEPS;
      nextNoteTime += MUSIC_STEP_SEC;
    }
  }

  function beginLoop(fadeSec: number, resetBar: boolean): void {
    const channel = getChannel();
    if (!channel) {
      return;
    }
    clearTimers();
    stopScheduledSources(0);
    if (resetBar) {
      stepIndex = 0;
    }
    if (channel.ctx.state === 'suspended') {
      void channel.ctx.resume().catch(() => undefined);
    }
    const fg = ensureFadeGain(channel);
    state = 'playing';
    nextNoteTime = channel.ctx.currentTime + 0.03;
    rampFade(channel.ctx, fg, 1.0, fadeSec);
    pump();
    schedulerId = window.setInterval(pump, SCHEDULER_INTERVAL_MS);
  }

  return {
    startFadeIn(fadeSec = 0.55): void {
      if (state === 'playing') {
        return;
      }
      beginLoop(fadeSec, true);
    },

    pause(fadeSec = 0.08): void {
      if (state !== 'playing') {
        return;
      }
      clearTimers();
      state = 'paused';
      if (wiredCtx && fadeGain) {
        rampFade(wiredCtx, fadeGain, 0.0001, fadeSec);
        stopScheduledSources(fadeSec + 0.02);
      }
    },

    resume(fadeSec = 0.25): void {
      if (state === 'playing') {
        return;
      }
      beginLoop(fadeSec, state === 'stopped' || state === 'fading_out');
    },

    fadeOutAndStop(fadeSec = 0.65): void {
      if (state === 'stopped' || state === 'fading_out') {
        return;
      }
      if (schedulerId) {
        window.clearInterval(schedulerId);
        schedulerId = 0;
      }
      state = 'fading_out';
      if (wiredCtx && fadeGain) {
        rampFade(wiredCtx, fadeGain, 0.0001, fadeSec);
      }
      if (stopTimeoutId) {
        window.clearTimeout(stopTimeoutId);
      }
      stopTimeoutId = window.setTimeout(
        () => {
          stopTimeoutId = 0;
          if (state === 'fading_out') {
            stopScheduledSources(0);
            stepIndex = 0;
            state = 'stopped';
          }
        },
        Math.round(fadeSec * 1000) + 40,
      );
    },

    stopImmediate(): void {
      clearTimers();
      if (wiredCtx && fadeGain) {
        rampFade(wiredCtx, fadeGain, 0.0001, 0.02);
      }
      stopScheduledSources(0);
      stepIndex = 0;
      state = 'stopped';
    },

    getState(): MusicPlaybackState {
      return state;
    },

    getStep(): number {
      return stepIndex;
    },
  };
}
