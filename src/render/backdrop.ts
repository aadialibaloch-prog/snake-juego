/**
 * Section 4.7: Sunrise SVG backdrop for the start card, with Chispa peeking over the hill.
 */
export function getSunriseBackdropSvg(): string {
  return `<svg class="start-backdrop" viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="sunrise-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#C9F2FF"/>
        <stop offset="100%" stop-color="#FFF6D6"/>
      </linearGradient>
    </defs>
    <rect width="400" height="260" fill="url(#sunrise-sky)"/>
    <circle cx="290" cy="86" r="40" fill="#FFC93C" opacity="0.9"/>
    <path d="M0 190 Q110 135 230 185 T400 175 V260 H0 Z" fill="#7ED6A8"/>
    <path d="M0 210 Q140 165 280 205 T400 195 V260 H0 Z" fill="#4FBF93"/>
    <g transform="translate(88, 152)">
      <circle cx="0" cy="0" r="24" fill="#7B5CFF"/>
      <circle cx="-8" cy="-6" r="6" fill="#FFFFFF"/>
      <circle cx="-7" cy="-6" r="3" fill="#1B1340"/>
      <circle cx="8" cy="-6" r="6" fill="#FFFFFF"/>
      <circle cx="9" cy="-6" r="3" fill="#1B1340"/>
      <ellipse cx="-13" cy="2" rx="4" ry="2.2" fill="#FF9FB8" opacity="0.8"/>
      <ellipse cx="13" cy="2" rx="4" ry="2.2" fill="#FF9FB8" opacity="0.8"/>
      <path d="M-5 4 Q0 9 5 4" stroke="#1B1340" stroke-width="2" fill="none" stroke-linecap="round"/>
    </g>
  </svg>`;
}
