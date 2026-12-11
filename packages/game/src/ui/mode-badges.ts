import { type GameModeId } from '../game/types';

interface BadgeSpec {
  readonly bgTop: string;
  readonly bgBot: string;
  readonly costume: string;
  readonly prop: string;
  readonly boardA: string;
  readonly boardB: string;
  readonly previewExtra: string;
}

const SPECS: Record<GameModeId, BadgeSpec> = {
  clasico: {
    bgTop: '#D4F7E6',
    bgBot: '#9DE6C5',
    costume: '',
    prop: `<circle cx="38" cy="14" r="7" fill="#FF5148" stroke="#991B1B" stroke-width="1.5"/>
      <ellipse cx="41" cy="6" rx="4" ry="2" transform="rotate(-25 41 6)" fill="#3FBF72"/>`,
    boardA: '#B8ECD4',
    boardB: '#A6E0C8',
    previewExtra: `<circle cx="102" cy="45" r="7.5" fill="#FF5148" stroke="#991B1B" stroke-width="1.5"/>`,
  },
  sin_paredes: {
    bgTop: '#D8F5FC',
    bgBot: '#99E3F5',
    costume: `<rect x="11" y="27" width="8" height="6" rx="2" fill="#0C2423"/>
      <rect x="21" y="27" width="8" height="6" rx="2" fill="#0C2423"/>
      <line x1="19" y1="29" x2="21" y2="29" stroke="#0C2423" stroke-width="2"/>`,
    prop: `<path d="M30 18 Q36 8 44 14 Q40 20 32 19 Z" fill="#0EA5E9" stroke="#0369A1" stroke-width="1.4"/>`,
    boardA: '#F6E2B3',
    boardB: '#EFD59C',
    previewExtra: `<path d="M12 45 H0 M132 45 H118" stroke="#0EA5E9" stroke-width="4" stroke-dasharray="4 3"/>
      <circle cx="102" cy="45" r="7" fill="#FF5148"/>`,
  },
  ladrillos: {
    bgTop: '#F7E7D5',
    bgBot: '#E6C6A3',
    costume: `<path d="M9 24 C9 16, 31 16, 31 24 Z" fill="#FF8A3D" stroke="#9A3412" stroke-width="1.2"/>`,
    prop: `<rect x="31" y="7" width="15" height="10" rx="2" fill="#C2410C" stroke="#7C2D12" stroke-width="1.4"/>
      <line x1="31" y1="12" x2="46" y2="12" stroke="#FED7AA" stroke-width="1"/>`,
    boardA: '#E7D8C9',
    boardB: '#D9C6B4',
    previewExtra: `<rect x="74" y="14" width="16" height="16" rx="3" fill="#B45309" stroke="#78350F" stroke-width="1.5"/>
      <rect x="74" y="60" width="16" height="16" rx="3" fill="#B45309" stroke="#78350F" stroke-width="1.5"/>
      <circle cx="106" cy="45" r="7" fill="#FF5148"/>`,
  },
  portales: {
    bgTop: '#DDE4FF',
    bgBot: '#B4C4FF',
    costume: `<circle cx="20" cy="31" r="13.5" fill="none" stroke="#FFFFFF" stroke-width="2.2" opacity="0.9"/>`,
    prop: `<circle cx="35" cy="14" r="6" fill="none" stroke="#38BDF8" stroke-width="2.8"/>
      <circle cx="42" cy="18" r="6" fill="none" stroke="#FB923C" stroke-width="2.8"/>`,
    boardA: '#1F2A52',
    boardB: '#25315F',
    previewExtra: `<circle cx="56" cy="45" r="8" fill="none" stroke="#38BDF8" stroke-width="3.5"/>
      <circle cx="106" cy="22" r="8" fill="none" stroke="#FB923C" stroke-width="3.5"/>
      <path d="M62 40 Q84 22 98 22" fill="none" stroke="#93C5FD" stroke-width="2" stroke-dasharray="4 3"/>`,
  },
  dos_bocas: {
    bgTop: '#FFE9C8',
    bgBot: '#FFCB8B',
    costume: `<circle cx="34" cy="34" r="8.5" fill="#2FC4B2"/>
      <circle cx="32" cy="32" r="2.2" fill="#FFF"/>
      <circle cx="37" cy="32" r="2.2" fill="#FFF"/>
      <circle cx="32" cy="32" r="1.1" fill="#0C2423"/>
      <circle cx="37" cy="32" r="1.1" fill="#0C2423"/>`,
    prop: `<path d="M31 12 H43 M39 8 L43 12 L39 16 M43 19 H31 M35 15 L31 19 L35 23" fill="none" stroke="#0C2423" stroke-width="2" stroke-linecap="round"/>`,
    boardA: '#FFD9A8',
    boardB: '#FFCB93',
    previewExtra: `<circle cx="24" cy="45" r="8" fill="#2FC4B2"/>
      <circle cx="23" cy="43" r="2" fill="#FFF"/><circle cx="23" cy="43" r="1" fill="#0C2423"/>
      <path d="M52 24 H80 M76 20 L80 24 L76 28" stroke="#0C2423" stroke-width="2" fill="none"/>`,
  },
  banquete: {
    bgTop: '#FFF0EA',
    bgBot: '#FFD4C4',
    costume: `<path d="M12 23 C9 14, 31 14, 28 23 Z" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.2"/>`,
    prop: `<circle cx="33" cy="14" r="4.5" fill="#FF5148"/>
      <circle cx="42" cy="12" r="4.2" fill="#8B5CF6"/>
      <circle cx="38" cy="19" r="4.2" fill="#FACC15"/>`,
    boardA: '#C4EC8C',
    boardB: '#B6E37C',
    previewExtra: `<circle cx="88" cy="22" r="6" fill="#FF5148"/>
      <circle cx="106" cy="46" r="6" fill="#FB923C"/>
      <circle cx="76" cy="68" r="6" fill="#E11D48"/>`,
  },
  fruta_maldita: {
    bgTop: '#E9DCFA',
    bgBot: '#C9AEF0',
    costume: `<polygon points="10,23 20,8 30,23" fill="#4B2E83" stroke="#2E1065" stroke-width="1.2"/>
      <rect x="8" y="21" width="24" height="4" rx="2" fill="#4B2E83"/>`,
    prop: `<circle cx="38" cy="15" r="7" fill="#5B2A86" stroke="#2E1065" stroke-width="1.3"/>
      <circle cx="38" cy="15" r="3" fill="#7ED957"/>`,
    boardA: '#3B2A4D',
    boardB: '#43315A',
    previewExtra: `<circle cx="96" cy="26" r="7" fill="#5B2A86" stroke="#1E1B4B" stroke-width="1.5"/>
      <circle cx="96" cy="26" r="3" fill="#7ED957"/>
      <circle cx="104" cy="62" r="7" fill="#FF5148"/>`,
  },
  cueva: {
    bgTop: '#DCE3EE',
    bgBot: '#B4C1D4',
    costume: `<path d="M9 24 C9 15, 31 15, 31 24 Z" fill="#FFC93C" stroke="#B45309" stroke-width="1.2"/>
      <circle cx="20" cy="19" r="3" fill="#FEF08A" stroke="#78350F" stroke-width="1"/>`,
    prop: `<polygon points="38,6 45,16 38,23 31,16" fill="#38BDF8" stroke="#0369A1" stroke-width="1.4"/>`,
    boardA: '#1E2430',
    boardB: '#232A38',
    previewExtra: `<circle cx="62" cy="45" r="30" fill="#FEF08A" opacity="0.24"/>
      <circle cx="80" cy="45" r="6" fill="#FF5148"/>`,
  },
  almacen: {
    bgTop: '#F3DFBE',
    bgBot: '#DFBE8C',
    costume: `<path d="M10 24 C10 17, 30 17, 30 24 Z" fill="#E5483A"/>
      <rect x="18" y="21" width="12" height="3" rx="1.5" fill="#991B1B"/>`,
    prop: `<rect x="31" y="7" width="14" height="14" rx="2.5" fill="#D97706" stroke="#78350F" stroke-width="1.4"/>
      <path d="M33 9 L43 19 M43 9 L33 19" stroke="#78350F" stroke-width="1.4"/>`,
    boardA: '#E7C99A',
    boardB: '#DDBB88',
    previewExtra: `<rect x="70" y="37" width="16" height="16" rx="3" fill="#D97706" stroke="#78350F" stroke-width="1.5"/>
      <circle cx="106" cy="45" r="8" fill="none" stroke="#FFC93C" stroke-width="3"/>`,
  },
  mariposas: {
    bgTop: '#E4FAD5',
    bgBot: '#BDEEA0',
    costume: `<ellipse cx="20" cy="21" rx="14" ry="3.5" fill="#E8C468" stroke="#A16207" stroke-width="1"/>
      <path d="M13 20 C13 14, 27 14, 27 20 Z" fill="#E8C468"/>`,
    prop: `<ellipse cx="34" cy="13" rx="5" ry="6" fill="#F59E0B"/>
      <ellipse cx="42" cy="13" rx="5" ry="6" fill="#FBBF24"/>
      <rect x="37" y="9" width="2" height="11" rx="1" fill="#3F2E21"/>`,
    boardA: '#D8F5C2',
    boardB: '#CBEFB1',
    previewExtra: `<path d="M84 62 Q94 34 106 32" fill="none" stroke="#F59E0B" stroke-width="2" stroke-dasharray="3 3"/>
      <circle cx="106" cy="30" r="6.5" fill="#FF5148"/>`,
  },
  fantasma: {
    bgTop: '#E7E2F5',
    bgBot: '#C7BEE6',
    costume: `<path d="M8 38 V26 C8 16, 32 16, 32 26 V38 L27 35 L23 38 L20 35 L16 38 L12 35 Z" fill="#FFFFFF" opacity="0.82"/>`,
    prop: `<rect x="33" y="8" width="11" height="13" rx="3" fill="#FEF08A" stroke="#6D28D9" stroke-width="1.4"/>`,
    boardA: '#5A4B6B',
    boardB: '#625277',
    previewExtra: `<path d="M36 66 H84 V28 H56 V45" fill="none" stroke="#A794FF" stroke-width="11" stroke-linecap="round" opacity="0.48"/>
      <circle cx="104" cy="30" r="7" fill="#FF5148"/>`,
  },
  llaves: {
    bgTop: '#FAECD0',
    bgBot: '#ECCD91',
    costume: `<path d="M8 24 L20 14 L32 24 Z" fill="#1E293B"/>
      <circle cx="20" cy="20" r="2" fill="#FFC93C"/>`,
    prop: `<circle cx="34" cy="13" r="4.5" fill="none" stroke="#F59E0B" stroke-width="2.6"/>
      <path d="M38 13 H46 M43 13 V17" stroke="#F59E0B" stroke-width="2.6" stroke-linecap="round"/>`,
    boardA: '#E9C98B',
    boardB: '#DDB874',
    previewExtra: `<circle cx="76" cy="45" r="5" fill="none" stroke="#FFC93C" stroke-width="2.6"/>
      <rect x="98" y="38" width="16" height="14" rx="3" fill="#92400E" stroke="#FFC93C" stroke-width="1.5"/>`,
  },
  estatuas: {
    bgTop: '#F6F3EE',
    bgBot: '#DFD8CC',
    costume: `<ellipse cx="22" cy="20" rx="10" ry="4.5" transform="rotate(-12 22 20)" fill="#C0392B"/>`,
    prop: `<rect x="32" y="8" width="12" height="13" rx="2" fill="#9CA3AF" stroke="#4B5563" stroke-width="1.4"/>`,
    boardA: '#EEE9E1',
    boardB: '#E3DDD3',
    previewExtra: `<rect x="74" y="20" width="16" height="16" rx="4" fill="#9CA3AF" stroke="#4B5563" stroke-width="1.5"/>
      <circle cx="104" cy="58" r="7" fill="#FF5148"/>`,
  },
  contrarreloj: {
    bgTop: '#FFE4DC',
    bgBot: '#FFB9A6',
    costume: `<rect x="9" y="21" width="22" height="4.5" rx="2" fill="#FF6B57"/>`,
    prop: `<circle cx="38" cy="15" r="7" fill="#FFFFFF" stroke="#DC2626" stroke-width="1.8"/>
      <path d="M38 15 V11 M38 15 L41 16" stroke="#DC2626" stroke-width="1.6" stroke-linecap="round"/>`,
    boardA: '#E7A98B',
    boardB: '#DE9A7B',
    previewExtra: `<circle cx="104" cy="26" r="8" fill="#FFF" stroke="#DC2626" stroke-width="2"/>
      <path d="M104 26 V21 M104 26 L108 27" stroke="#DC2626" stroke-width="1.6"/>
      <circle cx="96" cy="60" r="7" fill="#FF5148"/>`,
  },
  zen: {
    bgTop: '#F8F2E6',
    bgBot: '#E6DBC3',
    costume: `<ellipse cx="20" cy="19" rx="5" ry="3.5" fill="#FFB7D5" stroke="#DB2777" stroke-width="1"/>`,
    prop: `<ellipse cx="38" cy="19" rx="7" ry="3" fill="#9CA3AF"/>
      <ellipse cx="38" cy="14.5" rx="5.5" ry="2.6" fill="#CBD5E1"/>
      <ellipse cx="38" cy="10.5" rx="3.8" ry="2.2" fill="#E2E8F0"/>`,
    boardA: '#EFE6D2',
    boardB: '#E6DBC3',
    previewExtra: `<path d="M16 74 H116 M16 16 H116" stroke="rgba(12,36,35,0.1)" stroke-width="2"/>
      <circle cx="102" cy="45" r="7" fill="#FF5148"/>`,
  },
  caos: {
    bgTop: '#FFE3F1',
    bgBot: '#FFB8DC',
    costume: `<polygon points="12,22 20,7 28,22" fill="#EC4899"/>
      <circle cx="20" cy="7" r="2.8" fill="#FFC93C"/>`,
    prop: `<rect x="31" y="7" width="14" height="14" rx="3" fill="#FFFFFF" stroke="#9D174D" stroke-width="1.5"/>
      <circle cx="35" cy="11" r="1.3" fill="#EC4899"/>
      <circle cx="41" cy="17" r="1.3" fill="#8B5CF6"/>
      <circle cx="38" cy="14" r="1.3" fill="#F59E0B"/>`,
    boardA: '#FFE3F1',
    boardB: '#FFD1E8',
    previewExtra: `<circle cx="52" cy="24" r="6" fill="none" stroke="#38BDF8" stroke-width="2.5"/>
      <rect x="82" y="56" width="14" height="14" rx="3" fill="#B45309"/>
      <circle cx="106" cy="30" r="7" fill="#FF5148"/>`,
  },
  bombas: {
    bgTop: '#FFE1DD',
    bgBot: '#FCA5A5',
    costume: `<path d="M9 24 C9 15, 31 15, 31 24 Z" fill="#475569" stroke="#1E293B" stroke-width="1.2"/>
      <rect x="12" y="20" width="16" height="4.5" rx="2" fill="#FF6B57"/>`,
    prop: `<circle cx="38" cy="17" r="7" fill="#1E293B" stroke="#0F172A" stroke-width="1.3"/>
      <path d="M40 10 L44 6" stroke="#D97706" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="45" cy="5.5" r="2.6" fill="#FFC93C"/>
      <circle cx="45" cy="5.5" r="1.2" fill="#FF5148"/>`,
    boardA: '#3A2A2F',
    boardB: '#463339',
    previewExtra: `<circle cx="96" cy="45" r="13" fill="rgba(255,81,72,0.22)" stroke="#FF5148" stroke-width="1.5" stroke-dasharray="3 2"/>
      <circle cx="96" cy="45" r="7.5" fill="#1E293B" stroke="#0F172A" stroke-width="1.4"/>
      <circle cx="102" cy="37" r="2.5" fill="#FFC93C"/>
      <circle cx="106" cy="18" r="6" fill="#FF5148"/>`,
  },
  imanes: {
    bgTop: '#E0F2FE',
    bgBot: '#BAE6FD',
    costume: `<path d="M12 24 V16 C12 10, 28 10, 28 16 V24" fill="none" stroke="#EF4444" stroke-width="3.5" stroke-linecap="round"/>
      <rect x="10.2" y="22" width="3.6" height="3.5" rx="1" fill="#E2E8F0"/>
      <rect x="26.2" y="22" width="3.6" height="3.5" rx="1" fill="#38BDF8"/>`,
    prop: `<path d="M33 10 Q38 6 43 10 M35 14 Q38 11 41 14" fill="none" stroke="#0284C7" stroke-width="2" stroke-linecap="round"/>
      <circle cx="38" cy="19" r="5.2" fill="#FF5148" stroke="#991B1B" stroke-width="1.2"/>`,
    boardA: '#1F2A52',
    boardB: '#263464',
    previewExtra: `<path d="M84 45 Q72 34 62 45 M90 45 Q72 26 58 45" fill="none" stroke="#38BDF8" stroke-width="1.8" stroke-dasharray="3 2"/>
      <circle cx="102" cy="45" r="7.5" fill="#FF5148" stroke="#991B1B" stroke-width="1.4"/>`,
  },
  fruta_magica: {
    bgTop: '#EDE9FE',
    bgBot: '#C4B5FD',
    costume: `<polygon points="10,24 20,7 30,24" fill="#312E81" stroke="#1E1B4B" stroke-width="1.2"/>
      <circle cx="20" cy="16" r="2" fill="#FFC93C"/>`,
    prop: `<circle cx="38" cy="16" r="7" fill="#8B5CF6" stroke="#4C1D95" stroke-width="1.4"/>
      <polygon points="38,11 39.5,14.5 43,15 40.3,17.3 41,21 38,19 35,21 35.7,17.3 33,15 36.5,14.5" fill="#FFC93C"/>`,
    boardA: '#1F2A52',
    boardB: '#283668',
    previewExtra: `<circle cx="96" cy="45" r="11" fill="rgba(167,139,250,0.28)"/>
      <circle cx="96" cy="45" r="7" fill="#8B5CF6" stroke="#FFC93C" stroke-width="1.6"/>
      <circle cx="84" cy="24" r="2.2" fill="#FFC93C"/>
      <circle cx="109" cy="64" r="2" fill="#67E8F9"/>`,
  },
  hielo: {
    bgTop: '#E0F7FF',
    bgBot: '#BAE6FD',
    costume: `<circle cx="10" cy="28" r="4.5" fill="#38BDF8" stroke="#0284C7" stroke-width="1.2"/>
      <circle cx="30" cy="28" r="4.5" fill="#38BDF8" stroke="#0284C7" stroke-width="1.2"/>
      <path d="M11 24 C14 16, 26 16, 29 24" fill="none" stroke="#7DD3FC" stroke-width="2.6"/>`,
    prop: `<path d="M38 7 V23 M31 11 L45 19 M45 11 L31 19" stroke="#0284C7" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="38" cy="15" r="2.8" fill="#E0F2FE" stroke="#0284C7" stroke-width="1.2"/>`,
    boardA: '#EAF6FF',
    boardB: '#D6EEFF',
    previewExtra: `<path d="M98 28 V44 M91 32 L105 40 M105 32 L91 40" stroke="#0284C7" stroke-width="2.5" stroke-linecap="round"/>
      <circle cx="98" cy="36" r="3" fill="#E0F2FE" stroke="#0284C7" stroke-width="1.2"/>
      <circle cx="102" cy="66" r="7" fill="#FF5148"/>`,
  },
  dos_mundos: {
    bgTop: '#FEF3C7',
    bgBot: '#93C5FD',
    costume: `<circle cx="20" cy="18" r="5.5" fill="#FACC15" stroke="#B45309" stroke-width="1.2"/>
      <path d="M20 12.5 A5.5 5.5 0 0 1 20 23.5 Z" fill="#1E3A8A"/>`,
    prop: `<rect x="31" y="9" width="7" height="7" rx="1.8" fill="#F59E0B" stroke="#78350F" stroke-width="1.2"/>
      <rect x="40" y="15" width="7" height="7" rx="1.8" fill="#1E3A8A" stroke="#0F172A" stroke-width="1.2" opacity="0.5"/>`,
    boardA: '#1F2A52',
    boardB: '#283668',
    previewExtra: `<rect x="74" y="18" width="16" height="16" rx="3" fill="#F59E0B" stroke="#78350F" stroke-width="1.4"/>
      <rect x="74" y="56" width="16" height="16" rx="3" fill="none" stroke="#60A5FA" stroke-width="1.6" stroke-dasharray="3 2"/>
      <circle cx="106" cy="45" r="7" fill="#FF5148"/>`,
  },
  sol_y_luna: {
    bgTop: '#FFF3B0',
    bgBot: '#C4B5FD',
    costume: `<polygon points="10,24 14,13 20,19 26,13 30,24" fill="#FFC93C" stroke="#B45309" stroke-width="1.2"/>`,
    prop: `<circle cx="34" cy="14" r="5" fill="#FFC93C" stroke="#B45309" stroke-width="1.2"/>
      <path d="M44 10 A5 5 0 1 0 44 18 A3.8 3.8 0 1 1 44 10 Z" fill="#6366F1"/>`,
    boardA: '#1F2A52',
    boardB: '#25315F',
    previewExtra: `<path d="M108 45 H74" stroke="#93C5FD" stroke-width="10" stroke-linecap="round"/>
      <circle cx="70" cy="45" r="7" fill="#6366F1"/>
      <circle cx="88" cy="22" r="6.5" fill="#FF5148"/>`,
  },
};

export function renderModeBadgeSvg(id: GameModeId, size = 44): string {
  const s = SPECS[id];
  return `<svg viewBox="0 0 52 52" width="${size}" height="${size}" aria-hidden="true">
    <defs>
      <linearGradient id="mb-${id}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${s.bgTop}"/>
        <stop offset="100%" stop-color="${s.bgBot}"/>
      </linearGradient>
    </defs>
    <rect width="52" height="52" rx="14" fill="url(#mb-${id})"/>
    <circle cx="20" cy="32" r="11" fill="#7B5CFF"/>
    <circle cx="16" cy="30" r="2.8" fill="#FFFFFF"/><circle cx="16.5" cy="30" r="1.5" fill="#1B1340"/>
    <circle cx="24" cy="30" r="2.8" fill="#FFFFFF"/><circle cx="24.5" cy="30" r="1.5" fill="#1B1340"/>
    <ellipse cx="13" cy="34" rx="2.2" ry="1.3" fill="#FF9FB8"/>
    <ellipse cx="27" cy="34" rx="2.2" ry="1.3" fill="#FF9FB8"/>
    <path d="M17 36 Q20 38.5 23 36" stroke="#1B1340" stroke-width="1.4" fill="none" stroke-linecap="round"/>
    ${s.costume}
    ${s.prop}
  </svg>`;
}

export function renderModePreviewBoardSvg(id: GameModeId): string {
  const s = SPECS[id];
  const cells: string[] = [];
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 7; c++) {
      cells.push(
        `<rect x="${c * 18}" y="${r * 18}" width="18" height="18" fill="${(r + c) % 2 === 0 ? s.boardA : s.boardB}"/>`,
      );
    }
  }
  const showDefaultSnake = id !== 'fantasma';
  const snakePath = showDefaultSnake
    ? `<path d="M18 45 H52" stroke="#7B5CFF" stroke-width="11" stroke-linecap="round"/>
       <circle cx="56" cy="45" r="7.5" fill="#7B5CFF"/>
       <circle cx="58" cy="42" r="2.1" fill="#FFF"/><circle cx="58.5" cy="42" r="1.1" fill="#1B1340"/>
       <circle cx="58" cy="48" r="2.1" fill="#FFF"/><circle cx="58.5" cy="48" r="1.1" fill="#1B1340"/>`
    : '';
  return `<svg class="mode-preview-board" viewBox="0 0 126 90" width="126" height="90" aria-hidden="true">
    <clipPath id="mp-clip-${id}"><rect width="126" height="90" rx="10"/></clipPath>
    <g clip-path="url(#mp-clip-${id})">
      ${cells.join('')}
      ${s.previewExtra}
      ${snakePath}
    </g>
  </svg>`;
}
