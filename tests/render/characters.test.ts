import { describe, expect, it } from 'vitest';
import { getAmbientCharacterSvg } from '../../src/render/characters';

describe('ambient characters', () => {
  it('returns distinct inline SVGs under 1 KB for each theme', () => {
    const pradera = getAmbientCharacterSvg('pradera');
    const noche = getAmbientCharacterSvg('noche');
    const desierto = getAmbientCharacterSvg('desierto');

    expect(pradera).toContain('<svg');
    expect(noche).toContain('<svg');
    expect(desierto).toContain('<svg');
    expect(pradera).not.toBe(noche);
    expect(noche).not.toBe(desierto);
    expect(pradera.length).toBeLessThan(1024);
    expect(noche.length).toBeLessThan(1024);
    expect(desierto.length).toBeLessThan(1024);
  });
});
