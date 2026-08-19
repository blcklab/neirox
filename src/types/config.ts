import type { PlaylistData } from './track.js';
import type { LoopMode } from './state.js';

export type PlayerUIMode = 'minimal' | 'mini' | 'bar' | 'compact' | 'card' | 'full' | 'playlist';
export type PlayerPosition = 'inline' | 'top' | 'bottom' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
export type PlayerControl = 'previous' | 'play' | 'next' | 'progress' | 'time' | 'volume' | 'shuffle' | 'loop' | 'playlist' | 'expand';

export interface PersistenceConfig {
  enabled?: boolean;
  key?: string;
  restore?: boolean;
}

export interface KeyboardConfig {
  enabled?: boolean;
  seekStep?: number;
  volumeStep?: number;
}

export interface PlayerUIConfig {
  target?: string | HTMLElement;
  mode?: PlayerUIMode;
  position?: PlayerPosition;
  expandable?: boolean;
  collapsedMode?: PlayerUIMode;
  expandedMode?: PlayerUIMode;
  controls?: PlayerControl[];
  artwork?: boolean | { fallback?: string };
  playlist?: boolean;
  theme?: 'light' | 'dark' | 'auto';
  offset?: { x?: number; y?: number };
  responsive?: {
    mobile?: PlayerUIMode;
    tablet?: PlayerUIMode;
    desktop?: PlayerUIMode;
  };
}

export interface PlayerConfig {
  lazy?: boolean;
  target?: string | HTMLElement;
  playlist?: PlaylistData | string;
  autoplay?: boolean;
  preload?: 'none' | 'metadata' | 'auto';
  volume?: number;
  muted?: boolean;
  playbackRate?: number;
  shuffle?: boolean;
  loop?: LoopMode;
  skipOnError?: boolean;
  previousBehavior?: 'track' | 'restart-or-track';
  previousRestartThreshold?: number;
  persistence?: false | PersistenceConfig;
  mediaSession?: boolean;
  keyboard?: boolean | KeyboardConfig;
  ui?: false | PlayerUIConfig;
}
