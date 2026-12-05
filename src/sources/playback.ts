import type { Track } from '../types/track.js';

/** Internal contract for iframe-based providers. All times are in seconds. */
export interface ExternalPlayback {
  load(track: Track): Promise<void>;
  play(): Promise<void>;
  pause(): void;
  stop(): void;
  seek(seconds: number): void;
  setVolume(volume: number): void;
  setMuted(muted: boolean): void;
  setPlaybackRate(rate: number): void;
  getDuration(): number;
  destroy(): void;
}

export interface ExternalPlaybackCallbacks {
  ready(duration: number): void;
  play(): void;
  pause(): void;
  buffering(): void;
  time(currentTime: number, duration: number, buffered: number): void;
  ended(): void;
  ratechange(rate: number): void;
  error(code: number | 'AUTOPLAY_BLOCKED' | 'SOURCE_ERROR', message: string): void;
}
