import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMusicPlayer, MUSIC_LOOP_STEPS, MUSIC_STEP_SEC } from '../../src/audio/music';
import { resolveVolumeIcon } from '../../src/ui/icons';

function createMockMusicChannel() {
  const scheduled: Array<{ freq: number; time: number; stopAt: number }> = [];
  let nowSec = 0;

  const makeGain = () => ({
    gain: {
      value: 0,
      setValueAtTime: vi.fn((v: number) => {
        // Track instantaneous mock value cleanly
        void v;
      }),
      linearRampToValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
      cancelScheduledValues: vi.fn(),
    },
    connect: vi.fn(),
    disconnect: vi.fn(),
  });

  const ctx = {
    get currentTime() {
      return nowSec;
    },
    state: 'running' as AudioContextState,
    resume: vi.fn().mockResolvedValue(undefined),
    createGain: vi.fn(() => makeGain()),
    createBiquadFilter: vi.fn(() => ({
      type: 'lowpass',
      frequency: { setValueAtTime: vi.fn() },
      connect: vi.fn(),
    })),
    createStereoPanner: vi.fn(() => ({
      pan: { setValueAtTime: vi.fn() },
      connect: vi.fn(),
    })),
    createOscillator: vi.fn(() => {
      let lastFreq = 0;
      const osc = {
        type: 'triangle' as OscillatorType,
        frequency: {
          setValueAtTime: vi.fn((f: number) => {
            lastFreq = f;
          }),
        },
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: vi.fn((t: number) => {
          scheduled.push({ freq: lastFreq, time: t, stopAt: -1 });
        }),
        stop: vi.fn((t: number) => {
          const item = scheduled[scheduled.length - 1];
          if (item && item.stopAt === -1) {
            item.stopAt = t;
          }
        }),
        onended: null as (() => void) | null,
      };
      return osc;
    }),
  };

  const gain = makeGain();

  return {
    channel: {
      ctx: ctx as unknown as AudioContext,
      gain: gain as unknown as GainNode,
    },
    scheduled,
    advanceTime: (sec: number) => {
      nowSec += sec;
    },
  };
}

describe('background music player & volume icons', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    if (typeof globalThis.window === 'undefined') {
      vi.stubGlobal('window', {
        setInterval: globalThis.setInterval.bind(globalThis),
        clearInterval: globalThis.clearInterval.bind(globalThis),
        setTimeout: globalThis.setTimeout.bind(globalThis),
        clearTimeout: globalThis.clearTimeout.bind(globalThis),
      });
    }
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('starts stopped for autoplay safety, fades in, loops cleanly, pauses, resumes, and fades out', () => {
    const { channel, scheduled, advanceTime } = createMockMusicChannel();
    const player = createMusicPlayer(() => channel);

    expect(player.getState()).toBe('stopped');
    expect(scheduled).toHaveLength(0);

    // Start playing with fade-in
    player.startFadeIn(0.5);
    expect(player.getState()).toBe('playing');
    expect(scheduled.length).toBeGreaterThan(0);

    // Calling startFadeIn while already playing must not duplicate loops
    const countAfterStart = scheduled.length;
    player.startFadeIn(0.5);
    expect(scheduled.length).toBe(countAfterStart);

    // Advance enough ticks to wrap cleanly across all loop steps
    for (let i = 0; i < MUSIC_LOOP_STEPS; i++) {
      advanceTime(MUSIC_STEP_SEC);
      vi.advanceTimersByTime(Math.ceil(MUSIC_STEP_SEC * 1000));
    }
    expect(player.getStep()).toBeGreaterThanOrEqual(0);
    expect(player.getStep()).toBeLessThan(MUSIC_LOOP_STEPS);

    // Pause stops scheduling & preserves step position
    player.pause(0.08);
    expect(player.getState()).toBe('paused');
    const pausedStep = player.getStep();
    const pausedCount = scheduled.length;
    advanceTime(0.5);
    vi.advanceTimersByTime(500);
    expect(scheduled.length).toBe(pausedCount);

    // Resume continues smoothly from saved step
    player.resume(0.25);
    expect(player.getState()).toBe('playing');
    expect(player.getStep()).toBeGreaterThanOrEqual(pausedStep);

    // Fade-out on game over stops cleanly after fade duration
    player.fadeOutAndStop(0.5);
    expect(player.getState()).toBe('fading_out');
    vi.advanceTimersByTime(600);
    expect(player.getState()).toBe('stopped');
    expect(player.getStep()).toBe(0);

    // Immediate stop also works cleanly
    player.startFadeIn(0.4);
    expect(player.getState()).toBe('playing');
    player.stopImmediate();
    expect(player.getState()).toBe('stopped');
  });

  it('resolves dynamic volume icon levels accurately across all thresholds', () => {
    expect(resolveVolumeIcon(100, false)).toBe('sound-off');
    expect(resolveVolumeIcon(0, true)).toBe('sound-off');
    expect(resolveVolumeIcon(1, true)).toBe('sound-low');
    expect(resolveVolumeIcon(33, true)).toBe('sound-low');
    expect(resolveVolumeIcon(34, true)).toBe('sound-mid');
    expect(resolveVolumeIcon(66, true)).toBe('sound-mid');
    expect(resolveVolumeIcon(67, true)).toBe('sound-high');
    expect(resolveVolumeIcon(100, true)).toBe('sound-high');
  });

  it('decodes and seamlessly loops background-arcade audio asset when Web Audio buffer playback is available', async () => {
    vi.useRealTimers();
    const { channel } = createMockMusicChannel();
    const fakeBuf = { duration: 67.37 } as AudioBuffer;
    const sources: Array<{
      loop: boolean;
      start: ReturnType<typeof vi.fn>;
      stop: ReturnType<typeof vi.fn>;
    }> = [];
    const bufCtx = {
      ...channel.ctx,
      decodeAudioData: vi.fn().mockResolvedValue(fakeBuf),
      createBufferSource: vi.fn(() => {
        const src = {
          buffer: null,
          loop: false,
          loopStart: 0,
          loopEnd: 0,
          connect: vi.fn(),
          disconnect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
          onended: null,
        };
        sources.push(src);
        return src;
      }),
    } as unknown as AudioContext;

    const origFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: async () => new ArrayBuffer(32),
    } as unknown as Response);

    try {
      const player = createMusicPlayer(() => ({ ctx: bufCtx, gain: channel.gain }));
      player.startFadeIn(0.4);
      await new Promise((r) => setTimeout(r, 20));
      expect(sources).toHaveLength(1);
      expect(sources[0]!.loop).toBe(true);
      expect(sources[0]!.start).toHaveBeenCalledTimes(1);

      player.pause(0.1);
      expect(player.getState()).toBe('paused');
      expect(sources[0]!.stop).toHaveBeenCalledTimes(1);

      player.resume(0.2);
      expect(player.getState()).toBe('playing');
      expect(sources).toHaveLength(2);
      expect(sources[1]!.loop).toBe(true);

      player.stopImmediate();
      expect(player.getState()).toBe('stopped');
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});
