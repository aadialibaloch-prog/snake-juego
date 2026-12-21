import { generateRandomSeed } from './rng';

export type GameRunKind = 'normal' | 'daily' | 'friend' | 'replay';

export interface SeedSelectionOptions {
  readonly kind: GameRunKind;
  readonly fixedSeed?: number;
  readonly madridDateKey?: string;
  readonly challengeVersion?: number;
  readonly rngSource?: () => number;
}

export function hashStringSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const out = hash >>> 0;
  return out === 0 ? 1 : out;
}

export function selectGameSeed(options: SeedSelectionOptions): number {
  if (options.kind === 'daily') {
    const dateKey = options.madridDateKey ?? '2026-01-01';
    const ver = options.challengeVersion ?? 1;
    return hashStringSeed(`jugarsnake:daily:v${ver}:${dateKey}`);
  }
  if (options.kind === 'friend' || options.kind === 'replay') {
    if (typeof options.fixedSeed === 'number' && Number.isFinite(options.fixedSeed)) {
      const normalized = Math.floor(Math.abs(options.fixedSeed)) >>> 0;
      return normalized === 0 ? 1 : normalized;
    }
    throw new Error(`Missing fixedSeed for ${options.kind} run`);
  }
  if (options.rngSource) {
    const val = Math.floor(options.rngSource() * 0xffffffff) >>> 0;
    return val === 0 ? 1 : val;
  }
  return generateRandomSeed();
}
