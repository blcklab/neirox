import type { LoopMode } from '../types/index.js';

export interface PersistedPlayerState {
  trackId?: string;
  currentTime?: number;
  volume?: number;
  muted?: boolean;
  shuffle?: boolean;
  loop?: LoopMode;
}

export class PlayerPersistence {
  constructor(private readonly key: string) {}

  read(): PersistedPlayerState | null {
    if (typeof localStorage === 'undefined') return null;
    try {
      const raw = localStorage.getItem(this.key);
      return raw ? (JSON.parse(raw) as PersistedPlayerState) : null;
    } catch {
      return null;
    }
  }

  write(state: PersistedPlayerState): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(this.key, JSON.stringify(state));
    } catch {
      // Persistence is best-effort and must never break playback.
    }
  }

  clear(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.removeItem(this.key);
    } catch {
      // Ignore storage restrictions.
    }
  }
}
