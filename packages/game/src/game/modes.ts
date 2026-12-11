import modesJson from '@snake-juego/shared/modes.json';
import { type GameModeId, type WallMode } from './types';
import { type ThemeId } from '../render/themes';

export interface ModeMeta {
  readonly id: GameModeId;
  readonly slug: string;
  readonly name: string;
  readonly costumeName: string;
  readonly desc: string;
  readonly badgeColor: string;
  readonly defaultEnv: ThemeId;
  readonly wallMode: WallMode;
}

export const GAME_MODES: readonly ModeMeta[] = (
  modesJson as ReadonlyArray<{
    id: GameModeId;
    slug: string;
    name: string;
    costumeName: string;
    tagline: string;
    badgeColor: string;
    defaultEnv: ThemeId;
    wallMode: WallMode;
  }>
).map((m) => ({
  id: m.id,
  slug: m.slug,
  name: m.name,
  costumeName: m.costumeName,
  desc: m.tagline,
  badgeColor: m.badgeColor,
  defaultEnv: m.defaultEnv,
  wallMode: m.wallMode,
}));

export function getModeMeta(id: GameModeId): ModeMeta {
  return GAME_MODES.find((m) => m.id === id) ?? GAME_MODES[0]!;
}
