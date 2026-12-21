import { describe, expect, it } from 'vitest';
import {
  GAME_MODE_IDS,
  MODES_DATA,
  SITE_BUDGETS,
  SITE_CONFIG,
  validateModes,
} from '../src/index.ts';

describe('@snake-juego/shared modes schema and configuration', () => {
  it('validates all 22 modes with zero schema or budget issues', () => {
    const issues = validateModes(MODES_DATA);
    expect(issues).toEqual([]);
    expect(MODES_DATA).toHaveLength(GAME_MODE_IDS.length);
    expect(MODES_DATA).toHaveLength(22);
  });

  it('keeps every SEO title <= 60 chars and meta description <= 155 chars', () => {
    for (const mode of MODES_DATA) {
      expect(mode.seoTitle.length).toBeLessThanOrEqual(SITE_BUDGETS.metaTitleMaxChars);
      expect(mode.metaDescription.length).toBeLessThanOrEqual(SITE_BUDGETS.metaDescMaxChars);
    }
  });

  it('rejects duplicate slugs and overlong titles in validator', () => {
    const broken = MODES_DATA.map((m, idx) =>
      idx === 0
        ? {
            ...m,
            seoTitle:
              'Título excesivamente largo pensado para comprobar que el validador falla adecuadamente',
          }
        : idx === 1
          ? { ...m, slug: MODES_DATA[0]!.slug }
          : m,
    );
    const issues = validateModes(broken);
    expect(issues.some((i) => i.field === 'seoTitle')).toBe(true);
    expect(issues.some((i) => i.field === 'slug')).toBe(true);
  });

  it('exposes brand and domain from one config file', () => {
    expect(SITE_CONFIG.brandName).toBe('Jugar Snake');
    expect(SITE_CONFIG.domainDisplay).toBe('jugarsnake.com');
    expect(SITE_CONFIG.siteUrl).toBe('https://jugarsnake.com');
    expect(SITE_CONFIG.headerNav).toHaveLength(6);
  });
});
