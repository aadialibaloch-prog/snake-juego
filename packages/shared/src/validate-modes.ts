import modesJson from './modes.json' with { type: 'json' };
import { GAME_MODE_IDS, type GameModeId, type ModeSpec, validateModes } from './modes.schema.ts';

export const MODES_DATA: readonly ModeSpec[] = modesJson as unknown as readonly ModeSpec[];

const initialIssues = validateModes(MODES_DATA);
if (initialIssues.length > 0) {
  const formatted = initialIssues.map((i) => `[${i.modeId}.${i.field}] ${i.message}`).join('; ');
  throw new Error(`Invalid shared/modes.json: ${formatted}`);
}

export function getModeSpecById(id: GameModeId): ModeSpec {
  return MODES_DATA.find((m) => m.id === id) ?? MODES_DATA[0]!;
}

export function getModeSpecBySlug(slug: string): ModeSpec | undefined {
  return MODES_DATA.find((m) => m.slug === slug);
}

export function listModeSlugs(): readonly string[] {
  return MODES_DATA.map((m) => m.slug);
}

export function isValidGameModeId(id: string): id is GameModeId {
  return (GAME_MODE_IDS as readonly string[]).includes(id);
}
