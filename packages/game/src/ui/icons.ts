export type IconName =
  | 'apple'
  | 'trophy'
  | 'sound-on'
  | 'sound-off'
  | 'sound-low'
  | 'sound-mid'
  | 'sound-high'
  | 'music'
  | 'sliders'
  | 'pause'
  | 'play'
  | 'gear'
  | 'share'
  | 'close'
  | 'palette'
  | 'dice'
  | 'gamepad'
  | 'dpad'
  | 'arrow-up'
  | 'arrow-down'
  | 'arrow-left'
  | 'arrow-right';

export const ICON_SPRITE_HTML = `<svg xmlns="http://www.w3.org/2000/svg" class="sr-only" aria-hidden="true">
  <symbol id="i-apple" viewBox="0 0 24 24">
    <path d="M12 7c-2-1.5-5-1-6 1.5-1.5 3.5.5 10.5 3.5 11.5 1.2.4 2-.3 2.5-.3s1.3.7 2.5.3c3-1 5-8 3.5-11.5C17 6 14 5.5 12 7z"/>
    <path d="M12 7c0-2 1.5-3.5 3.5-3.5"/>
  </symbol>
  <symbol id="i-trophy" viewBox="0 0 24 24">
    <path d="M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H5v2a3 3 0 0 0 3 3M16 6h3v2a3 3 0 0 1-3 3M12 13v4M8 20h8"/>
  </symbol>
  <symbol id="i-sound-on" viewBox="0 0 24 24">
    <path d="M4 10v4h4l5 4V6L8 10H4zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>
  </symbol>
  <symbol id="i-sound-high" viewBox="0 0 24 24">
    <path d="M4 10v4h4l5 4V6L8 10H4zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>
  </symbol>
  <symbol id="i-sound-mid" viewBox="0 0 24 24">
    <path d="M4 10v4h4l5 4V6L8 10H4zM16.5 8.5a5 5 0 0 1 0 7"/>
  </symbol>
  <symbol id="i-sound-low" viewBox="0 0 24 24">
    <path d="M4 10v4h4l5 4V6L8 10H4z"/>
  </symbol>
  <symbol id="i-sound-off" viewBox="0 0 24 24">
    <path d="M4 10v4h4l5 4V6L8 10H4zM17 9l4 6M21 9l-4 6"/>
  </symbol>
  <symbol id="i-music" viewBox="0 0 24 24">
    <path d="M9 17V6l10-2v11"/>
    <circle cx="6.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="15.5" r="2.5"/>
  </symbol>
  <symbol id="i-sliders" viewBox="0 0 24 24">
    <path d="M4 7h16M4 12h16M4 17h16M9 4v6M15 9v6M11 14v6"/>
  </symbol>
  <symbol id="i-pause" viewBox="0 0 24 24">
    <path d="M8 5v14M16 5v14"/>
  </symbol>
  <symbol id="i-play" viewBox="0 0 24 24">
    <polygon points="7,5 19,12 7,19"/>
  </symbol>
  <symbol id="i-gear" viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="3"/>
    <path d="M12 3v2M12 19v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M3 12h2M19 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>
  </symbol>
  <symbol id="i-share" viewBox="0 0 24 24">
    <circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/>
    <path d="M8.3 10.8l7.4-4.6M8.3 13.2l7.4 4.6"/>
  </symbol>
  <symbol id="i-close" viewBox="0 0 24 24">
    <path d="M6 6l12 12M18 6L6 18"/>
  </symbol>
  <symbol id="i-palette" viewBox="0 0 24 24">
    <path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2s-.5-1.5-.5-2.5 1-1.5 2-1.5h2.5a3 3 0 0 0 3-3A9 9 0 0 0 12 3z"/>
    <circle cx="8.5" cy="10.5" r="1"/><circle cx="12" cy="7.5" r="1"/><circle cx="15.5" cy="10.5" r="1"/>
  </symbol>
  <symbol id="i-dice" viewBox="0 0 24 24">
    <rect x="4" y="4" width="16" height="16" rx="4"/>
    <circle cx="9" cy="9" r="1"/><circle cx="15" cy="9" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="9" cy="15" r="1"/><circle cx="15" cy="15" r="1"/>
  </symbol>
  <symbol id="i-gamepad" viewBox="0 0 24 24">
    <rect x="3" y="7" width="18" height="11" rx="5"/>
    <path d="M8 10.5v4M6 12.5h4"/>
    <circle cx="15.5" cy="11.5" r="1"/><circle cx="17.5" cy="13.5" r="1"/>
  </symbol>
  <symbol id="i-dpad" viewBox="0 0 24 24">
    <path d="M9 4h6v5h5v6h-5v5H9v-5H4V9h5V4z"/>
  </symbol>
  <symbol id="i-arrow-up" viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></symbol>
  <symbol id="i-arrow-down" viewBox="0 0 24 24"><path d="M12 5v14M6 13l6 6 6-6"/></symbol>
  <symbol id="i-arrow-left" viewBox="0 0 24 24"><path d="M19 12H5M11 6l-6 6 6 6"/></symbol>
  <symbol id="i-arrow-right" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></symbol>
</svg>`;

export function iconSvg(name: IconName): string {
  return `<svg class="icon" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
}

export function resolveVolumeIcon(volume: number, enabled: boolean): IconName {
  if (!enabled || volume <= 0) {
    return 'sound-off';
  }
  if (volume <= 33) {
    return 'sound-low';
  }
  if (volume <= 66) {
    return 'sound-mid';
  }
  return 'sound-high';
}
