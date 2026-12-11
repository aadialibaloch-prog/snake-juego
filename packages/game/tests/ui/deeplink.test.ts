import { describe, expect, it } from 'vitest';
import { GAME_MODES } from '../../src/game/modes';
import { resolveDeepLinkOptions } from '../../src/main';

describe('deep-link query resolution', () => {
  it('resolves all 22 Spanish mode slugs and engine IDs plus difficulty and autoStart', () => {
    for (const mode of GAME_MODES) {
      expect(resolveDeepLinkOptions(`?modo=${mode.slug}`)).toEqual({ initialMode: mode.id });
      expect(resolveDeepLinkOptions(`?modo=${mode.id}&jugar=1&dificultad=fast`)).toEqual({
        initialMode: mode.id,
        initialDifficulty: 'fast',
        autoStart: true,
      });
    }
    expect(resolveDeepLinkOptions('?modo=inexistente')).toEqual({});
  });
});
