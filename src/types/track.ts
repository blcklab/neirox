import type { TrackSource } from './source.js';
export interface Track {
  id: string;
  /** Direct media URL or a supported external-source URL such as YouTube or SoundCloud. */
  src: string;
  /** Optional explicit source descriptor. URL-only tracks are auto-detected. */
  source?: TrackSource;
  title: string;
  artist?: string;
  album?: string;
  artwork?: string;
  duration?: number;
  year?: number;
  genre?: string;
  description?: string;
  lyrics?: string;
  lyricsUrl?: string;
  waveform?: string | number[];
  accentColor?: string;
  [key: string]: unknown;
}

export interface PlaylistData {
  id?: string;
  title?: string;
  description?: string;
  artwork?: string;
  tracks: Track[];
  [key: string]: unknown;
}

/** A declarative collection of playlists for multi-playlist players. */
export interface PlaylistCollectionData {
  id?: string;
  title?: string;
  description?: string;
  artwork?: string;
  /** Playlists in display/switching order. */
  playlists: PlaylistData[];
  /** Playlist selected after the collection loads. Defaults to the first playlist. */
  activePlaylistId?: string;
  [key: string]: unknown;
}

/** Input accepted by Player.createPlaylist(). */
export interface CreatePlaylistInput {
  id?: string;
  title: string;
  description?: string;
  artwork?: string;
  tracks?: Track[];
  [key: string]: unknown;
}

export interface PlaylistSelectionOptions {
  /** Override whether playback continues after switching. Defaults to the current playing state. */
  autoplay?: boolean;
  /** Restore the last selected track/time for this playlist. Defaults to true. */
  restoreSession?: boolean;
}
