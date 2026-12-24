export type CosmeticCategory =
  | 'color'
  | 'pattern'
  | 'head'
  | 'accessory'
  | 'eyes'
  | 'fruit'
  | 'bonusFruit'
  | 'environment'
  | 'effect'
  | 'sound';

export type UnlockRule =
  | { readonly type: 'free' }
  | { readonly type: 'level'; readonly level: number }
  | { readonly type: 'streak'; readonly days: number }
  | { readonly type: 'score'; readonly points: number };

export interface CosmeticItem {
  readonly id: string;
  readonly category: CosmeticCategory;
  readonly name: string;
  readonly unlock: UnlockRule;
  readonly swatch?: string;
}

export interface SelectedCosmetics {
  color: string;
  pattern: string;
  head: string;
  accessory: string;
  eyes: string;
  fruit: string;
  bonusFruit: string;
  environment: string;
  effect: string;
  sound: string;
}

export const DEFAULT_COSMETICS: SelectedCosmetics = {
  color: 'violeta',
  pattern: 'liso',
  head: 'redonda',
  accessory: 'ninguno',
  eyes: 'redondos',
  fruit: 'manzana',
  bonusFruit: 'estrella',
  environment: 'laguna',
  effect: 'chispas',
  sound: 'cristal',
};

export const COSMETIC_CATALOG: readonly CosmeticItem[] = [
  // Colores (12)
  {
    id: 'violeta',
    category: 'color',
    name: 'Violeta',
    unlock: { type: 'free' },
    swatch: '#7B5CFF',
  },
  { id: 'coral', category: 'color', name: 'Coral', unlock: { type: 'free' }, swatch: '#FF6B57' },
  {
    id: 'turquesa',
    category: 'color',
    name: 'Turquesa',
    unlock: { type: 'free' },
    swatch: '#17967F',
  },
  { id: 'lima', category: 'color', name: 'Lima', unlock: { type: 'free' }, swatch: '#84CC16' },
  {
    id: 'dorada',
    category: 'color',
    name: 'Dorada',
    unlock: { type: 'level', level: 2 },
    swatch: '#FFC93C',
  },
  {
    id: 'rosa',
    category: 'color',
    name: 'Rosa chicle',
    unlock: { type: 'level', level: 6 },
    swatch: '#F472B6',
  },
  {
    id: 'azul',
    category: 'color',
    name: 'Azul eléctrico',
    unlock: { type: 'level', level: 11 },
    swatch: '#2563EB',
  },
  {
    id: 'mandarina',
    category: 'color',
    name: 'Mandarina',
    unlock: { type: 'level', level: 22 },
    swatch: '#F97316',
  },
  {
    id: 'noche',
    category: 'color',
    name: 'Noche',
    unlock: { type: 'level', level: 35 },
    swatch: '#312E81',
  },
  {
    id: 'hielo',
    category: 'color',
    name: 'Hielo',
    unlock: { type: 'level', level: 36 },
    swatch: '#38BDF8',
  },
  {
    id: 'arcoiris',
    category: 'color',
    name: 'Arcoíris',
    unlock: { type: 'streak', days: 7 },
    swatch: '#EC4899',
  },
  {
    id: 'neon',
    category: 'color',
    name: 'Neón',
    unlock: { type: 'streak', days: 30 },
    swatch: '#22D3EE',
  },

  // Patrones (6)
  { id: 'liso', category: 'pattern', name: 'Liso', unlock: { type: 'free' } },
  { id: 'rayas', category: 'pattern', name: 'Rayas', unlock: { type: 'free' } },
  { id: 'lunares', category: 'pattern', name: 'Lunares', unlock: { type: 'level', level: 3 } },
  { id: 'escamas', category: 'pattern', name: 'Escamas', unlock: { type: 'level', level: 12 } },
  { id: 'degradado', category: 'pattern', name: 'Degradado', unlock: { type: 'level', level: 21 } },
  { id: 'camuflaje', category: 'pattern', name: 'Camuflaje', unlock: { type: 'level', level: 29 } },

  // Cabezas (6)
  { id: 'redonda', category: 'head', name: 'Redonda', unlock: { type: 'free' } },
  { id: 'gatito', category: 'head', name: 'Gatito', unlock: { type: 'free' } },
  { id: 'conejo', category: 'head', name: 'Conejo', unlock: { type: 'level', level: 7 } },
  { id: 'rana', category: 'head', name: 'Rana', unlock: { type: 'level', level: 18 } },
  { id: 'dragon', category: 'head', name: 'Dragón', unlock: { type: 'level', level: 27 } },
  { id: 'alien', category: 'head', name: 'Alien', unlock: { type: 'level', level: 34 } },

  // Accesorios (6)
  { id: 'ninguno', category: 'accessory', name: 'Ninguno', unlock: { type: 'free' } },
  { id: 'gafas', category: 'accessory', name: 'Gafas de sol', unlock: { type: 'free' } },
  {
    id: 'gorro',
    category: 'accessory',
    name: 'Gorro de fiesta',
    unlock: { type: 'level', level: 4 },
  },
  { id: 'corona', category: 'accessory', name: 'Corona', unlock: { type: 'level', level: 13 } },
  { id: 'lazo', category: 'accessory', name: 'Lazo', unlock: { type: 'level', level: 23 } },
  { id: 'bigote', category: 'accessory', name: 'Bigote', unlock: { type: 'level', level: 30 } },

  // Ojos (6)
  { id: 'redondos', category: 'eyes', name: 'Redondos', unlock: { type: 'free' } },
  { id: 'grandes', category: 'eyes', name: 'Grandes', unlock: { type: 'free' } },
  { id: 'carinosos', category: 'eyes', name: 'Cariñosos', unlock: { type: 'free' } },
  { id: 'estrellas', category: 'eyes', name: 'Estrellas', unlock: { type: 'level', level: 9 } },
  { id: 'dormilones', category: 'eyes', name: 'Dormilones', unlock: { type: 'level', level: 17 } },
  { id: 'enfadados', category: 'eyes', name: 'Enfadados', unlock: { type: 'level', level: 33 } },

  // Frutas (8)
  { id: 'manzana', category: 'fruit', name: 'Manzana', unlock: { type: 'free' } },
  { id: 'cereza', category: 'fruit', name: 'Cereza', unlock: { type: 'free' } },
  { id: 'fresa', category: 'fruit', name: 'Fresa', unlock: { type: 'free' } },
  { id: 'sandia', category: 'fruit', name: 'Sandía', unlock: { type: 'level', level: 8 } },
  { id: 'naranja', category: 'fruit', name: 'Naranja', unlock: { type: 'level', level: 16 } },
  { id: 'uvas', category: 'fruit', name: 'Uvas', unlock: { type: 'level', level: 19 } },
  { id: 'pina', category: 'fruit', name: 'Piña', unlock: { type: 'level', level: 26 } },
  { id: 'donut', category: 'fruit', name: 'Donut', unlock: { type: 'level', level: 32 } },

  // Fruta dorada (5)
  { id: 'estrella', category: 'bonusFruit', name: 'Estrella dorada', unlock: { type: 'free' } },
  { id: 'corona', category: 'bonusFruit', name: 'Corona dorada', unlock: { type: 'free' } },
  { id: 'trofeo', category: 'bonusFruit', name: 'Trofeo dorado', unlock: { type: 'free' } },
  {
    id: 'sol',
    category: 'bonusFruit',
    name: 'Sol radiante',
    unlock: { type: 'streak', days: 3 },
  },
  {
    id: 'gema',
    category: 'bonusFruit',
    name: 'Gema solar',
    unlock: { type: 'score', points: 25 },
  },

  // Entornos (8)
  {
    id: 'laguna',
    category: 'environment',
    name: 'Laguna',
    unlock: { type: 'free' },
    swatch: '#B8ECD4',
  },
  {
    id: 'pradera',
    category: 'environment',
    name: 'Pradera',
    unlock: { type: 'free' },
    swatch: '#C4EC8C',
  },
  {
    id: 'noche',
    category: 'environment',
    name: 'Noche',
    unlock: { type: 'free' },
    swatch: '#1F2A52',
  },
  {
    id: 'desierto',
    category: 'environment',
    name: 'Desierto',
    unlock: { type: 'level', level: 5 },
    swatch: '#F3D9A4',
  },
  {
    id: 'nieve',
    category: 'environment',
    name: 'Nieve',
    unlock: { type: 'level', level: 10 },
    swatch: '#EAF6FF',
  },
  {
    id: 'playa',
    category: 'environment',
    name: 'Playa',
    unlock: { type: 'level', level: 15 },
    swatch: '#F6E2B3',
  },
  {
    id: 'otono',
    category: 'environment',
    name: 'Bosque de otoño',
    unlock: { type: 'level', level: 25 },
    swatch: '#E8B77A',
  },
  {
    id: 'volcan',
    category: 'environment',
    name: 'Volcán',
    unlock: { type: 'level', level: 31 },
    swatch: '#3A2A2F',
  },

  // Efectos al comer + estela (7)
  { id: 'chispas', category: 'effect', name: 'Chispas', unlock: { type: 'free' } },
  { id: 'corazones', category: 'effect', name: 'Corazones', unlock: { type: 'free' } },
  { id: 'estrellas', category: 'effect', name: 'Estrellas', unlock: { type: 'free' } },
  { id: 'ninguno', category: 'effect', name: 'Ninguno', unlock: { type: 'free' } },
  { id: 'confetti', category: 'effect', name: 'Confeti', unlock: { type: 'level', level: 14 } },
  { id: 'burbujas', category: 'effect', name: 'Burbujas', unlock: { type: 'level', level: 24 } },
  {
    id: 'estela',
    category: 'effect',
    name: 'Estela de luz',
    unlock: { type: 'score', points: 50 },
  },

  // Packs de sonido (4)
  { id: 'cristal', category: 'sound', name: 'Cristal', unlock: { type: 'free' } },
  { id: 'arcade', category: 'sound', name: 'Arcade', unlock: { type: 'free' } },
  { id: 'suave', category: 'sound', name: 'Suave', unlock: { type: 'level', level: 20 } },
  { id: 'cartoon', category: 'sound', name: 'Cartoon', unlock: { type: 'level', level: 28 } },
];

export interface UnlockContext {
  level: number;
  maxStreak: number;
  bestEverScore: number;
}

export function isItemUnlocked(item: CosmeticItem, ctx: UnlockContext): boolean {
  switch (item.unlock.type) {
    case 'free':
      return true;
    case 'level':
      return ctx.level >= item.unlock.level;
    case 'streak':
      return ctx.maxStreak >= item.unlock.days;
    case 'score':
      return ctx.bestEverScore >= item.unlock.points;
  }
}

export function describeUnlock(item: CosmeticItem): string {
  switch (item.unlock.type) {
    case 'free':
      return 'Disponible';
    case 'level':
      return `Desbloquea en nivel ${item.unlock.level}`;
    case 'streak':
      return `Racha de ${item.unlock.days} días`;
    case 'score':
      return `Consigue ${item.unlock.points} puntos en una partida`;
  }
}

export function xpForNextLevel(currentLevel: number): number {
  return 80 + 10 * Math.max(0, currentLevel - 1);
}

export function computeLevelFromXp(totalXp: number): {
  level: number;
  xpIntoLevel: number;
  xpNeeded: number;
} {
  let level = 1;
  let remaining = Math.max(0, Math.floor(totalXp));
  while (remaining >= xpForNextLevel(level)) {
    remaining -= xpForNextLevel(level);
    level++;
  }
  return { level, xpIntoLevel: remaining, xpNeeded: xpForNextLevel(level) };
}
