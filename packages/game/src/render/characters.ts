import { type ThemeId } from './themes';

const CHARACTER_SVG: Record<ThemeId, string> = {
  laguna: `<svg class="ambient-char ambient-butterfly" viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
    <ellipse cx="24" cy="30" rx="14" ry="10" fill="#3FBF72" />
    <circle cx="17" cy="20" r="6" fill="#3FBF72" />
    <circle cx="31" cy="20" r="6" fill="#3FBF72" />
    <circle cx="17" cy="20" r="3.2" fill="#FFFFFF" />
    <circle cx="31" cy="20" r="3.2" fill="#FFFFFF" />
    <circle class="char-pupil" cx="17" cy="20" r="1.6" fill="#0C2423" />
    <circle class="char-pupil" cx="31" cy="20" r="1.6" fill="#0C2423" />
    <path d="M18 32 Q24 36 30 32" stroke="#0C2423" stroke-width="2" fill="none" stroke-linecap="round" />
  </svg>`,

  pradera: `<svg class="ambient-char ambient-butterfly" viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
    <g class="wing-left">
      <ellipse cx="15" cy="18" rx="9" ry="11" fill="#f59e0b" />
      <ellipse cx="16" cy="31" rx="6" ry="7" fill="#fbbf24" />
    </g>
    <g class="wing-right">
      <ellipse cx="33" cy="18" rx="9" ry="11" fill="#f59e0b" />
      <ellipse cx="32" cy="31" rx="6" ry="7" fill="#fbbf24" />
    </g>
    <rect x="22" y="13" width="4" height="22" rx="2" fill="#3f2e21" />
    <path d="M23 14 Q19 8 16 9 M25 14 Q29 8 32 9" stroke="#3f2e21" stroke-width="1.8" fill="none" stroke-linecap="round" />
  </svg>`,

  noche: `<svg class="ambient-char ambient-owl" viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
    <ellipse cx="24" cy="27" rx="13" ry="15" fill="#64748b" />
    <ellipse cx="24" cy="31" rx="8" ry="9" fill="#cbd5e1" />
    <circle cx="19" cy="20" r="4.5" fill="#ffffff" />
    <circle cx="29" cy="20" r="4.5" fill="#ffffff" />
    <circle class="char-pupil" cx="19" cy="20" r="2.2" fill="#0f172a" />
    <circle class="char-pupil" cx="29" cy="20" r="2.2" fill="#0f172a" />
    <polygon points="24,22 21.5,26 26.5,26" fill="#facc15" />
  </svg>`,

  desierto: `<svg class="ambient-char ambient-cactus" viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
    <rect x="19" y="10" width="10" height="30" rx="5" fill="#15803d" />
    <path d="M19 25 H13 a3 3 0 0 1 -3 -3 V17 a3 3 0 0 1 6 0 V21 H19 Z" fill="#15803d" />
    <path d="M29 22 H35 a3 3 0 0 0 3 -3 V14 a3 3 0 0 0 -6 0 V18 H29 Z" fill="#15803d" />
    <circle class="char-pupil" cx="22" cy="18" r="1.5" fill="#052e16" />
    <circle class="char-pupil" cx="26" cy="18" r="1.5" fill="#052e16" />
    <path d="M22 22 Q24 24 26 22" stroke="#052e16" stroke-width="1.5" fill="none" stroke-linecap="round" />
  </svg>`,

  nieve: `<svg class="ambient-char" viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
    <circle cx="24" cy="31" r="11" fill="#FFFFFF" stroke="#BAE6FD" stroke-width="2" />
    <circle cx="24" cy="17" r="7.5" fill="#FFFFFF" stroke="#BAE6FD" stroke-width="2" />
    <circle cx="21.5" cy="16" r="1.5" fill="#0C2423" />
    <circle cx="26.5" cy="16" r="1.5" fill="#0C2423" />
    <polygon points="24,17.5 29,19 24,20.5" fill="#F97316" />
  </svg>`,

  playa: `<svg class="ambient-char" viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
    <ellipse cx="24" cy="28" rx="11" ry="7" fill="#FF6B57" />
    <circle cx="20" cy="20" r="2.2" fill="#FFFFFF" />
    <circle cx="28" cy="20" r="2.2" fill="#FFFFFF" />
    <circle cx="20" cy="20" r="1.1" fill="#0C2423" />
    <circle cx="28" cy="20" r="1.1" fill="#0C2423" />
  </svg>`,

  otono: `<svg class="ambient-char" viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
    <ellipse cx="24" cy="28" rx="10" ry="12" fill="#C75B2A" />
    <polygon points="16,20 13,12 21,17" fill="#C75B2A" />
    <polygon points="32,20 35,12 27,17" fill="#C75B2A" />
    <circle cx="20" cy="26" r="1.6" fill="#0C2423" />
    <circle cx="28" cy="26" r="1.6" fill="#0C2423" />
  </svg>`,

  volcan: `<svg class="ambient-char" viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
    <polygon points="10,40 19,16 29,16 38,40" fill="#57534E" />
    <polygon points="19,16 24,22 29,16" fill="#FF7A3D" />
    <circle cx="24" cy="10" r="2.5" fill="#FFC93C" />
  </svg>`,

  retro: `<svg class="ambient-char" viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
    <rect x="12" y="16" width="24" height="16" fill="#1E2D16" />
    <rect x="18" y="20" width="4" height="4" fill="#C5D89D" />
    <rect x="26" y="20" width="4" height="4" fill="#C5D89D" />
  </svg>`,

  alto_contraste: `<svg class="ambient-char" viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
    <circle cx="24" cy="24" r="14" fill="#00E5FF" stroke="#FFFFFF" stroke-width="2" />
    <circle cx="19" cy="22" r="2.5" fill="#0B0F19" />
    <circle cx="29" cy="22" r="2.5" fill="#0B0F19" />
  </svg>`,
};

export function getAmbientCharacterSvg(theme: ThemeId): string {
  return CHARACTER_SVG[theme];
}
