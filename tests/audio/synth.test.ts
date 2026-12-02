import { describe, expect, it, vi } from 'vitest';
import { createAudioSynth, MAX_CONCURRENT_VOICES } from '../../src/audio/synth';

function createMockAudioContext() {
  const createdOscillators: Array<{
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
  }> = [];

  const ctx = {
    currentTime: 0,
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

  it('unlocks suspended context and plays all sound effects', () => {
    const { ctx, createdOscillators, resume } = createMockAudioContext();
    const synth = createAudioSynth(false, () => ctx);

    synth.unlock();
    expect(resume).toHaveBeenCalledTimes(1);

    synth.play('eat');
    expect(createdOscillators.length).toBe(1);

    synth.setMuted(true);
    expect(synth.isMuted()).toBe(true);
    synth.play('click');
    expect(createdOscillators.length).toBe(1);

    synth.setMuted(false);
    synth.play('ready');
    expect(createdOscillators.length).toBe(3);
  });

  it('caps concurrent voices at MAX_CONCURRENT_VOICES', () => {
    const { ctx, createdOscillators } = createMockAudioContext();
    const synth = createAudioSynth(false, () => ctx);

    synth.play('newRecord'); // 5 notes requested, capped at 4 active voices
    expect(createdOscillators.length).toBe(MAX_CONCURRENT_VOICES);
  });
});
