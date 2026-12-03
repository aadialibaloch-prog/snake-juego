/**
 * Sunrise SVG backdrop matching the reference start scene (3 rolling hills, sun, Chispa peeking).
 */
export function getSunriseBackdropSvg(): string {
  return `<svg class="start-backdrop" viewBox="0 0 400 225" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="sunrise-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#C9F2FF"/>
        <stop offset="100%" stop-color="#FFF6D6"/>
      </linearGradient>
    </defs>
    <rect width="400" height="225" fill="url(#sunrise-sky)"/>
    <circle cx="200" cy="112" r="42" fill="#FFC93C" opacity="0.95"/>
    <path d="M0 128 Q115 95 235 135 T400 124 V225 H0 Z" fill="#8AE0B2"/>
    <path d="M0 162 Q145 128 285 162 T400 148 V225 H0 Z" fill="#63CF9D"/>
    <path d="M0 185 Q130 155 265 182 T400 170 V225 H0 Z" fill="#46B889"/>
    <g transform="translate(292, 118)">
      <path d="M-24 62 C-24 38, 0 38, 0 18" fill="none" stroke="#7B5CFF" stroke-width="26" stroke-linecap="round"/>
      <ellipse cx="0" cy="0" rx="28" ry="25" fill="#7B5CFF"/>
      <path d="M-4 -24 L4 -24 L2 -8 L-2 -8 Z" fill="rgba(255,255,255,0.35)"/>
      <circle cx="-10" cy="-4" r="6.2" fill="#FFFFFF"/>
      <circle cx="-9" cy="-4" r="3.2" fill="#1B1340"/>
      <circle cx="-7.5" cy="-5.5" r="1.1" fill="#FFFFFF"/>
      <circle cx="10" cy="-4" r="6.2" fill="#FFFFFF"/>
      <circle cx="11" cy="-4" r="3.2" fill="#1B1340"/>
      <circle cx="12.5" cy="-5.5" r="1.1" fill="#FFFFFF"/>
      <ellipse cx="-16" cy="4" rx="4.2" ry="2.4" fill="#FF9FB8" opacity="0.85"/>
      <ellipse cx="16" cy="4" rx="4.2" ry="2.4" fill="#FF9FB8" opacity="0.85"/>
      <circle cx="-2" cy="2" r="1" fill="#5E41E6"/>
      <circle cx="2" cy="2" r="1" fill="#5E41E6"/>
      <path d="M-5 6 Q-2.5 9 0 6 Q2.5 9 5 6" stroke="#1B1340" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      <path d="M0 8 V15 L-2.5 18 M0 15 L2.5 18" stroke="#FF5D73" stroke-width="2" fill="none" stroke-linecap="round"/>
    </g>
  </svg>`;
}
