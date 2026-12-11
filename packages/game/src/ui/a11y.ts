export interface LiveAnnouncer {
  announce(message: string): void;
}

export function createLiveAnnouncer(container: HTMLElement): LiveAnnouncer {
  const region = document.createElement('div');
  region.className = 'sr-only';
  region.setAttribute('aria-live', 'polite');
  region.setAttribute('aria-atomic', 'true');
  container.appendChild(region);

  return {
    announce(message: string): void {
      region.textContent = '';
      window.setTimeout(() => {
        region.textContent = message;
      }, 16);
    },
  };
}
