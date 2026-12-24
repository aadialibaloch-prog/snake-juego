import { describe, expect, it, vi } from 'vitest';
import { createFixedLoop } from '../../src/game/loop';

describe('loop', () => {
  it('accumulates fixed ticks and computes interpolation alpha', () => {
    const onTick = vi.fn();
    const onRender = vi.fn();
    let running = true;
    const loop = createFixedLoop(
      onTick,
      onRender,
      () => 100,
      () => running,
    );

    loop.onFrame(1000);
    expect(onTick).toHaveBeenCalledTimes(0);
    expect(onRender).toHaveBeenLastCalledWith(0);

    loop.onFrame(1050);
    expect(onTick).toHaveBeenCalledTimes(0);
    expect(onRender).toHaveBeenLastCalledWith(0.5);

    loop.onFrame(1250); // +200ms -> total 250ms -> 2 ticks, 50ms left -> alpha 0.5
    expect(onTick).toHaveBeenCalledTimes(2);
    expect(onRender).toHaveBeenLastCalledWith(0.5);

    running = false;
    loop.onFrame(2000);
    expect(onTick).toHaveBeenCalledTimes(2);
  });

  it('caps frame delta at 250ms to prevent catch-up bursts', () => {
    const onTick = vi.fn();
    const onRender = vi.fn();
    const loop = createFixedLoop(
      onTick,
      onRender,
      () => 100,
      () => true,
    );

    loop.onFrame(0);
    loop.onFrame(5000); // capped at 250ms -> 2 ticks
    expect(onTick).toHaveBeenCalledTimes(2);
    expect(onRender).toHaveBeenLastCalledWith(0.5);

    loop.reset();
    loop.onFrame(6000);
    expect(onTick).toHaveBeenCalledTimes(2);
  });

  it('primes accumulator so the first tick fires immediately on the next frame', () => {
    const onTick = vi.fn();
    const onRender = vi.fn();
    const loop = createFixedLoop(
      onTick,
      onRender,
      () => 140,
      () => true,
    );

    loop.prime();
    loop.onFrame(1000);
    expect(onTick).toHaveBeenCalledTimes(1);
    expect(onRender).toHaveBeenLastCalledWith(0);

    loop.onFrame(1016);
    expect(onTick).toHaveBeenCalledTimes(1);
    expect(onRender).toHaveBeenLastCalledWith(16 / 140);
  });
});
