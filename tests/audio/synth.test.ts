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
  }> = [];

  const ctx = {
    currentTime: 0,
    sampleRate: 44100,
    state: 'suspended' as AudioContextState,
    destination: {},
    resume: vi.fn().mockResolvedValue(undefined),
    createGain: () => ({
      gain: {
        value: 0,
        setValueAtTime: vi.fn(),
        linearRampToValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
      },
      connect: vi.fn(),
      disconnect: vi.fn(),
    }),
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

  return { ctx: ctx as unknown as AudioContext, createdOscillators, resume: ctx.resume };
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
    expect(createdOscillators.length).toBe(8);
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

    synth.play('portal');
    synth.play('boom');
    synth.play('spell');
    synth.play('dizzyEyes', { xNorm: 0.4 });
    synth.play('turn', { dir: 'up', xNorm: 0.5 });
    synth.play('turn', { dir: 'down', xNorm: 0.5 });
    synth.play('turn', { dir: 'left', xNorm: 0.2 });
    synth.play('turn', { dir: 'right', xNorm: 0.8 });
    expect(createdOscillators.length).toBeGreaterThan(10);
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
});
