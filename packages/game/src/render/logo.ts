import { BRAND_NAME } from '../platform/config';

/**
 * Hero game logo featuring Chispa coiled into a lively emblem alongside an apple.
 */
export function getChispaGameLogoSvg(): string {
  return `<div class="game-logo-lockup" aria-label="${BRAND_NAME}">
  <svg class="game-logo-emblem" viewBox="0 0 112 76" width="112" height="76" aria-hidden="true">
    <defs>
      <linearGradient id="chispa-logo-body" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#9B82FF" />
        <stop offset="55%" stop-color="#7B5CFF" />
        <stop offset="100%" stop-color="#583CE0" />
      </linearGradient>
      <linearGradient id="chispa-logo-apple" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#FF6259" />
        <stop offset="100%" stop-color="#D92638" />
      </linearGradient>
    </defs>
    <ellipse cx="52" cy="68" rx="34" ry="5.5" fill="rgba(12, 36, 35, 0.2)" />
    <!-- Glossy apple beside Chispa -->
    <g transform="translate(86, 46)">
      <path d="M0 -13 C1 -18, 4 -20, 6 -21" stroke="#6B4A2B" stroke-width="2.5" stroke-linecap="round" fill="none" />
      <ellipse cx="6.5" cy="-16.5" rx="6" ry="3" transform="rotate(-24 6.5 -16.5)" fill="#3FBF72" />
      <path d="M0 -12 C12 -18, 17 0, 7 12 C2 15, 0 13, 0 11 C0 13, -2 15, -7 12 C-17 0, -12 -18, 0 -12 Z" fill="url(#chispa-logo-apple)" stroke="#991B1B" stroke-width="1.3" />
      <ellipse cx="-5.5" cy="-4.5" rx="3.5" ry="2" transform="rotate(-30 -5.5 -4.5)" fill="rgba(255,255,255,0.5)" />
    </g>
    <!-- Coiled Chispa body -->
    <path d="M16 54 C14 34, 42 30, 58 44 C72 56, 32 64, 28 45 C25 31, 44 26, 46 31" fill="none" stroke="url(#chispa-logo-body)" stroke-width="15.5" stroke-linecap="round" stroke-linejoin="round" />
    <path d="M18 52 C17 37, 41 33, 56 44" fill="none" stroke="#A794FF" stroke-width="4" stroke-linecap="round" opacity="0.65" />
    <circle cx="23" cy="40" r="1.7" fill="#98F5D4" />
    <circle cx="35" cy="35" r="1.4" fill="#FFD23F" />
    <!-- Chispa rounded head facing playfully forward-right -->
    <g transform="translate(51, 30)">
      <ellipse cx="0" cy="0" rx="22" ry="19.5" fill="url(#chispa-logo-body)" stroke="#4328BA" stroke-width="1.5" />
      <path d="M-15 -11 A18 16 0 0 1 11 -14" fill="none" stroke="rgba(255, 228, 184, 0.7)" stroke-width="2.4" stroke-linecap="round" />
      <polygon points="-3.5,-18.5 3.5,-18.5 1.5,-6.5 -1.5,-6.5" fill="rgba(255,255,255,0.38)" />
      <!-- Eyes -->
      <circle cx="-8.5" cy="-3.5" r="6" fill="#FFFFFF" />
      <circle cx="-7.2" cy="-3.5" r="3.2" fill="#1B1340" />
      <circle cx="-5.8" cy="-5" r="1.15" fill="#FFFFFF" />
      <circle cx="8.5" cy="-3.5" r="6" fill="#FFFFFF" />
      <circle cx="9.8" cy="-3.5" r="3.2" fill="#1B1340" />
      <circle cx="11.2" cy="-5" r="1.15" fill="#FFFFFF" />
      <!-- Cheeks & nostrils -->
      <ellipse cx="-13.5" cy="4" rx="3.8" ry="2.2" fill="#FF9FB8" opacity="0.88" />
      <ellipse cx="13.5" cy="4" rx="3.8" ry="2.2" fill="#FF9FB8" opacity="0.88" />
      <circle cx="-2.2" cy="1.8" r="1" fill="#4328BA" />
      <circle cx="2.2" cy="1.8" r="1" fill="#4328BA" />
      <!-- Smile & forked tongue -->
      <path d="M-5 5.2 Q-2.5 8.5 0 5.5 Q2.5 8.5 5 5.2" stroke="#1B1340" stroke-width="1.9" fill="none" stroke-linecap="round" />
      <path d="M0 7.2 V14.5 L-2.6 17.5 M0 14.5 L2.6 17.5" stroke="#FF5D73" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round" />
    </g>
  </svg>
  <span class="game-logo-wordmark">
    <span class="logo-word-main">Snake</span><span class="logo-word-accent">Juego</span>
  </span>
</div>`;
}
