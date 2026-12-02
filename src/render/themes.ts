export type ThemeId = 'laguna' | 'pradera' | 'noche' | 'desierto';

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

const DEFAULT_SNAKE = {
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
  laguna: {
    id: 'laguna',
    boardLight: '#B8ECD4',
    boardDark: '#A6E0C8',
    boardFrame: '#0C2423',
    ...DEFAULT_SNAKE,
  },
  pradera: {
    id: 'pradera',
    boardLight: '#C4EC8C',
    boardDark: '#B6E37C',
    boardFrame: '#0C2423',
    ...DEFAULT_SNAKE,
  },
  noche: {
    id: 'noche',
    boardLight: '#1F2A52',
    boardDark: '#25315F',
    boardFrame: '#0C2423',
    ...DEFAULT_SNAKE,
    snakeBody: '#84CC16',
    snakeHighlight: '#BEF264',
    snakeShade: '#4D7C0F',
    snakeHead: '#84CC16',
    bonusRing: '#FFF3B0',
  },
  desierto: {
    id: 'desierto',
    boardLight: '#F3D9A4',
    boardDark: '#EBCB8E',
    boardFrame: '#0C2423',
    ...DEFAULT_SNAKE,
    snakeBody: '#0F766E',
    snakeHighlight: '#5EEAD4',
    snakeShade: '#115E59',
    snakeHead: '#0F766E',
  },
};
