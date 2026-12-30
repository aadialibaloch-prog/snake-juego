export type ThemeId =
  | 'laguna'
  | 'pradera'
  | 'noche'
  | 'desierto'
  | 'nieve'
  | 'playa'
  | 'otono'
  | 'volcan'
  | 'retro'
  | 'alto_contraste';

export interface SnakeColorSpec {
  readonly body: string;
  readonly highlight: string;
  readonly shade: string;
}

export const SNAKE_COLORS: Record<string, SnakeColorSpec> = {
  violeta: { body: '#7B5CFF', highlight: '#A794FF', shade: '#5E41E6' },
  coral: { body: '#FF6B57', highlight: '#FFA396', shade: '#D94330' },
  turquesa: { body: '#17967F', highlight: '#5EEAD4', shade: '#0E5F57' },
  lima: { body: '#84CC16', highlight: '#BEF264', shade: '#4D7C0F' },
  dorada: { body: '#FFC93C', highlight: '#FFF3B0', shade: '#D97706' },
  rosa: { body: '#F472B6', highlight: '#FBCFE8', shade: '#DB2777' },
  azul: { body: '#2563EB', highlight: '#93C5FD', shade: '#1D4ED8' },
  mandarina: { body: '#F97316', highlight: '#FDBA74', shade: '#C2410C' },
  noche: { body: '#312E81', highlight: '#818CF8', shade: '#1E1B4B' },
  hielo: { body: '#38BDF8', highlight: '#BAE6FD', shade: '#0284C7' },
  arcoiris: { body: '#EC4899', highlight: '#FDE047', shade: '#8B5CF6' },
  neon: { body: '#06B6D4', highlight: '#67E8F9', shade: '#0E7490' },
};

export interface ThemePalette {
  readonly id: ThemeId;
  readonly boardLight: string;
  readonly boardDark: string;
  readonly boardFrame: string;
  readonly snakeBody: string;
  readonly snakeHighlight: string;
  readonly snakeShade: string;
  readonly snakeHead: string;
  readonly snakeDead: string;
  readonly cheek: string;
  readonly eyeWhite: string;
  readonly eyePupil: string;
  readonly tongue: string;
  readonly appleTop: string;
  readonly appleBottom: string;
  readonly appleOutline: string;
  readonly appleHighlight: string;
  readonly appleLeaf: string;
  readonly appleStem: string;
  readonly bonusFill: string;
  readonly bonusShade: string;
  readonly bonusGlow: string;
  readonly bonusRing: string;
  readonly dizzyStar: string;
  readonly particleColors: readonly [string, string, string];
}

const BASE_PALETTE = {
  boardFrame: '#0C2423',
  snakeBody: '#7B5CFF',
  snakeHighlight: '#A794FF',
  snakeShade: '#5E41E6',
  snakeHead: '#7B5CFF',
  snakeDead: '#7C7687',
  cheek: 'rgba(255, 159, 184, 0.8)',
  eyeWhite: '#FFFFFF',
  eyePupil: '#1B1340',
  tongue: '#FF5D73',
  appleTop: '#FF5148',
  appleBottom: '#E0343B',
  appleOutline: 'rgba(179, 38, 46, 0.5)',
  appleHighlight: '#FFFFFF',
  appleLeaf: '#3FBF72',
  appleStem: '#6B4A2B',
  bonusFill: '#FFD23F',
  bonusShade: '#F2A900',
  bonusGlow: '#FFF3B0',
  bonusRing: '#F2A900',
  dizzyStar: '#FFD23F',
  particleColors: ['#FF5148', '#FFD23F', '#3FBF72'] as const,
};

export const THEMES: Record<ThemeId, ThemePalette> = {
  laguna: { id: 'laguna', boardLight: '#B8ECD4', boardDark: '#A6E0C8', ...BASE_PALETTE },
  pradera: { id: 'pradera', boardLight: '#C4EC8C', boardDark: '#B6E37C', ...BASE_PALETTE },
  noche: {
    id: 'noche',
    boardLight: '#1F2A52',
    boardDark: '#25315F',
    ...BASE_PALETTE,
    bonusRing: '#FFF3B0',
  },
  desierto: { id: 'desierto', boardLight: '#F3D9A4', boardDark: '#EBCB8E', ...BASE_PALETTE },
  nieve: { id: 'nieve', boardLight: '#EAF6FF', boardDark: '#DCEEFB', ...BASE_PALETTE },
  playa: { id: 'playa', boardLight: '#F6E2B3', boardDark: '#EFD59C', ...BASE_PALETTE },
  otono: { id: 'otono', boardLight: '#E8B77A', boardDark: '#DFA868', ...BASE_PALETTE },
  volcan: {
    id: 'volcan',
    boardLight: '#3A2A2F',
    boardDark: '#46333A',
    ...BASE_PALETTE,
    bonusRing: '#FFF3B0',
  },
  retro: {
    id: 'retro',
    boardLight: '#C5D89D',
    boardDark: '#B8CC8E',
    ...BASE_PALETTE,
    boardFrame: '#1E2D16',
    snakeBody: '#2A3F1D',
    snakeHighlight: '#3E592C',
    snakeShade: '#1B2B12',
    snakeHead: '#2A3F1D',
    appleTop: '#1E2D16',
    appleBottom: '#14200E',
    appleOutline: 'rgba(20, 32, 14, 0.7)',
    appleLeaf: '#4D6B38',
    bonusFill: '#1E2D16',
    bonusShade: '#3E592C',
    bonusRing: '#1E2D16',
    particleColors: ['#1E2D16', '#3E592C', '#5C7B45'] as const,
  },
  alto_contraste: {
    id: 'alto_contraste',
    boardLight: '#0B0F19',
    boardDark: '#131B2E',
    ...BASE_PALETTE,
    boardFrame: '#000000',
    snakeBody: '#00E5FF',
    snakeHighlight: '#80F3FF',
    snakeShade: '#009BB0',
    snakeHead: '#00E5FF',
    appleTop: '#FFB000',
    appleBottom: '#E07A00',
    appleOutline: '#FFFFFF',
    appleLeaf: '#FFFFFF',
    bonusFill: '#FFFFFF',
    bonusShade: '#FFD23F',
    bonusRing: '#FFFFFF',
    particleColors: ['#00E5FF', '#FFB000', '#FFFFFF'] as const,
  },
};

export function resolvePalette(envId: string, snakeColorId: string): ThemePalette {
  const env = THEMES[envId as ThemeId] ?? THEMES.laguna;
  if (envId === 'retro' || envId === 'alto_contraste') return env;
  const snake = SNAKE_COLORS[snakeColorId] ?? SNAKE_COLORS['violeta']!;
  return {
    ...env,
    snakeBody: snake.body,
    snakeHighlight: snake.highlight,
    snakeShade: snake.shade,
    snakeHead: snake.body,
  };
}
