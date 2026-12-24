import { type CosmeticItem } from '../cosmetics/catalog';
import { SNAKE_COLORS, THEMES } from '../render/themes';

const FRUIT_THUMBS: Record<string, string> = {
  manzana: `<circle cx="20" cy="22" r="10" fill="#FF5148" stroke="#991B1B" stroke-width="1.5"/>
    <ellipse cx="23" cy="11" rx="4.5" ry="2.2" transform="rotate(-25 23 11)" fill="#3FBF72"/>
    <circle cx="16" cy="18" r="2.2" fill="#FFF" opacity="0.55"/>`,
  cereza: `<path d="M13 24 Q18 12 21 9 M27 23 Q23 14 21 9" stroke="#3FBF72" stroke-width="2" fill="none"/>
    <circle cx="13" cy="26" r="5.5" fill="#E11D48" stroke="#881337" stroke-width="1.3"/>
    <circle cx="27" cy="25" r="5.5" fill="#E11D48" stroke="#881337" stroke-width="1.3"/>`,
  fresa: `<path d="M20 31 C11 25, 11 14, 20 14 C29 14, 29 25, 20 31 Z" fill="#F43F5E" stroke="#9F1239" stroke-width="1.4"/>
    <path d="M13 13 L20 15 L27 13 L20 10 Z" fill="#3FBF72"/>
    <circle cx="17" cy="20" r="1" fill="#FDE047"/><circle cx="23" cy="20" r="1" fill="#FDE047"/><circle cx="20" cy="24" r="1" fill="#FDE047"/>`,
  sandia: `<path d="M20 9 L31 27 Q20 31 9 27 Z" fill="#FB7185" stroke="#9F1239" stroke-width="1.2"/>
    <path d="M9 27 Q20 31 31 27" stroke="#22C55E" stroke-width="3.2" fill="none" stroke-linecap="round"/>
    <circle cx="18" cy="21" r="1.1" fill="#1B1340"/><circle cx="22" cy="21" r="1.1" fill="#1B1340"/>`,
  naranja: `<circle cx="20" cy="21" r="10" fill="#FB923C" stroke="#C2410C" stroke-width="1.4"/>
    <ellipse cx="23" cy="10" rx="4" ry="2" transform="rotate(-20 23 10)" fill="#3FBF72"/>
    <circle cx="16" cy="17" r="2" fill="#FFF" opacity="0.5"/>`,
  uvas: `<ellipse cx="18" cy="11" rx="4.5" ry="2" transform="rotate(-25 18 11)" fill="#3FBF72"/>
    <circle cx="15" cy="18" r="4" fill="#8B5CF6" stroke="#5B21B6" stroke-width="1.2"/>
    <circle cx="25" cy="18" r="4" fill="#8B5CF6" stroke="#5B21B6" stroke-width="1.2"/>
    <circle cx="20" cy="16" r="4" fill="#8B5CF6" stroke="#5B21B6" stroke-width="1.2"/>
    <circle cx="17" cy="24" r="4" fill="#8B5CF6" stroke="#5B21B6" stroke-width="1.2"/>
    <circle cx="23" cy="24" r="4" fill="#8B5CF6" stroke="#5B21B6" stroke-width="1.2"/>
    <circle cx="20" cy="29" r="3.8" fill="#8B5CF6" stroke="#5B21B6" stroke-width="1.2"/>`,
  pina: `<path d="M14 14 L20 6 L26 14 Z" fill="#22C55E"/>
    <ellipse cx="20" cy="23" rx="7.5" ry="9" fill="#FACC15" stroke="#A16207" stroke-width="1.4"/>
    <path d="M15 19 L25 27 M25 19 L15 27" stroke="#CA8A04" stroke-width="1.2"/>`,
  donut: `<circle cx="20" cy="20" r="10.5" fill="#F472B6" stroke="#9D174D" stroke-width="1.4"/>
    <circle cx="20" cy="20" r="3.8" fill="#FFFFFF"/>
    <rect x="14" y="14" width="3" height="1.6" rx="0.8" fill="#FFF"/>
    <rect x="23" y="15" width="3" height="1.6" rx="0.8" fill="#38BDF8"/>
    <rect x="19" y="26" width="3" height="1.6" rx="0.8" fill="#FDE047"/>`,
};

const BONUS_FRUIT_THUMBS: Record<string, string> = {
  estrella: `<circle cx="20" cy="20" r="14" fill="none" stroke="#F59E0B" stroke-width="2" opacity="0.55"/>
    <polygon points="20,8 23.2,15.5 31,16.3 25,21.5 26.8,29.5 20,25.2 13.2,29.5 15,21.5 9,16.3 16.8,15.5" fill="#FFC93C" stroke="#B45309" stroke-width="1.4" stroke-linejoin="round"/>`,
  corona: `<circle cx="20" cy="20" r="14" fill="none" stroke="#F59E0B" stroke-width="2" opacity="0.55"/>
    <polygon points="10,27 9,14 15,20 20,11 25,20 31,14 30,27" fill="#FFC93C" stroke="#B45309" stroke-width="1.4" stroke-linejoin="round"/>
    <circle cx="20" cy="22" r="2" fill="#FF5D73"/>`,
  trofeo: `<circle cx="20" cy="20" r="14" fill="none" stroke="#F59E0B" stroke-width="2" opacity="0.55"/>
    <path d="M12 11 H28 C28 21, 23 23, 20 23 C17 23, 12 21, 12 11 Z" fill="#FFC93C" stroke="#B45309" stroke-width="1.4"/>
    <rect x="18.2" y="23" width="3.6" height="4" fill="#FFC93C" stroke="#B45309" stroke-width="1"/>
    <rect x="14" y="27" width="12" height="3" rx="1" fill="#FFC93C" stroke="#B45309" stroke-width="1.2"/>`,
  sol: `<circle cx="20" cy="20" r="14" fill="none" stroke="#F59E0B" stroke-width="2" opacity="0.55"/>
    <polygon points="20,8 22.8,13.5 28.5,11.5 26.5,17.2 32,20 26.5,22.8 28.5,28.5 22.8,26.5 20,32 17.2,26.5 11.5,28.5 13.5,22.8 8,20 13.5,17.2 11.5,11.5 17.2,13.5" fill="#FFC93C" stroke="#B45309" stroke-width="1.3" stroke-linejoin="round"/>`,
  gema: `<circle cx="20" cy="20" r="14" fill="none" stroke="#F59E0B" stroke-width="2" opacity="0.55"/>
    <polygon points="20,8 30,17 20,32 10,17" fill="#FFC93C" stroke="#B45309" stroke-width="1.4" stroke-linejoin="round"/>
    <line x1="10.5" y1="17" x2="29.5" y2="17" stroke="#FFFBEB" stroke-width="1.3"/>`,
};

const EFFECT_THUMBS: Record<string, string> = {
  chispas: `<circle cx="12" cy="14" r="3" fill="#FFC93C"/><circle cx="28" cy="13" r="2.5" fill="#FF6B57"/><circle cx="20" cy="26" r="3.2" fill="#3FBF72"/><circle cx="11" cy="25" r="2" fill="#38BDF8"/>`,
  corazones: `<path d="M20 29 C10 22, 10 13, 16 13 C18.5 13, 20 15, 20 16 C20 15, 21.5 13, 24 13 C30 13, 30 22, 20 29 Z" fill="#FF5D73"/>`,
  estrellas: `<polygon points="20,8 23,16 31,16 25,21 27,29 20,24 13,29 15,21 9,16 17,16" fill="#FFC93C" stroke="#D97706" stroke-width="1.2"/>`,
  confetti: `<rect x="10" y="12" width="5" height="3" transform="rotate(20 12 13)" fill="#EC4899"/><rect x="24" y="11" width="5" height="3" transform="rotate(-25 26 12)" fill="#38BDF8"/><rect x="14" y="24" width="5" height="3" transform="rotate(-15 16 25)" fill="#84CC16"/><rect x="24" y="24" width="5" height="3" transform="rotate(30 26 25)" fill="#FFC93C"/>`,
  burbujas: `<circle cx="15" cy="23" r="5" fill="none" stroke="#38BDF8" stroke-width="2"/><circle cx="25" cy="15" r="4" fill="none" stroke="#7DD3FC" stroke-width="2"/><circle cx="25" cy="26" r="2.5" fill="none" stroke="#38BDF8" stroke-width="1.8"/>`,
  estela: `<path d="M8 26 Q20 14 32 16" stroke="#FFC93C" stroke-width="4" stroke-linecap="round" fill="none" opacity="0.8"/><circle cx="31" cy="16" r="4" fill="#FFF3B0"/>`,
  ninguno: `<circle cx="20" cy="20" r="9" fill="none" stroke="#94A3B8" stroke-width="2"/><line x1="14" y1="26" x2="26" y2="14" stroke="#94A3B8" stroke-width="2"/>`,
};

const SOUND_THUMBS: Record<string, string> = {
  cristal: `<polygon points="20,7 29,20 20,33 11,20" fill="#67E8F9" stroke="#0E7490" stroke-width="1.4"/>
    <path d="M20 7 V33 M11 20 H29" stroke="#CFFAFE" stroke-width="1.2" opacity="0.8"/>
    <circle cx="29" cy="11" r="2" fill="#FFC93C"/>`,
  arcade: `<rect x="9" y="16" width="5" height="8" fill="#7B5CFF"/>
    <polygon points="14,16 21,10 21,30 14,24" fill="#5E41E6"/>
    <path d="M24 14 H28 V20 H32 V26" stroke="#FF6B57" stroke-width="2.5" fill="none" stroke-linecap="square"/>`,
  suave: `<path d="M8 21 Q14 11 20 21 T32 21" stroke="#3FBF72" stroke-width="2.8" fill="none" stroke-linecap="round"/>
    <circle cx="24" cy="12" r="3" fill="#FFC93C"/>
    <path d="M26.5 12 V7" stroke="#1E5C57" stroke-width="1.8" stroke-linecap="round"/>`,
  cartoon: `<path d="M12 24 C12 16, 20 16, 20 24 C20 14, 28 14, 28 24" stroke="#EC4899" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <circle cx="15" cy="12" r="2.4" fill="#FFC93C"/>
    <circle cx="26" cy="11" r="3" fill="#38BDF8"/>`,
};

export function renderCosmeticThumbSvg(item: CosmeticItem): string {
  let inner = '';

  switch (item.category) {
    case 'color': {
      const c = SNAKE_COLORS[item.id] ?? SNAKE_COLORS['violeta']!;
      const fill = item.id === 'arcoiris' ? 'url(#cp-rainbow)' : c.body;
      inner = `<defs><linearGradient id="cp-rainbow" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#FF5148"/><stop offset="50%" stop-color="#FFC93C"/><stop offset="100%" stop-color="#38BDF8"/>
        </linearGradient></defs>
        <circle cx="20" cy="20" r="12" fill="${fill}" ${item.id === 'neon' ? 'stroke="#67E8F9" stroke-width="2.5"' : ''}/>
        <circle cx="16" cy="18" r="2.6" fill="#FFF"/><circle cx="16.5" cy="18" r="1.3" fill="#1B1340"/>
        <circle cx="24" cy="18" r="2.6" fill="#FFF"/><circle cx="24.5" cy="18" r="1.3" fill="#1B1340"/>
        <path d="M17 23 Q20 25.5 23 23" stroke="#1B1340" stroke-width="1.5" fill="none" stroke-linecap="round"/>`;
      break;
    }

    case 'pattern': {
      let overlay = '';
      if (item.id === 'rayas') {
        overlay = `<path d="M13 12 V28 M20 12 V28 M27 12 V28" stroke="#A794FF" stroke-width="3"/>`;
      } else if (item.id === 'lunares') {
        overlay = `<circle cx="14" cy="18" r="2.5" fill="#FFC93C"/><circle cx="21" cy="23" r="2.5" fill="#FF9FB8"/><circle cx="27" cy="17" r="2.2" fill="#98F5D4"/>`;
      } else if (item.id === 'escamas') {
        overlay = `<path d="M10 20 Q15 14 20 20 Q25 14 30 20" stroke="#A794FF" stroke-width="2" fill="none"/>`;
      } else if (item.id === 'degradado') {
        overlay = `<rect x="8" y="13" width="24" height="14" rx="7" fill="#FF6B57" opacity="0.55"/>`;
      } else if (item.id === 'camuflaje') {
        overlay = `<ellipse cx="15" cy="19" rx="4" ry="2.5" fill="#4ADE80"/><ellipse cx="25" cy="21" rx="4" ry="2.5" fill="#166534"/>`;
      }
      inner = `<rect x="7" y="13" width="26" height="14" rx="7" fill="#7B5CFF"/>
        ${overlay}
        <path d="M10 17 H30" stroke="#FFF" stroke-width="2.2" stroke-linecap="round" opacity="0.45"/>`;
      break;
    }

    case 'head': {
      let ears = '';
      if (item.id === 'gatito') {
        ears = `<polygon points="10,16 12,7 18,13" fill="#7B5CFF"/><polygon points="30,16 28,7 22,13" fill="#7B5CFF"/>
          <polygon points="11.5,14.5 12.8,9 16.5,13" fill="#FF9FB8"/><polygon points="28.5,14.5 27.2,9 23.5,13" fill="#FF9FB8"/>`;
      } else if (item.id === 'conejo') {
        ears = `<ellipse cx="15" cy="9" rx="3" ry="6.5" fill="#7B5CFF"/><ellipse cx="25" cy="9" rx="3" ry="6.5" fill="#7B5CFF"/>
          <ellipse cx="15" cy="9.5" rx="1.4" ry="4" fill="#A794FF"/><ellipse cx="25" cy="9.5" rx="1.4" ry="4" fill="#A794FF"/>`;
      } else if (item.id === 'rana') {
        ears = `<circle cx="14" cy="12" r="4.5" fill="#7B5CFF"/><circle cx="26" cy="12" r="4.5" fill="#7B5CFF"/>
          <circle cx="14" cy="12" r="2.6" fill="#FFF"/><circle cx="26" cy="12" r="2.6" fill="#FFF"/>
          <circle cx="14" cy="12" r="1.4" fill="#1B1340"/><circle cx="26" cy="12" r="1.4" fill="#1B1340"/>`;
      } else if (item.id === 'dragon') {
        ears = `<path d="M13 15 Q9 8 13 7 L17 13 Z" fill="#5E41E6"/><path d="M27 15 Q31 8 27 7 L23 13 Z" fill="#5E41E6"/>`;
      } else if (item.id === 'alien') {
        ears = `<line x1="20" y1="12" x2="20" y2="5" stroke="#7B5CFF" stroke-width="2.2"/><circle cx="20" cy="5" r="2.5" fill="#A794FF"/>`;
      }
      inner = `${ears}<circle cx="20" cy="22" r="10.5" fill="#7B5CFF"/>
        <circle cx="16.5" cy="21" r="2.3" fill="#FFF"/><circle cx="17" cy="21" r="1.2" fill="#1B1340"/>
        <circle cx="23.5" cy="21" r="2.3" fill="#FFF"/><circle cx="24" cy="21" r="1.2" fill="#1B1340"/>
        <path d="M17.5 25 Q20 27 22.5 25" stroke="#1B1340" stroke-width="1.4" fill="none" stroke-linecap="round"/>`;
      break;
    }

    case 'accessory': {
      let acc = '';
      if (item.id === 'gafas') {
        acc = `<rect x="11" y="17" width="8" height="5.5" rx="2" fill="#0C2423"/><rect x="21" y="17" width="8" height="5.5" rx="2" fill="#0C2423"/><line x1="19" y1="19" x2="21" y2="19" stroke="#0C2423" stroke-width="2"/>`;
      } else if (item.id === 'corona') {
        acc = `<polygon points="12,15 14,7 20,11 26,7 28,15" fill="#FFC93C" stroke="#D97706" stroke-width="1"/>`;
      } else if (item.id === 'gorro') {
        acc = `<polygon points="14,15 20,4 26,15" fill="#EC4899"/><circle cx="20" cy="4" r="2.2" fill="#FFC93C"/>`;
      } else if (item.id === 'lazo') {
        acc = `<circle cx="24" cy="12" r="3" fill="#F472B6"/><circle cx="29" cy="14" r="3" fill="#F472B6"/><circle cx="26.5" cy="13" r="1.6" fill="#DB2777"/>`;
      } else if (item.id === 'bigote') {
        acc = `<ellipse cx="17" cy="25" rx="3.5" ry="1.8" fill="#4B2E1E"/><ellipse cx="23" cy="25" rx="3.5" ry="1.8" fill="#4B2E1E"/>`;
      } else {
        acc = `<circle cx="20" cy="20" r="12" fill="none" stroke="#94A3B8" stroke-width="1.5" stroke-dasharray="3 2"/>`;
      }
      inner = `<circle cx="20" cy="22" r="10" fill="#7B5CFF"/>
        <circle cx="16.5" cy="20" r="2.2" fill="#FFF"/><circle cx="17" cy="20" r="1.1" fill="#1B1340"/>
        <circle cx="23.5" cy="20" r="2.2" fill="#FFF"/><circle cx="24" cy="20" r="1.1" fill="#1B1340"/>
        ${acc}`;
      break;
    }

    case 'eyes': {
      if (item.id === 'estrellas') {
        inner = `<polygon points="14,14 15.5,18 19,18 16,21 17,25 14,22.5 11,25 12,21 9,18 12.5,18" fill="#FFC93C"/>
          <polygon points="26,14 27.5,18 31,18 28,21 29,25 26,22.5 23,25 24,21 21,18 24.5,18" fill="#FFC93C"/>`;
      } else if (item.id === 'carinosos') {
        inner = `<path d="M11 21 Q14.5 16 18 21" stroke="#7B5CFF" stroke-width="2.6" fill="none" stroke-linecap="round"/>
          <path d="M22 21 Q25.5 16 29 21" stroke="#7B5CFF" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
      } else if (item.id === 'dormilones') {
        inner = `<circle cx="14" cy="20" r="4.5" fill="#E2E8F0"/><line x1="10" y1="20" x2="18" y2="20" stroke="#1B1340" stroke-width="2.2"/>
          <circle cx="26" cy="20" r="4.5" fill="#E2E8F0"/><line x1="22" y1="20" x2="30" y2="20" stroke="#1B1340" stroke-width="2.2"/>`;
      } else if (item.id === 'enfadados') {
        inner = `<circle cx="14" cy="21" r="4.5" fill="#FFF" stroke="#1B1340" stroke-width="1.2"/><circle cx="14.5" cy="21" r="2.2" fill="#1B1340"/>
          <circle cx="26" cy="21" r="4.5" fill="#FFF" stroke="#1B1340" stroke-width="1.2"/><circle cx="25.5" cy="21" r="2.2" fill="#1B1340"/>
          <line x1="10" y1="15" x2="18" y2="18" stroke="#1B1340" stroke-width="2.2" stroke-linecap="round"/>
          <line x1="30" y1="15" x2="22" y2="18" stroke="#1B1340" stroke-width="2.2" stroke-linecap="round"/>`;
      } else {
        const r = item.id === 'grandes' ? 5.6 : 4.2;
        inner = `<circle cx="14" cy="20" r="${r}" fill="#FFF" stroke="#1B1340" stroke-width="1.2"/><circle cx="14.6" cy="20" r="${r * 0.52}" fill="#1B1340"/><circle cx="15.8" cy="18.6" r="1.2" fill="#FFF"/>
          <circle cx="26" cy="20" r="${r}" fill="#FFF" stroke="#1B1340" stroke-width="1.2"/><circle cx="26.6" cy="20" r="${r * 0.52}" fill="#1B1340"/><circle cx="27.8" cy="18.6" r="1.2" fill="#FFF"/>`;
      }
      break;
    }

    case 'fruit':
      inner = FRUIT_THUMBS[item.id] ?? FRUIT_THUMBS['manzana']!;
      break;

    case 'bonusFruit':
      inner = BONUS_FRUIT_THUMBS[item.id] ?? BONUS_FRUIT_THUMBS['estrella']!;
      break;

    case 'environment': {
      const t = THEMES[item.id as keyof typeof THEMES] ?? THEMES.laguna;
      inner = `<clipPath id="env-c-${item.id}"><rect x="6" y="6" width="28" height="28" rx="7"/></clipPath>
        <g clip-path="url(#env-c-${item.id})">
          <rect x="6" y="6" width="14" height="14" fill="${t.boardLight}"/>
          <rect x="20" y="6" width="14" height="14" fill="${t.boardDark}"/>
          <rect x="6" y="20" width="14" height="14" fill="${t.boardDark}"/>
          <rect x="20" y="20" width="14" height="14" fill="${t.boardLight}"/>
        </g>
        <rect x="6" y="6" width="28" height="28" rx="7" fill="none" stroke="rgba(12,36,35,0.22)" stroke-width="1.5"/>`;
      break;
    }

    case 'effect':
      inner = EFFECT_THUMBS[item.id] ?? EFFECT_THUMBS['chispas']!;
      break;

    case 'sound':
      inner = SOUND_THUMBS[item.id] ?? SOUND_THUMBS['cristal']!;
      break;
  }

  return `<svg class="cosmetic-thumb" viewBox="0 0 40 40" width="38" height="38" aria-hidden="true">${inner}</svg>`;
}
