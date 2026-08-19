export interface Track {
  id: string;
  src: string;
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
