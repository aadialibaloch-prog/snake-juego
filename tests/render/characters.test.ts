import { describe, expect, it } from 'vitest';
import { getAmbientCharacterSvg } from '../../src/render/characters';
import { getChispaGameLogoSvg } from '../../src/render/logo';

describe('ambient characters', () => {
  it('returns distinct inline SVGs under 1 KB for each theme', () => {
    const laguna = getAmbientCharacterSvg('laguna');
    const pradera = getAmbientCharacterSvg('pradera');
    const noche = getAmbientCharacterSvg('noche');
    const desierto = getAmbientCharacterSvg('desierto');

    expect(laguna).toContain('<svg');
    expect(pradera).toContain('<svg');
    expect(noche).toContain('<svg');
    expect(desierto).toContain('<svg');
    expect(laguna).not.toBe(pradera);
    expect(pradera).not.toBe(noche);
    expect(noche).not.toBe(desierto);
    expect(laguna.length).toBeLessThan(1024);
    expect(pradera.length).toBeLessThan(1024);
    expect(noche.length).toBeLessThan(1024);
    expect(desierto.length).toBeLessThan(1024);
  });

  it('renders the Chispa game logo SVG with emblem and wordmark', () => {
    const logo = getChispaGameLogoSvg();
    expect(logo).toContain('<svg');
    expect(logo).toContain('game-logo-lockup');
    expect(logo).toContain('Snake');
    expect(logo).toContain('Juego');
    expect(logo).toContain('#7B5CFF');
  });
});
