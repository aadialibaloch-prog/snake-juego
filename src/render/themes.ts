export type ThemeId = 'pradera' | 'noche' | 'desierto';

export interface ThemePalette {
  readonly id: ThemeId;
  readonly boardLight: string;
  readonly boardDark: string;
  readonly boardFrame: string;
  readonly snakeBody: string;
  readonly snakeBelly: string;
  readonly snakeHead: string;
  readonly snakeDead: string;
  readonly eyeWhite: string;
  readonly eyePupil: string;
  readonly tongue: string;
  readonly appleFill: string;
  readonly appleHighlight: string;
  readonly appleLeaf: string;
  readonly bonusFill: string;
  readonly bonusHighlight: string;
  readonly bonusRing: string;
  readonly dizzyStar: string;
  readonly particleColors: readonly [string, string, string];
}

export const THEMES: Record<ThemeId, ThemePalette> = {
  pradera: {
    id: 'pradera',
    boardLight: '#e3f6e8',
    boardDark: '#d2eed9',
    boardFrame: '#1e5631',
    snakeBody: '#6c3db5',
    snakeBelly: '#c7b2f0',
    snakeHead: '#5b2fa3',
    snakeDead: '#7c7687',
    eyeWhite: '#ffffff',
    eyePupil: '#1a102b',
    tongue: '#e11d48',
    appleFill: '#d92d20',
    appleHighlight: '#fda4af',
    appleLeaf: '#15803d',
    bonusFill: '#d97706',
    bonusHighlight: '#fef08a',
    bonusRing: '#92400e',
    dizzyStar: '#f59e0b',
    particleColors: ['#d92d20', '#f59e0b', '#16a34a'],
  },
  noche: {
    id: 'noche',
    boardLight: '#131d33',
    boardDark: '#0d1526',
    boardFrame: '#070b14',
    snakeBody: '#84cc16',
    snakeBelly: '#d9f99d',
    snakeHead: '#65a30d',
    snakeDead: '#64748b',
    eyeWhite: '#ffffff',
    eyePupil: '#0f172a',
    tongue: '#fb7185',
    appleFill: '#f43f5e',
    appleHighlight: '#ffffff',
    appleLeaf: '#4ade80',
    bonusFill: '#facc15',
    bonusHighlight: '#ffffff',
    bonusRing: '#fef08a',
    dizzyStar: '#fde047',
    particleColors: ['#f43f5e', '#facc15', '#38bdf8'],
  },
  desierto: {
    id: 'desierto',
    boardLight: '#fbf0d9',
    boardDark: '#f2e0bc',
    boardFrame: '#9a3412',
    snakeBody: '#0f766e',
    snakeBelly: '#99f6e4',
    snakeHead: '#115e59',
    snakeDead: '#78716c',
    eyeWhite: '#ffffff',
    eyePupil: '#042f2e',
    tongue: '#dc2626',
    appleFill: '#dc2626',
    appleHighlight: '#fecaca',
    appleLeaf: '#15803d',
    bonusFill: '#d97706',
    bonusHighlight: '#fef3c7',
    bonusRing: '#7c2d12',
    dizzyStar: '#f59e0b',
    particleColors: ['#dc2626', '#d97706', '#0f766e'],
  },
};
