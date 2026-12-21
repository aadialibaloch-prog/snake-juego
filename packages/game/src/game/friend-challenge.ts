import { GAME_MODES, getModeMeta } from './modes';
import {
  type Difficulty,
  type FoodCount,
  type GameModeId,
  type MapSize,
  type WallMode,
} from './types';

export const FRIEND_CHALLENGE_VERSION = 1;
const MAX_FRAGMENT_LENGTH = 256;
const STRICT_BASE36 = /^[0-9a-z]+$/i;
const STRICT_DIGIT = /^[1-9]\d*$/;

const VALID_MODES = new Set<string>(GAME_MODES.map((m) => m.id));
const VALID_DIFFICULTIES = new Set<Difficulty>(['calm', 'normal', 'fast']);
const VALID_MAP_SIZES = new Set<MapSize>(['small', 'normal', 'large']);
const VALID_FOOD_COUNTS = new Set<FoodCount>([1, 3, 5]);
const VALID_WALL_MODES = new Set<WallMode>(['walls', 'wrap']);

export interface FriendChallengePayload {
  readonly v: 1;
  readonly seed: number;
  readonly gameMode: GameModeId;
  readonly difficulty: Difficulty;
  readonly mapSize: MapSize;
  readonly foodCount: FoodCount;
  readonly mode: WallMode;
  readonly targetScore: number;
}

export function encodeFriendChallenge(payload: Omit<FriendChallengePayload, 'v'>): string {
  const cleanSeed = Math.max(1, Math.floor(Math.abs(payload.seed)) >>> 0);
  const cleanScore = Math.max(0, Math.min(9999, Math.floor(payload.targetScore)));
  const compact = [
    FRIEND_CHALLENGE_VERSION,
    cleanSeed.toString(36),
    payload.gameMode,
    payload.difficulty,
    payload.mapSize,
    payload.foodCount,
    payload.mode,
    cleanScore.toString(36),
  ].join('.');
  return encodeURIComponent(compact);
}

export function buildFriendChallengeUrl(
  baseUrl: string,
  payload: Omit<FriendChallengePayload, 'v'>,
): string {
  const cleanBase = baseUrl.split('#')[0]!.split('?')[0]!;
  return `${cleanBase}#reto=${encodeFriendChallenge(payload)}`;
}

export function decodeFriendChallenge(hashOrFragment: string): FriendChallengePayload | null {
  if (!hashOrFragment || hashOrFragment.length > MAX_FRAGMENT_LENGTH) {
    return null;
  }
  const idx = hashOrFragment.indexOf('reto=');
  const rawToken = idx >= 0 ? (hashOrFragment.slice(idx + 5).split('&')[0] ?? '') : hashOrFragment;
  if (!rawToken || rawToken.length > 180) {
    return null;
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(rawToken);
  } catch {
    return null;
  }
  const parts = decoded.split('.');
  if (parts.length !== 8) {
    return null;
  }
  const [vStr, seedStr, gameMode, difficulty, mapSize, foodStr, wallMode, scoreStr] = parts;
  if (!STRICT_DIGIT.test(vStr!) || Number(vStr) !== FRIEND_CHALLENGE_VERSION) {
    return null;
  }
  if (
    !STRICT_BASE36.test(seedStr!) ||
    !STRICT_BASE36.test(scoreStr!) ||
    !STRICT_DIGIT.test(foodStr!)
  ) {
    return null;
  }
  const seed = Number.parseInt(seedStr!, 36);
  const targetScore = Number.parseInt(scoreStr!, 36);
  const foodCount = Number(foodStr) as FoodCount;

  if (
    !Number.isInteger(seed) ||
    seed <= 0 ||
    seed > 0xffffffff ||
    !Number.isInteger(targetScore) ||
    targetScore < 0 ||
    targetScore > 9999 ||
    !VALID_MODES.has(gameMode!) ||
    !VALID_DIFFICULTIES.has(difficulty as Difficulty) ||
    !VALID_MAP_SIZES.has(mapSize as MapSize) ||
    !VALID_FOOD_COUNTS.has(foodCount) ||
    !VALID_WALL_MODES.has(wallMode as WallMode)
  ) {
    return null;
  }

  return {
    v: 1,
    seed,
    gameMode: gameMode as GameModeId,
    difficulty: difficulty as Difficulty,
    mapSize: mapSize as MapSize,
    foodCount,
    mode: wallMode as WallMode,
    targetScore,
  };
}

export function describeFriendChallenge(payload: FriendChallengePayload): string {
  const modeMeta = getModeMeta(payload.gameMode);
  const diffLabel =
    payload.difficulty === 'calm'
      ? 'Tranquilo'
      : payload.difficulty === 'fast'
        ? 'Rápido'
        : 'Normal';
  const sizeLabel =
    payload.mapSize === 'small'
      ? 'Pequeño (10×9)'
      : payload.mapSize === 'large'
        ? 'Grande (21×19)'
        : 'Normal (15×15)';
  const foodLabel = payload.foodCount === 1 ? '1 manzana' : `${payload.foodCount} manzanas`;
  const wallLabel = payload.mode === 'wrap' ? 'Sin paredes' : 'Con paredes';
  return `${modeMeta.name} · ${diffLabel} · ${sizeLabel} · ${foodLabel} · ${wallLabel} · Objetivo: ${payload.targetScore} puntos`;
}

export function buildWhatsAppShareUrl(
  challengeUrl: string,
  score: number,
  modeName: string,
): string {
  const msg = `He conseguido ${score} puntos en modo ${modeName} en Jugar Snake. ¿Puedes superar mi reto con la misma semilla? ${challengeUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
}
