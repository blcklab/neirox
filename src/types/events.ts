import type { TrackSourceType } from './source.js';
import type { PlaylistData, Track } from './track.js';
import type { LoopMode, PlayerError, PlayerState } from './state.js';

export interface PlayerEventMap {
  ready: { track: Track };
  loadstart: { track: Track };
  loadedmetadata: { track: Track; duration: number };
  canplay: { track: Track };
  play: { track: Track };
  playing: { track: Track };
  pause: { track: Track };
  stop: { track: Track | null };
  ended: { track: Track };
  buffering: { track: Track };
  timeupdate: { currentTime: number; duration: number; track: Track | null };
  durationchange: { duration: number; track: Track | null };
  progress: { buffered: number; duration: number; track: Track | null };
  seek: { currentTime: number; track: Track | null };
  seeking: { currentTime: number; track: Track | null };
  seeked: { currentTime: number; track: Track | null };
  trackchange: { track: Track; index: number };
  sourcechange: { track: Track; type: TrackSourceType };
  playlistchange: { playlist: PlaylistData };
  playlistschange: { playlists: readonly PlaylistData[]; activePlaylistId: string | null };
  activeplaylistchange: { playlist: PlaylistData; previousPlaylistId: string | null };
  playlistcreated: { playlist: PlaylistData };
  playlistremoved: { playlist: PlaylistData };
  queuechange: { tracks: readonly Track[] };
  volumechange: { volume: number; muted: boolean };
  ratechange: { playbackRate: number };
  shufflechange: { shuffle: boolean };
  loopchange: { loop: LoopMode };
  statechange: PlayerState;
  error: PlayerError;
  destroy: undefined;
}

export type PlayerEvent = keyof PlayerEventMap;
