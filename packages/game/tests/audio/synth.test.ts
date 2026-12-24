import { describe, expect, it, vi } from 'vitest';
import {
  COMBO_WINDOW_MS,
  computeStereoPan,
  createAudioSynth,
  MAX_CONCURRENT_VOICES,
  nextLadderStep,
} from '../../src/audio/synth';

function createMockAudioContext() {
  const createdOscillators: Array<{
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
    onended: (() => void) | null;
  }> = [];
  const createdGains: Array<{
    gain: {
      value: number;
      setValueAtTime: ReturnType<typeof vi.fn>;
      linearRampToValueAtTime: ReturnType<typeof vi.fn>;
      exponentialRampToValueAtTime: ReturnType<typeof vi.fn>;
      setTargetAtTime: ReturnType<typeof vi.fn>;
    };
    connect: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
  }> = [];

  const ctx = {
    currentTime: 0,
    sampleRate: 44100,
    state: 'suspended' as AudioContextState,
    destination: {},
    resume: vi.fn().mockResolvedValue(undefined),
    createGain: () => {
      const g = {
        gain: {
          value: 0,
          setValueAtTime: vi.fn(),
          linearRampToValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
          setTargetAtTime: vi.fn((v: number) => {
            g.gain.value = v;
          }),
        },
        connect: vi.fn(),
        disconnect: vi.fn(),
      };
      createdGains.push(g);
      return g;
    },
    createBiquadFilter: () => ({
      type: 'lowpass',
      frequency: { setValueAtTime: vi.fn() },
      connect: vi.fn(),
    }),
    createStereoPanner: () => ({
      pan: { setValueAtTime: vi.fn() },
      connect: vi.fn(),
    }),
    createDynamicsCompressor: () => ({
      threshold: { value: 0 },
      ratio: { value: 1 },
      connect: vi.fn(),
    }),
    createOscillator: () => {
      const osc = {
        type: 'sine' as OscillatorType,
        frequency: {
          setValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
        onended: null as (() => void) | null,
      };
      createdOscillators.push(osc);
      return osc;
    },
  };

  return {
    ctx: ctx as unknown as AudioContext,
    createdOscillators,
    createdGains,
    resume: ctx.resume,
  };
}

describe('audio synth', () => {
  it('stays silent without errors when AudioContext is unavailable', () => {
    const synth = createAudioSynth(false, () => null);
    expect(() => {
      synth.unlock();
      synth.play('eat');
      synth.play('gameOver');
    }).not.toThrow();
  });

  it('unlocks suspended context, supports volume and pack switching', () => {
    const { ctx, createdOscillators, resume } = createMockAudioContext();
    const synth = createAudioSynth(false, () => ctx, 70);

    synth.unlock();
    expect(resume).toHaveBeenCalledTimes(1);
    expect(synth.getVolume()).toBe(70);

    synth.setPack('cristal');
    synth.play('eat', { xNorm: 0.8, nowMs: 1000 });
    expect(createdOscillators.length).toBe(2); // fundamental + octaveUp

    synth.setMuted(true);
    synth.play('click');
    expect(createdOscillators.length).toBe(2);

    synth.setMuted(false);
    synth.setVolume(0);
    synth.play('click');
    expect(createdOscillators.length).toBe(2);

    synth.setVolume(80);
    synth.setPack('arcade');
    synth.play('ready');
    expect(createdOscillators.length).toBe(4);
  });

  it('caps non-priority concurrent voices at MAX_CONCURRENT_VOICES (6)', () => {
    const { ctx, createdOscillators } = createMockAudioContext();
    const synth = createAudioSynth(false, () => ctx);

    synth.play('bonus'); // 4 notes × 2 (octaveUp) = 8 requested, capped at 6
    expect(createdOscillators.length).toBe(MAX_CONCURRENT_VOICES);

    // Priority gameOver still plays
    synth.play('gameOver');
    expect(createdOscillators.length).toBeGreaterThan(6);
  });

  it('synthesizes distinct tongue, wallHit, selfHit, and mode SFX with priority safety', () => {
    const { ctx, createdOscillators } = createMockAudioContext();
    const synth = createAudioSynth(false, () => ctx);

    synth.play('tongue', { xNorm: 0.3 });
    expect(createdOscillators.length).toBe(1);

    synth.play('wallHit', { xNorm: 0.9 });
    expect(createdOscillators.length).toBe(3);

    synth.play('selfHit', { xNorm: 0.5 });
    expect(createdOscillators.length).toBe(5);

    // Muted synth must suppress collision & dizzy SFX cleanly
    synth.setMuted(true);
    synth.play('wallHit', { xNorm: 0.5 });
    synth.play('dizzyEyes', { xNorm: 0.5 });
    expect(createdOscillators.length).toBe(5);
    synth.setMuted(false);

    const drainVoices = () => {
      for (const osc of createdOscillators) {
        if (osc.onended) {
          const cb = osc.onended;
          osc.onended = null;
          cb();
        }
      }
    };

    synth.play('portal');
    synth.play('boom');
    synth.play('spell');
    drainVoices();
    synth.play('dizzyEyes', { xNorm: 0.4 });
    drainVoices();
    synth.play('turn', { dir: 'up', xNorm: 0.5 });
    synth.play('turn', { dir: 'down', xNorm: 0.5 });
    synth.play('turn', { dir: 'left', xNorm: 0.2 });
    synth.play('turn', { dir: 'right', xNorm: 0.8 });
    drainVoices();
    const beforeExtras = createdOscillators.length;
    for (const fx of [
      'poison',
      'swap',
      'key',
      'chest',
      'crate',
      'defuse',
      'ice',
      'magnet',
      'bonusSpawn',
      'bonusExpire',
      'pause',
      'resume',
      'win',
      'levelUp',
    ] as const) {
      const startCount = createdOscillators.length;
      synth.play(fx, { xNorm: 0.5 });
      expect(createdOscillators.length).toBeGreaterThan(startCount);
      drainVoices();
    }
    expect(createdOscillators.length).toBeGreaterThan(beforeExtras + 20);
  });

  it('generates procedural foley AudioBuffers and filter Q when full Web Audio APIs exist', () => {
    const startMock = vi.fn();
    const qSetMock = vi.fn();
    const { ctx } = createMockAudioContext();
    const richCtx = {
      ...ctx,
      createBuffer: vi.fn((_c: number, len: number) => ({
        getChannelData: () => new Float32Array(len),
      })),
      createBufferSource: vi.fn(() => ({
        buffer: null,
        connect: vi.fn(),
        start: startMock,
      })),
      createWaveShaper: vi.fn(() => ({
        curve: null,
        connect: vi.fn(),
      })),
      createBiquadFilter: () => ({
        type: 'bandpass',
        frequency: { setValueAtTime: vi.fn() },
        Q: { setValueAtTime: qSetMock },
        connect: vi.fn(),
      }),
    } as unknown as AudioContext;

    const synth = createAudioSynth(false, () => richCtx);
    synth.play('eat', { xNorm: 0.4, nowMs: 100 });
    synth.play('eat', { xNorm: 0.6, nowMs: 300 });
    synth.play('tongue', { xNorm: 0.5 });
    synth.play('wallHit', { xNorm: 0.9 });
    synth.play('selfHit', { xNorm: 0.3 });
    expect(startMock.mock.calls.length).toBeGreaterThanOrEqual(6);
    expect(qSetMock).toHaveBeenCalled();
  });

  it('controls master, SFX, and music channels independently with zero cross-talk', () => {
    const { ctx, createdOscillators, createdGains } = createMockAudioContext();
    const synth = createAudioSynth(false, () => ctx, 80);

    const ch = synth.getMusicChannel();
    expect(ch).not.toBeNull();
    // Gain nodes: [0] = master, [1] = sfxGain, [2] = musicGain
    const masterGain = createdGains[0]!;
    const sfxGain = createdGains[1]!;
    const musicGain = createdGains[2]!;

    synth.setSfxEnabled(false);
    expect(sfxGain.gain.value).toBe(0);
    expect(musicGain.gain.value).toBeGreaterThan(0);
    synth.play('eat');
    expect(createdOscillators).toHaveLength(0);

    synth.setSfxEnabled(true);
    synth.setSfxVolume(50);
    expect(sfxGain.gain.value).toBeCloseTo(0.5);
    synth.play('levelUp');
    expect(createdOscillators.length).toBeGreaterThan(0);

    synth.setMusicEnabled(false);
    expect(musicGain.gain.value).toBe(0);
    synth.setMusicEnabled(true);
    synth.setMusicVolume(100);
    expect(musicGain.gain.value).toBeCloseTo(0.36);

    synth.setMasterVolume(25);
    expect(masterGain.gain.value).toBeCloseTo(0.25 * 0.56);
    synth.setMuted(true);
    expect(masterGain.gain.value).toBe(0);
  });

  it('clamps stereo pan to [-0.4, +0.4] and advances pentatonic ladder within 2.5s', () => {
    expect(computeStereoPan(0)).toBeCloseTo(-0.4);
    expect(computeStereoPan(0.5)).toBeCloseTo(0);
    expect(computeStereoPan(1)).toBeCloseTo(0.4);

    expect(nextLadderStep(-1, 500)).toBe(0);
    expect(nextLadderStep(0, 1000)).toBe(1);
    expect(nextLadderStep(4, 1000)).toBe(5);
    expect(nextLadderStep(5, 1000)).toBe(5);
    expect(nextLadderStep(3, COMBO_WINDOW_MS + 1)).toBe(0);
  });

  it('plays decoded studio AudioBuffer samples when fetch and decodeAudioData are supported', async () => {
    const startMock = vi.fn();
    const { ctx } = createMockAudioContext();
    const fakeBuf = { duration: 0.24 } as AudioBuffer;
    const sampleCtx = {
      ...ctx,
      decodeAudioData: vi.fn().mockResolvedValue(fakeBuf),
      createBufferSource: vi.fn(() => ({
        buffer: null,
        playbackRate: { value: 1 },
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: startMock,
        onended: null,
      })),
    } as unknown as AudioContext;

    const origFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: async () => new ArrayBuffer(16),
    } as unknown as Response);

    try {
      const synth = createAudioSynth(false, () => sampleCtx);
      synth.unlock();
      await new Promise((r) => setTimeout(r, 15));
      synth.play('eat', { xNorm: 0.6, nowMs: 500 });
      synth.play('restart', { xNorm: 0.5, nowMs: 600 });
      synth.play('click', { nowMs: 700 });
      expect(startMock.mock.calls.length).toBeGreaterThanOrEqual(3);
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});
