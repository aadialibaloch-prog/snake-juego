import { type Difficulty, type WallMode } from '../game/types';

export type AnalyticsEvent =
  | { readonly name: 'game_start' }
  | {
      readonly name: 'game_over';
      readonly score: number;
      readonly mode: WallMode;
      readonly difficulty: Difficulty;
    }
  | { readonly name: 'restart' }
  | { readonly name: 'mute_toggle'; readonly sound: boolean }
  | { readonly name: 'settings_change'; readonly setting: string }
  | { readonly name: 'cosmetic_change'; readonly category: string }
  | { readonly name: 'unlock'; readonly id: string }
  | { readonly name: 'mission_complete'; readonly id: string }
  | { readonly name: 'share' };

export interface AnalyticsAdapter {
  send(event: AnalyticsEvent): void;
}

export interface AnalyticsManager {
  setConsentGranted(granted: boolean): void;
  track(event: AnalyticsEvent): void;
}

const noopAdapter: AnalyticsAdapter = {
  send(): void {},
};

export function createAnalyticsManager(adapter: AnalyticsAdapter = noopAdapter): AnalyticsManager {
  let enabled = false;

  return {
    setConsentGranted(granted: boolean): void {
      enabled = granted;
    },

    track(event: AnalyticsEvent): void {
      if (!enabled) {
        return;
      }
      try {
        adapter.send(event);
      } catch {
        // FR-112 / NFR-31: analytics failure must never affect gameplay
      }
    },
  };
}
