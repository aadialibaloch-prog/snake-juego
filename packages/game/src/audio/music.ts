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

// "Laguna Synth" — 32 bars @ 114 BPM (exact duration: 67.368421s)
export const MUSIC_STEP_SEC = 60 / 114 / 2;
export const MUSIC_LOOP_STEPS = 256;
export const MUSIC_TRACK_DURATION_SEC = (32 * 4 * 60) / 114;
export const MUSIC_ASSET_BASE = '/audio/background-arcade';

const SCHEDULE_AHEAD_SEC = 0.16;
const SCHEDULER_INTERVAL_MS = 28;
const MP3_ENCODER_DELAY_SEC = 0.026;

// Lightweight fallback chord roots (used only when AudioContext has no decodeAudioData / offline mock)
const FALLBACK_ROOTS = [146.83, 110.0, 123.47, 98.0] as const;

function preferredAudioExts(): readonly ('ogg' | 'mp3')[] {
  if (typeof document !== 'undefined') {
    try {
      const a = document.createElement('audio');
      if (a && typeof a.canPlayType === 'function' && a.canPlayType('audio/ogg; codecs="vorbis"')) {
        return ['ogg', 'mp3'];
      }
    } catch {
      // Fallback to mp3 first
    }
  }
  return ['mp3', 'ogg'];
}

interface DecodedTrack {
  readonly buffer: AudioBuffer;
  readonly ext: 'ogg' | 'mp3';
}

export function createMusicPlayer(getChannel: () => MusicChannel | null): MusicPlayer {
  let state: MusicPlaybackState = 'stopped';
  let stepIndex = 0;
  let nextNoteTime = 0;
  let schedulerId = 0;
  let stopTimeoutId = 0;
  let fadeGain: GainNode | null = null;
  let wiredCtx: AudioContext | null = null;
  let wiredTarget: GainNode | null = null;
  let sessionToken = 0;

  // Asset-backed Web Audio gapless buffer state
  let decodedTrack: DecodedTrack | null = null;
  let loadingPromise: Promise<DecodedTrack | null> | null = null;
  let activeBufferSource: AudioBufferSourceNode | null = null;
  let trackStartedAtCtxTime = 0;
  let playbackOffsetSec = 0;
  let usingFallbackSynth = false;

  const activeFallbackSources = new Set<AudioScheduledSourceNode>();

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
      // Context changed -> invalidate cached buffer decoded for previous context
      decodedTrack = null;
      loadingPromise = null;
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

  function stopBufferSource(afterSec = 0): void {
    const src = activeBufferSource;
    if (!src) return;
    activeBufferSource = null;
    const stopAt = wiredCtx ? wiredCtx.currentTime + afterSec : 0;
    try {
      src.onended = null;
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
    }
  }

  function stopFallbackSources(afterSec = 0): void {
    const stopAt = wiredCtx ? wiredCtx.currentTime + afterSec : 0;
    for (const src of activeFallbackSources) {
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
        activeFallbackSources.delete(src);
      }
    }
  }

  function supportsBufferPlayback(ctx: AudioContext): boolean {
    return (
      typeof fetch === 'function' &&
      typeof ctx.decodeAudioData === 'function' &&
      typeof ctx.createBufferSource === 'function'
    );
  }

  async function loadTrackBuffer(ctx: AudioContext): Promise<DecodedTrack | null> {
    if (decodedTrack) return decodedTrack;
    if (loadingPromise) return loadingPromise;

    loadingPromise = (async () => {
      for (const ext of preferredAudioExts()) {
        try {
          const resp = await fetch(`${MUSIC_ASSET_BASE}.${ext}`);
          if (!resp.ok) continue;
          const arrayBuf = await resp.arrayBuffer();
          const audioBuf = await ctx.decodeAudioData(arrayBuf.slice(0));
          decodedTrack = { buffer: audioBuf, ext };
          return decodedTrack;
        } catch {
          // Try next codec format
        }
      }
      loadingPromise = null;
      return null;
    })();

    return loadingPromise;
  }

  function startBufferNode(
    ctx: AudioContext,
    dest: GainNode,
    track: DecodedTrack,
    fadeSec: number,
  ): void {
    stopBufferSource(0);
    const src = ctx.createBufferSource();
    src.buffer = track.buffer;
    src.loop = true;

    const loopStart = track.ext === 'mp3' ? MP3_ENCODER_DELAY_SEC : 0;
    const maxEnd = track.buffer.duration;
    const loopEnd =
      track.ext === 'mp3' ? Math.min(maxEnd - 0.01, loopStart + MUSIC_TRACK_DURATION_SEC) : maxEnd;
    src.loopStart = loopStart;
    src.loopEnd = Math.max(loopStart + 1, loopEnd);

    const span = src.loopEnd - src.loopStart;
    const clampedOffset = loopStart + ((((playbackOffsetSec - loopStart) % span) + span) % span);
    src.connect(dest);
    src.start(0, clampedOffset);

    activeBufferSource = src;
    trackStartedAtCtxTime = ctx.currentTime - (clampedOffset - loopStart);
    usingFallbackSynth = false;
    rampFade(ctx, dest, 1, fadeSec);
  }

  // Fallback Web Audio step synthesizer (for mock unit tests or offline decode failure)
  function scheduleFallbackStep(
    step: number,
    time: number,
    ctx: AudioContext,
    dest: GainNode,
  ): void {
    const bar = Math.floor(step / 8);
    const inBar = step % 8;
    const root = FALLBACK_ROOTS[bar % FALLBACK_ROOTS.length]!;
    if (inBar === 0 || inBar === 4) {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(root, time);
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(0.2, time + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 0.22);
      osc.connect(env);
      env.connect(dest);
      activeFallbackSources.add(osc);
      osc.onended = () => {
        activeFallbackSources.delete(osc);
        osc.disconnect();
        env.disconnect();
      };
      osc.start(time);
      osc.stop(time + 0.24);
    }
  }

  function pumpFallback(): void {
    if (state !== 'playing' || !wiredCtx || !fadeGain || !usingFallbackSynth) {
      return;
    }
    const horizon = wiredCtx.currentTime + SCHEDULE_AHEAD_SEC;
    if (nextNoteTime < wiredCtx.currentTime - 0.1) {
      nextNoteTime = wiredCtx.currentTime + 0.02;
    }
    while (nextNoteTime < horizon) {
      scheduleFallbackStep(stepIndex, nextNoteTime, wiredCtx, fadeGain);
      stepIndex = (stepIndex + 1) % MUSIC_LOOP_STEPS;
      nextNoteTime += MUSIC_STEP_SEC;
    }
  }

  function beginFallbackLoop(ctx: AudioContext, dest: GainNode, fadeSec: number): void {
    usingFallbackSynth = true;
    nextNoteTime = ctx.currentTime + 0.03;
    rampFade(ctx, dest, 1, fadeSec);
    pumpFallback();
    schedulerId = window.setInterval(pumpFallback, SCHEDULER_INTERVAL_MS);
  }

  function beginPlayback(fadeSec: number, resetPos: boolean): void {
    const channel = getChannel();
    if (!channel) {
      return;
    }
    clearTimers();
    const token = ++sessionToken;
    const gainNode = ensureFadeGain(channel);

    if (resetPos) {
      stepIndex = 0;
      playbackOffsetSec = 0;
    }
    state = 'playing';

    if (supportsBufferPlayback(channel.ctx)) {
      if (decodedTrack) {
        startBufferNode(channel.ctx, gainNode, decodedTrack, fadeSec);
      } else {
        void loadTrackBuffer(channel.ctx).then((track) => {
          if (token !== sessionToken || state !== 'playing' || !wiredCtx || !fadeGain) {
            return;
          }
          if (track) {
            startBufferNode(wiredCtx, fadeGain, track, fadeSec);
          } else {
            beginFallbackLoop(wiredCtx, fadeGain, fadeSec);
          }
        });
      }
      return;
    }

    beginFallbackLoop(channel.ctx, gainNode, fadeSec);
  }

  function captureOffset(): void {
    if (!wiredCtx || !decodedTrack || !activeBufferSource) return;
    const loopStart = decodedTrack.ext === 'mp3' ? MP3_ENCODER_DELAY_SEC : 0;
    const loopEnd =
      decodedTrack.ext === 'mp3'
        ? Math.min(decodedTrack.buffer.duration - 0.01, loopStart + MUSIC_TRACK_DURATION_SEC)
        : decodedTrack.buffer.duration;
    const span = Math.max(1, loopEnd - loopStart);
    const elapsed = Math.max(0, wiredCtx.currentTime - trackStartedAtCtxTime);
    playbackOffsetSec = loopStart + (elapsed % span);
    stepIndex = Math.floor(((elapsed % span) / MUSIC_STEP_SEC) % MUSIC_LOOP_STEPS);
  }

  return {
    startFadeIn(fadeSec = 0.65): void {
      if (state === 'playing') {
        return;
      }
      beginPlayback(fadeSec, true);
    },

    pause(fadeSec = 0.14): void {
      if (state !== 'playing') {
        return;
      }
      captureOffset();
      sessionToken++;
      state = 'paused';
      clearTimers();
      if (wiredCtx && fadeGain) {
        rampFade(wiredCtx, fadeGain, 0.0001, fadeSec);
        stopBufferSource(fadeSec + 0.03);
        stopFallbackSources(fadeSec + 0.03);
      }
    },

    resume(fadeSec = 0.35): void {
      if (state !== 'paused') {
        return;
      }
      beginPlayback(fadeSec, false);
    },

    fadeOutAndStop(fadeSec = 0.55): void {
      if (state === 'stopped') {
        return;
      }
      sessionToken++;
      state = 'fading_out';
      clearTimers();
      if (wiredCtx && fadeGain) {
        rampFade(wiredCtx, fadeGain, 0.0001, fadeSec);
        stopBufferSource(fadeSec + 0.04);
        stopFallbackSources(fadeSec + 0.04);
      }
      stopTimeoutId = window.setTimeout(
        () => {
          state = 'stopped';
          stepIndex = 0;
          playbackOffsetSec = 0;
          stopBufferSource(0);
          stopFallbackSources(0);
        },
        Math.ceil((fadeSec + 0.06) * 1000),
      );
    },

    stopImmediate(): void {
      sessionToken++;
      clearTimers();
      state = 'stopped';
      stepIndex = 0;
      playbackOffsetSec = 0;
      if (wiredCtx && fadeGain) {
        fadeGain.gain.value = 0.0001;
      }
      stopBufferSource(0);
      stopFallbackSources(0);
    },

    getState(): MusicPlaybackState {
      return state;
    },

    getStep(): number {
      if (state === 'playing' && !usingFallbackSynth && wiredCtx && decodedTrack) {
        const elapsed = Math.max(0, wiredCtx.currentTime - trackStartedAtCtxTime);
        return Math.floor((elapsed / MUSIC_STEP_SEC) % MUSIC_LOOP_STEPS);
      }
      return stepIndex;
    },
  };
}
