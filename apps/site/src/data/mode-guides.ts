import {
  BONUS_DURATION_MS,
  BONUS_EVERY_FOODS,
  BONUS_POINTS,
  FOOD_POINTS,
  GRID_COLS,
  GRID_ROWS,
  INITIAL_SNAKE_LENGTH,
  MAX_NORMAL_APPLES,
  TOTAL_CELLS,
} from '@snake-juego/shared/constants';
import { type ModeSpec } from '@snake-juego/shared/modes';

export const PILOT_MODE_SLUGS = new Set(['clasico', 'sin-paredes', 'fantasma', 'portales']);

export interface ModeGuideContent {
  readonly introParagraphs: readonly string[];
  readonly steps: readonly { readonly title: string; readonly caption: string }[];
  readonly classicDiffSummary: string;
  readonly controlsList: readonly string[];
  readonly strategyTips: readonly { readonly title: string; readonly detail: string }[];
  readonly advancedTechnique: {
    readonly title: string;
    readonly explanation: string;
    readonly caption: string;
  };
  readonly commonMistakes: readonly string[];
  readonly aftermathCaption: string;
  readonly aftermathDescription: string;
  readonly characterBio: string;
}

const TOKEN_VALUES = (mode: ModeSpec): Record<string, string | number> => ({
  cols: GRID_COLS,
  rows: GRID_ROWS,
  totalCells: TOTAL_CELLS,
  initialLength: INITIAL_SNAKE_LENGTH,
  maxNormalApples: MAX_NORMAL_APPLES,
  foodPoints: FOOD_POINTS,
  bonusEveryFoods: BONUS_EVERY_FOODS,
  bonusSeconds: Math.round(BONUS_DURATION_MS / 1000),
  bonusPoints: BONUS_POINTS,
  ...mode.params,
});

export function interpolateModeTokens(text: string, mode: ModeSpec): string {
  const dict = TOKEN_VALUES(mode);
  return text.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    const val = dict[key];
    if (val === undefined) {
      throw new Error(`Missing token "{{${key}}}" for mode "${mode.slug}".`);
    }
    return String(val);
  });
}

export const MODE_GUIDES: Record<string, ModeGuideContent> = {
  clasico: {
    introParagraphs: [
      'El modo Clásico conserva el arcade original sobre un tablero de {{cols}}×{{rows}} casillas en la Laguna Verde. Empiezas con {{initialLength}} segmentos mirando a la derecha y cada manzana suma {{foodPoints}} punto y alarga 1 casilla, hasta completar las {{maxNormalApples}} frutas posibles en las {{totalCells}} celdas del mapa.',
      'La cola de giros precisa y la estrella dorada cada {{bonusEveryFoods}} manzanas premian las rutas limpias. Dominar Clásico te prepara para retos más exigentes como Ladrillos o Contrarreloj.',
    ],
    steps: [
      {
        title: '1. Recoge manzanas sin tocar bordes',
        caption:
          'Desliza a Chispa por {{cols}}×{{rows}} casillas evitando las 4 paredes exteriores.',
      },
      {
        title: '2. Aprovecha la estrella dorada',
        caption:
          'Cada {{bonusEveryFoods}} frutas brota una estrella de {{bonusPoints}} puntos durante {{bonusSeconds}} segundos.',
      },
      {
        title: '3. Ordena la cola hasta llenar el mapa',
        caption:
          'Traza franjas en zigzag siguiendo tu cola para llegar a {{maxNormalApples}} frutas.',
      },
    ],
    classicDiffSummary:
      'Es la referencia base: paredes sólidas en los 4 bordes, 1 manzana por ciclo y estrella cada 7 frutas.',
    controlsList: [
      'Ordenador: flechas o WASD con búfer rápido para encadenar esquinas exactas.',
      'Móvil y tableta: desliza sobre el tablero (24 px) sin mover la página, o usa la cruceta en Ajustes.',
      'Atajos: P o Esc pausan al instante; Enter o Espacio arrancan y reinician la partida.',
    ],
    strategyTips: [
      {
        title: 'Domina el perímetro primero',
        detail:
          'Mantén a Chispa cerca de los bordes durante las primeras 20 frutas para dejar el centro despejado.',
      },
      {
        title: 'Deja un pasillo junto a la pared',
        detail:
          'Dejar 1 casilla de margen al borde te da dos salidas de emergencia en las esquinas.',
      },
      {
        title: 'Valora el reloj de la fruta dorada',
        detail:
          'Antes de ir por la estrella de {{bonusPoints}} puntos en {{bonusSeconds}} segundos, confirma que tu ruta no corta tu propio cuerpo.',
      },
      {
        title: 'Usa giros dobles en esquinas en U',
        detail:
          'Pulsa giro arriba y lateral casi seguidos para volver en paralelo pegado a tu cuerpo sin chocar.',
      },
      {
        title: 'Persigue la punta de tu cola',
        detail:
          'Cuando falte espacio, apunta a la celda que libera tu cola al avanzar y adapta la velocidad cada 5 frutas.',
      },
    ],
    advancedTechnique: {
      title: 'Barrido en zigzag con pasillo de regreso',
      explanation:
        'Un mapa de {{cols}}×{{rows}} casillas tiene número impar de celdas y no admite circuito cerrado perfecto. Recorre 14 columnas en zigzag subiendo y bajando mientras reservas una columna lateral como vía rápida de retorno.',
      caption: 'Patrón en zigzag con columna lateral de escape en 15×15.',
    },
    commonMistakes: [
      'Acelerar hacia una manzana pegada al muro sin preparar el giro paralelo.',
      'Trazar un lazo central que parte el tablero en dos islas aisladas.',
      'Girar en 1 sola casilla o desviarse por la estrella dorada cuando quedan 2 segundos.',
    ],
    aftermathCaption:
      'Secuencia de impacto en Clásico: aproximación, destello de choque y estrellas de mareo.',
    aftermathDescription:
      'Al golpear un muro o morder tu cuerpo, el tablero vibra, la cabeza rebota con un destello suave, 4 estrellas giran sobre sus ojos mareados y se guarda una captura del choque.',
    characterBio:
      'En Clásico, Chispa luce su aspecto violeta original con mejillas rosadas y ojos que siguen la manzana. Cada bocado suena fresco y su lengua asoma al acercarse a la fruta.',
  },

  'sin-paredes': {
    introParagraphs: [
      'Sin paredes transforma el tablero de {{cols}}×{{rows}} casillas en la Playa Dorada: las fronteras exteriores se vuelven pasadizos continuos entre el lado izquierdo y el derecho, y entre arriba y abajo.',
      'Esta regla evita choques contra los muros, pero exige vigilar el cuerpo cuando superas las {{initialLength}} casillas iniciales y ocupas medio mapa.',
    ],
    steps: [
      {
        title: '1. Cruza cualquier borde sin miedo',
        caption:
          'Al salir por un límite de {{cols}}×{{rows}}, reapareces al instante en el lado opuesto.',
      },
      {
        title: '2. Toma atajos por los extremos',
        caption:
          'Cruzar la pared exterior acorta el camino cuando una manzana aparece en el extremo contrario.',
      },
      {
        title: '3. Vigila dónde queda tu cola',
        caption: 'No hay choque contra los muros, pero tocar tu propio cuerpo termina la partida.',
      },
    ],
    classicDiffSummary:
      'Sustituye las paredes sólidas por bordes envolventes en los 4 lados; solo la autocolisión termina la partida.',
    controlsList: [
      'Flechas o WASD: búfer de giro en dos tiempos justo antes de cruzar un borde.',
      'Deslizamiento de 24 px en móvil: corrige rumbo nada más salir por la pared opuesta.',
      'Atajos: P o Esc pausan, y Enter o Espacio reinician tras morder tu cola.',
    ],
    strategyTips: [
      {
        title: 'Usa las paredes como teletransportes cortos',
        detail:
          'En lugar de atravesar tu propio cuerpo en medio del mapa, deslízate hacia el borde más cercano para aparecer detrás de la fruta en pocos ticks.',
      },
      {
        title: 'No dejes bucles olvidados junto al marco',
        detail:
          'Es muy fácil pasar de un lado al otro y encontrarte de frente con un tramo de tu cola que dejaste aparcado dos filas más atrás.',
      },
      {
        title: 'Recorre franjas horizontales continuas',
        detail:
          'Coser filas completas de izquierda a derecha aprovechando el salto automático de borde reduce giros bruscos y mantiene un ritmo muy estable.',
      },
      {
        title: 'Mira ambos extremos antes de cruzar',
        detail:
          'Cuando te acerques a la columna 14, echa un vistazo rápido a la columna 0 en la misma fila para confirmar que no hay segmentos bloqueando tu reaparición.',
      },
      {
        title: 'Persigue estrellas doradas cruzando fronteras',
        detail:
          'La fruta dorada de {{bonusPoints}} puntos que brota cada {{bonusEveryFoods}} manzanas es mucho más segura aquí porque dispones del atajo por los 4 bordes durante los {{bonusSeconds}} segundos.',
      },
    ],
    advancedTechnique: {
      title: 'Cruce toroidal limpio en diagonal',
      explanation:
        'Al estar el tablero cerrado sobre sí mismo como un cilindro doble sobre {{cols}}×{{rows}} casillas, el camino más corto entre cabeza y manzana suele implicar un único cruce por borde vertical u horizontal seguido de un giro de 90 grados. Así evitas doblar por el centro ocupado y mantienes el cuerpo estirado como una cinta ordenada.',
      caption: 'Atajo toroidal saliendo por el borde derecho para entrar detrás de la manzana.',
    },
    commonMistakes: [
      'Cruzar repetidamente en fila recta sin mirar si la punta o el medio de la cola están todavía en el lado opuesto.',
      'Encerrar espirales densas en el centro del mapa creyendo que no puedes quedarte sin salidas solo porque no hay paredes.',
      'Girar demasiado tarde tras reaparecer al borde y rozar un segmento propio recién doblado.',
      'Confiarse en exceso con la velocidad alta en los últimos compases cuando ya llevas decenas de segmentos.',
    ],
    aftermathCaption:
      'Colisión propia en Sin paredes: aproximación, impacto contra la cola y mareo con estrellas.',
    aftermathDescription:
      'Como las paredes aquí te dejan pasar libremente, la única forma de terminar es morder tu propio cuerpo en un descuido. Al producirse el toque, Chispa sufre un pequeño retroceso elástico, parpadea, gira sus ojos mareados bajo las 4 estrellas doradas y muestra la captura final del tropiezo.',
    characterBio:
      'En la Playa Dorada, Chispa se cala unas gafas de sol oscuras y relajadas acorde con la brisa marina. Mantiene el mismo brillo alegre de colores y efectos suaves al recoger fruta, transmitiendo un ambiente veraniego ideal para batir marcas con calma.',
  },

  fantasma: {
    introParagraphs: [
      'El modo Fantasma convierte a Chispa en un espíritu travieso bajo la Noche Estrellada con un tablero de {{cols}}×{{rows}} casillas. Su cuerpo adopta un tono violáceo translúcido que simboliza la regla estrella de esta variante: puedes atravesar tanto tu propio cuerpo como las 4 paredes exteriores sin que se termine la partida.',
      'Pensado para sesiones relajadas o para probar recorridos arriesgados con curvas muy cerradas, Fantasma elimina el castigo por error. Sigue manteniendo las {{foodPoints}} puntos por manzana y el bonus dorado de {{bonusPoints}} puntos, por lo que permite practicar velocidad y control sin miedo a perder una racha larga.',
    ],
    steps: [
      {
        title: '1. Cuerpo etéreo sin autocolisión',
        caption:
          'Cruza libremente tus propios segmentos translúcidos para corregir trazadas en cualquier esquina.',
      },
      {
        title: '2. Tablero nocturno envolvente',
        caption:
          'Las fronteras de la pantalla de {{cols}}×{{rows}} también envuelven al lado contrario de forma continua.',
      },
      {
        title: '3. Suma puntos hasta llenar o reiniciar',
        caption:
          'Recoge manzanas a tu aire sin Game Over repentino o completa las {{totalCells}} casillas del mapa.',
      },
    ],
    classicDiffSummary:
      'Elimina tanto las paredes sólidas como el choque contra tu propio cuerpo de Clásico; el cuerpo luce translúcido y el juego continúa al cruzarte.',
    controlsList: [
      'Teclado (Flechas o WASD): ideal para entrenar giros dobles a velocidad Rápida sin riesgo de perder por un milisegundo.',
      'Móvil (deslizar o cruceta): gira en cualquier momento incluso cruzando sobre tu propio rastro nocturno.',
      'P y Esc: permiten abrir el menú cuando quieras pausar, cambiar de ritmo o reiniciar la marca.',
    ],
    strategyTips: [
      {
        title: 'Atrévete con líneas rectas y cruces rápidos',
        detail:
          'Como cruzar tu propio rastro es totalmente seguro, no necesitas rodear el cuerpo: ve siempre en línea recta por el camino mínimo entre frutas.',
      },
      {
        title: 'Entrena aquí la velocidad Rápida',
        detail:
          'Si te cuesta reaccionar cuando Clásico acelera cada 5 manzanas, juega unos minutos en Fantasma a velocidad Rápida para acostumbrar tus dedos al ritmo máximo.',
      },
      {
        title: 'Combina atajos de borde con cruces interiores',
        detail:
          'Alternar saltos por las paredes envolventes con atajos directos a través de tu cola reduce al mínimo los pasos necesarios para cazar cada estrella dorada de {{bonusPoints}} puntos.',
      },
      {
        title: 'Vigila la legibilidad cuando el cuerpo crece',
        detail:
          'Al doblar varias veces sobre las mismas casillas, mantén la vista fija en los ojos blancos de la cabeza para no perder tu orientación.',
      },
      {
        title: 'Marca metas personales de tiempo',
        detail:
          'Como no hay derrota por choque, proponte objetivos propios como alcanzar las 100 frutas en menos tiempo o probar diferentes paquetes de sonido.',
      },
    ],
    advancedTechnique: {
      title: 'Trazado directo en cruz con memoria de borde',
      explanation:
        'En el modo Fantasma puedes usar el cruce por el centro y el salto por los bordes como una cuadrícula abierta sobre {{cols}}×{{rows}} celdas. Cada vez que recojas una manzana, alinea primero la columna o fila más corta mediante borde envolvente y cruza tu propio rastro sin rodeos para llegar a la siguiente fruta en el menor número de ticks posible.',
      caption:
        'Atajo directo cruzando el cuerpo etéreo para acortar el recorrido hacia la manzana.',
    },
    commonMistakes: [
      'Olvidar que los bordes son envolventes y dar rodeos innecesarios como si hubiera paredes sólidas.',
      'Desorientarse visualmente cuando varios giros se superponen en el mismo sector si no sigues la mirada de Chispa.',
      'Dejar la partida sin guardar un objetivo claro o confundir la costumbre relajada de Fantasma al volver enseguida al modo Clásico.',
    ],
    aftermathCaption:
      'Paso fantasma seguro en modo Fantasma: entrada al cruce, superposición etérea y salida limpia.',
    aftermathDescription:
      'Al no producirse choque mortal, cuando tu cabeza pasa sobre tus segmentos en Fantasma no suena ningún impacto ni aparecen estrellas de mareo: Chispa simplemente se desliza entre su propio cuerpo luminoso y sigue adelante hacia la siguiente manzana.',
    characterBio:
      'Para la Noche Estrellada, Chispa se cubre con una sábana blanca etérea que flota suavemente mientras avanza. Conservar la suavidad visual y el sonido limpio de cada bocado convierte este modo en un respiro amable dentro del catálogo.',
  },

  portales: {
    introParagraphs: [
      'Portales añade un par de portales enlazados (A y B) al tablero de {{cols}}×{{rows}} casillas en la Noche Estrellada. Juega online gratis sin mods ni extensiones conservando la precisión del control clásico.',
      'Al pisar un portal, Chispa sale por la casilla contigua del hermano sin cambiar su dirección. Con bordes envolventes, cada manzana ({{foodPoints}} punto) y la estrella dorada ({{bonusPoints}} puntos) abren atajos rápidos.',
    ],
    steps: [
      {
        title: '1. Localiza los dos portales',
        caption: 'Dos portales fijos (A y B) aparecen en casillas libres de {{cols}}×{{rows}}.',
      },
      {
        title: '2. Conserva tu dirección',
        caption: 'Sales 1 casilla más allá del portal hermano con el mismo rumbo.',
      },
      {
        title: '3. Aprovecha bordes envolventes',
        caption: 'Los 4 bordes envuelven; morder tu cola al salir termina la partida.',
      },
    ],
    classicDiffSummary:
      'Añade 1 par de portales fijos por partida y sustituye las paredes por bordes envolventes; solo la autocolisión acaba la partida.',
    controlsList: [
      'Flechas o WASD: búfer de 2 giros para corregir tras cruzar un portal.',
      'Móvil y tableta: desliza (24 px) o activa la cruceta flotante.',
      'Atajos: P o Esc pausan; Enter o Espacio reinician con nueva pareja.',
    ],
    strategyTips: [
      {
        title: 'Revisa la casilla de salida antes de entrar',
        detail:
          'Mira la celda 1 paso por delante del portal hermano para confirmar que tu cola no la ocupa.',
      },
      {
        title: 'Usa atajos para la fruta dorada',
        detail:
          'Cada {{bonusEveryFoods}} frutas brota una estrella de {{bonusPoints}} puntos durante {{bonusSeconds}} segundos.',
      },
      {
        title: 'Despeja las 4 casillas de cada portal',
        detail: 'No formes nudos junto a un portal para mantener ambas salidas abiertas.',
      },
      {
        title: 'Combina portal y borde envolvente',
        detail: 'Si un portal toca el borde de {{cols}}×{{rows}}, saldrás al lado opuesto.',
      },
      {
        title: 'Lee el mapa al iniciar',
        detail: 'Cada partida cambia la posición de los portales; revísalos al arrancar.',
      },
    ],
    advancedTechnique: {
      title: 'Lectura previa de la salida',
      explanation:
        'En {{cols}}×{{rows}} con 2 portales, el fallo común ocurre al emerger en un rumbo inesperado. Antes de entrar en A, visualiza 2 casillas desde B en ese sentido: si tienes margen para girar 90 grados, el atajo es seguro.',
      caption: 'Comprueba margen de giro tras salir del portal opuesto.',
    },
    commonMistakes: [
      'Entrar en un portal sin mirar si tu cola ocupa la casilla de salida.',
      'Intentar girar 180 grados de golpe nada más aparecer.',
      'Rodear un portal con espirales cerradas.',
      'Cruzar a ciegas por la estrella dorada con menos de 2 segundos.',
    ],
    aftermathCaption: 'Impacto en Portales: salto, autocolisión y mareo.',
    aftermathDescription:
      'Con bordes envolventes en los 4 lados, solo pierdes al morder tu cuerpo. Al chocar, Chispa rebota con 4 estrellas sobre sus ojos y puedes reiniciar al instante.',
    characterBio:
      'En Noche Estrellada, Chispa lleva su Casco espacial translúcido. Cada salto suena futurista y el contraste mantiene legibles portales, cuerpo y manzanas.',
  },
};
