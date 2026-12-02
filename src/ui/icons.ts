export type IconName =
  | 'apple'
  | 'trophy'
  | 'sound-on'
  | 'sound-off'
  | 'pause'
  | 'play'
  | 'gear'
  | 'share'
  | 'close'
  | 'arrow-up'
  | 'arrow-down'
  | 'arrow-left'
  | 'arrow-right';

export const ICON_SPRITE_HTML = `<svg xmlns="http://www.w3.org/2000/svg" class="sr-only" aria-hidden="true">
  <symbol id="i-apple" viewBox="0 0 24 24">
    <path d="M15.5 4c-.7 1.3-2 2-3.5 2-.1-1.5.7-2.9 2-3.6.5-.3 1.1-.4 1.5.6zM17 7.5c-1.8 0-3 .9-3.8.9-.9 0-2.1-.9-3.7-.9C7 7.5 4.5 9.6 4.5 13.5 4.5 17.7 7.5 21.5 10 21.5c1.1 0 1.7-.6 2.8-.6s1.6.6 2.8.6c2.4 0 5-3.6 5-7.8 0-3.7-2-6.2-3.6-6.2z"/>
  </symbol>
  <symbol id="i-trophy" viewBox="0 0 24 24">
    <path d="M6 3h12v3h3v3c0 2.5-1.8 4.6-4.2 4.9-.8 1.5-2.1 2.6-3.8 3v2.1h3v2H8v-2h3v-2.1c-1.7-.4-3-1.5-3.8-3C4.8 13.6 3 11.5 3 9V6h3V3zm0 5H5v1c0 1.3.8 2.4 2 2.8V8zm13 0h-1v3.8c1.2-.4 2-1.5 2-2.8V8z"/>
  </symbol>
  <symbol id="i-sound-on" viewBox="0 0 24 24">
    <path d="M3 9v6h4l5 4V5L7 9H3zm13.5 3c0-1.8-1-3.3-2.5-4v8c1.5-.7 2.5-2.2 2.5-4zM14 3.2v2.1c2.9.9 5 3.5 5 6.7s-2.1 5.8-5 6.7v2.1c4-.9 7-4.5 7-8.8s-3-7.9-7-8.8z"/>
  </symbol>
  <symbol id="i-sound-off" viewBox="0 0 24 24">
    <path d="M3 9v6h4l5 4V5L7 9H3zm16.6 3 2.4-2.4-1.4-1.4L18.2 10.6 15.8 8.2l-1.4 1.4 2.4 2.4-2.4 2.4 1.4 1.4 2.4-2.4 2.4 2.4 1.4-1.4-2.4-2.4z"/>
  </symbol>
  <symbol id="i-pause" viewBox="0 0 24 24">
    <path d="M6 5h4v14H6zm8 0h4v14h-4z"/>
  </symbol>
  <symbol id="i-play" viewBox="0 0 24 24">
    <path d="M7 5v14l11-7z"/>
  </symbol>
  <symbol id="i-gear" viewBox="0 0 24 24">
    <path d="M19.4 13a7.7 7.7 0 0 0 0-2l2-1.5-2-3.5-2.3 1a7.4 7.4 0 0 0-1.7-1L15 3.5h-4l-.4 2.5a7.4 7.4 0 0 0-1.7 1l-2.3-1-2 3.5 2 1.5a7.7 7.7 0 0 0 0 2l-2 1.5 2 3.5 2.3-1a7.4 7.4 0 0 0 1.7 1l.4 2.5h4l.4-2.5a7.4 7.4 0 0 0 1.7-1l2.3 1 2-3.5-2-1.5zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"/>
  </symbol>
  <symbol id="i-share" viewBox="0 0 24 24">
    <path d="M18 16c-.8 0-1.5.3-2 .8l-7.1-4.1c.1-.2.1-.5.1-.7s0-.5-.1-.7l7-4.1c.5.5 1.3.8 2.1.8 1.7 0 3-1.3 3-3s-1.3-3-3-3-3 1.3-3 3c0 .2 0 .5.1.7L8 9.8C7.5 9.3 6.8 9 6 9c-1.7 0-3 1.3-3 3s1.3 3 3 3c.8 0 1.5-.3 2-.8l7.1 4.1c-.1.2-.1.5-.1.7 0 1.6 1.3 2.9 3 2.9s3-1.3 3-2.9-1.3-3-3-3z"/>
  </symbol>
  <symbol id="i-close" viewBox="0 0 24 24">
    <path d="M18.3 5.7 12 12l6.3 6.3-1.4 1.4L10.6 13.4 4.3 19.7 2.9 18.3 9.2 12 2.9 5.7 4.3 4.3l6.3 6.3 6.3-6.3z"/>
  </symbol>
  <symbol id="i-arrow-up" viewBox="0 0 24 24">
    <path d="M12 5 5 12h4v7h6v-7h4z"/>
  </symbol>
  <symbol id="i-arrow-down" viewBox="0 0 24 24">
    <path d="M12 19 19 12h-4V5H9v7H5z"/>
  </symbol>
  <symbol id="i-arrow-left" viewBox="0 0 24 24">
    <path d="M5 12 12 5v4h7v6h-7v4z"/>
  </symbol>
  <symbol id="i-arrow-right" viewBox="0 0 24 24">
    <path d="M19 12 12 19v-4H5V9h7V5z"/>
  </symbol>
</svg>`;

export function iconSvg(name: IconName): string {
  return `<svg class="icon" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
}
