import { describe, expect, it } from 'vitest';
import { COSMETIC_CATALOG } from '../../src/cosmetics/catalog';
import { GAME_MODES } from '../../src/game/modes';
import { renderCosmeticThumbSvg } from '../../src/ui/cosmetic-previews';
import { renderModeBadgeSvg, renderModePreviewBoardSvg } from '../../src/ui/mode-badges';

describe('UI SVG preview generators', () => {
  it('renders a unique vector badge SVG for every game mode', () => {
    expect(GAME_MODES.length).toBe(20);
    const badges = GAME_MODES.map((m) => renderModeBadgeSvg(m.id));
    for (const svg of badges) {
      expect(svg).toContain('<svg');
      expect(svg).toContain('</svg>');
    }
    expect(new Set(badges).size).toBe(GAME_MODES.length);
    expect(renderModeBadgeSvg('clasico', 44)).toContain('width="44"');
  });

  it('renders a distinct mini-board preview SVG for every game mode', () => {
    const boards = GAME_MODES.map((m) => renderModePreviewBoardSvg(m.id));
    for (const svg of boards) {
      expect(svg).toContain('<svg');
      expect(svg).toContain('mode-preview-board');
      expect(svg).toContain('</svg>');
    }
    expect(new Set(boards).size).toBe(GAME_MODES.length);
  });

  it('renders a distinct custom vector thumbnail for all 63 catalog cosmetics', () => {
    expect(COSMETIC_CATALOG.length).toBe(63);
    const thumbs = COSMETIC_CATALOG.map((item) => renderCosmeticThumbSvg(item));
    for (const svg of thumbs) {
      expect(svg).toContain('<svg');
      expect(svg).toContain('cosmetic-thumb');
      expect(svg).toContain('</svg>');
    }
    expect(new Set(thumbs).size).toBe(COSMETIC_CATALOG.length);
  });
});
