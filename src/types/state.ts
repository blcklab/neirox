import type { Track } from './track.js';

export type PlaybackStatus =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'playing'
  | 'paused'
  | 'buffering'
  | 'ended'
  | 'error';

export type LoopMode = 'none' | 'track' | 'playlist';

export type PlayerErrorCode =
  | 'LOAD_FAILED'
  | 'NETWORK_ERROR'
  | 'MEDIA_ERROR'
  | 'UNSUPPORTED_FORMAT'
  | 'PLAYBACK_BLOCKED'
  | 'INVALID_TRACK'
  | 'SOURCE_ERROR';

export interface PlayerError {
  code: PlayerErrorCode;
  message: string;
  track?: Track;
  cause?: unknown;
}

export interface PlayerState {
  readonly status: PlaybackStatus;
  readonly track: Track | null;
  readonly currentTime: number;
  readonly duration: number;
  readonly buffered: number;
  readonly volume: number;
  readonly muted: boolean;
  readonly playbackRate: number;
  readonly shuffle: boolean;
  readonly loop: LoopMode;
  readonly currentIndex: number;
  readonly error?: PlayerError;
}
