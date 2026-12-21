/**
 * Seedable 32-bit PRNG (mulberry32) for deterministic gameplay tests and challenges.
 */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Returns an integer in [0, maxExclusive).
 */
export function nextInt(rng: () => number, maxExclusive: number): number {
  if (maxExclusive <= 0) {
    throw new RangeError('maxExclusive must be positive');
  }
  return Math.floor(rng() * maxExclusive);
}

/**
 * Generates a fresh non-zero 32-bit seed for independent normal games.
 */
export function generateRandomSeed(): number {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.getRandomValues === 'function'
  ) {
    const buf = new Uint32Array(1);
    globalThis.crypto.getRandomValues(buf);
    const val = buf[0]! >>> 0;
    return val === 0 ? 1 : val;
  }
  const fallback = ((Date.now() >>> 0) ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
  return fallback === 0 ? 1 : fallback;
}
