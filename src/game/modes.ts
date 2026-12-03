import { type GameModeId, type WallMode } from './types';

export interface ModeMeta {
  readonly id: GameModeId;
  readonly name: string;
  readonly costumeName: string;
  readonly desc: string;
  readonly badgeColor: string;
  readonly defaultEnv: string;
  readonly wallMode: WallMode;
}

export const GAME_MODES: readonly ModeMeta[] = [
  {
    id: 'clasico',
    name: 'Clásico',
    costumeName: 'Chispa',
    desc: 'Reglas clásicas con paredes.',
    badgeColor: '#B8ECD4',
    defaultEnv: 'laguna',
    wallMode: 'walls',
  },
  {
    id: 'sin_paredes',
    name: 'Sin paredes',
    costumeName: 'Surfista',
    desc: 'Atraviesa los bordes sin chocar.',
    badgeColor: '#BFEFF7',
    defaultEnv: 'playa',
    wallMode: 'wrap',
  },
  {
    id: 'ladrillos',
    name: 'Ladrillos',
    costumeName: 'Albañil',
    desc: 'Cada manzana crea un muro en el tablero.',
    badgeColor: '#E9DCCB',
    defaultEnv: 'desierto',
    wallMode: 'walls',
  },
  {
    id: 'portales',
    name: 'Portales',
    costumeName: 'Astronauta',
    desc: 'Come una fruta y teletranspórtate al otro portal.',
    badgeColor: '#C9D3FF',
    defaultEnv: 'noche',
    wallMode: 'walls',
  },
  {
    id: 'dos_bocas',
    name: 'Dos bocas',
    costumeName: 'Gemi',
    desc: 'Cabeza y cola intercambian lugar al comer.',
    badgeColor: '#FFD9A8',
    defaultEnv: 'otono',
    wallMode: 'walls',
  },
  {
    id: 'banquete',
    name: 'Banquete',
    costumeName: 'Chef',
    desc: 'Múltiples frutas a la vez en el tablero.',
    badgeColor: '#FFE9E0',
    defaultEnv: 'pradera',
    wallMode: 'walls',
  },
  {
    id: 'fruta_maldita',
    name: 'Fruta maldita',
    costumeName: 'Bruja',
    desc: 'Evita la fruta venenosa o Chispa se mareará.',
    badgeColor: '#D7C4F0',
    defaultEnv: 'noche',
    wallMode: 'walls',
  },
  {
    id: 'cueva',
    name: 'Cueva',
    costumeName: 'Minera',
    desc: 'Oscuridad total salvo el foco de tu linterna.',
    badgeColor: '#C9D2E0',
    defaultEnv: 'volcan',
    wallMode: 'walls',
  },
  {
    id: 'almacen',
    name: 'Almacén',
    costumeName: 'Repartidora',
    desc: 'Empuja cajas hasta los paneles para sumar +3.',
    badgeColor: '#E7C99A',
    defaultEnv: 'desierto',
    wallMode: 'walls',
  },
  {
    id: 'mariposas',
    name: 'Mariposas',
    costumeName: 'Naturalista',
    desc: 'Las frutas revolotean por el tablero.',
    badgeColor: '#D8F5C2',
    defaultEnv: 'pradera',
    wallMode: 'walls',
  },
  {
    id: 'fantasma',
    name: 'Fantasma',
    costumeName: 'Fantasma',
    desc: 'Atraviesa tu propio cuerpo sin dañarte.',
    badgeColor: '#DAD3EC',
    defaultEnv: 'noche',
    wallMode: 'walls',
  },
  {
    id: 'llaves',
    name: 'Llaves y cofres',
    costumeName: 'Capitana',
    desc: 'Recoge la llave dorada y abre el cofre (+5).',
    badgeColor: '#F3DFB0',
    defaultEnv: 'playa',
    wallMode: 'walls',
  },
  {
    id: 'estatuas',
    name: 'Estatuas',
    costumeName: 'Escultora',
    desc: 'Bloques de mármol aparecen al comer.',
    badgeColor: '#EEE9E1',
    defaultEnv: 'nieve',
    wallMode: 'walls',
  },
  {
    id: 'contrarreloj',
    name: 'Contrarreloj',
    costumeName: 'Deportista',
    desc: '60 segundos de partida, +3 s por manzana.',
    badgeColor: '#FFD3C7',
    defaultEnv: 'playa',
    wallMode: 'wrap',
  },
  {
    id: 'zen',
    name: 'Zen',
    costumeName: 'Zen',
    desc: 'Sin paredes ni colisiones: relájate.',
    badgeColor: '#EFE6D2',
    defaultEnv: 'laguna',
    wallMode: 'wrap',
  },
  {
    id: 'caos',
    name: 'Caos',
    costumeName: 'Loca',
    desc: 'Mezcla portales, muros y frutas voladoras.',
    badgeColor: '#FFD1E8',
    defaultEnv: 'volcan',
    wallMode: 'wrap',
  },
];

export function getModeMeta(id: GameModeId): ModeMeta {
  return GAME_MODES.find((m) => m.id === id) ?? GAME_MODES[0]!;
}
