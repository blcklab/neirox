import type { PlaylistCollectionData, PlaylistData } from './track.js';
import type { LoopMode } from './state.js';
import type { ExternalPlaylistSource, PlayerSourcesConfig } from './source.js';

export type PlayerUIMode = 'minimal' | 'mini' | 'bar' | 'compact' | 'card' | 'full' | 'playlist';
export type PlayerPosition = 'inline' | 'top' | 'bottom' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'free';
export type PlayerControl = 'previous' | 'play' | 'next' | 'progress' | 'time' | 'volume' | 'shuffle' | 'loop' | 'playlist' | 'expand';
export type PlaylistDisplay = 'inline' | 'popover' | 'drawer' | 'panel';
export type PlayerResizeHandle = 'n' | 's' | 'e' | 'w' | 'nw' | 'ne' | 'sw' | 'se';
export type PlayerTitleStyle = 'sumi' | 'plain';
export type PlayerSumiTitleEffect = 'none' | 'accent' | 'gradient' | 'glow';
export type PlayerSumiTitleLayout = 'full' | 'fitted' | 'smushed';
export type PlayerVisualizerType = 'line' | 'spectrum' | 'levels' | 'pulse';
export type PlayerVisualizerYouTubeFallback = 'ambient' | 'none';
export interface PlayerVisualizerConfig {
  enabled?: boolean;
  type?: PlayerVisualizerType;
  /** Visual response strength from 0 to 1. Defaults to 0.68. */
  intensity?: number;
  /** Analyzer smoothing from 0 to 1. Defaults to 0.72. */
  smoothing?: number;
  /** YouTube has no decoded sample access; use ambient state motion or hide the visualizer. */
  youtubeFallback?: PlayerVisualizerYouTubeFallback;
  /** SoundCloud widgets expose no decoded samples. Defaults to ambient. */
  soundcloudFallback?: PlayerVisualizerYouTubeFallback;
}
export type PlayerVisualizerInput = boolean | PlayerVisualizerType | PlayerVisualizerConfig;

export interface PlayerSumiGradientConfig {
  /** CSS color used at the start of the title gradient. Defaults to the active track/player accent. */
  from?: string;
  /** CSS color used at the end of the title gradient. */
  to?: string;
  /** Gradient angle in degrees. Defaults to 90. */
  angle?: number;
}

export interface PlayerSumiTitleConfig {
  /** SumiJS horizontal text layout. Defaults to 'full'. */
  layout?: PlayerSumiTitleLayout;
  /** Visual treatment applied to the rendered ASCII title. Defaults to 'none'. */
  effect?: PlayerSumiTitleEffect;
  /** Gradient settings used when effect is 'gradient'. */
  gradient?: PlayerSumiGradientConfig;
}

export interface PlayerUIFeatures {
  artwork?: boolean;
  progress?: boolean;
  time?: boolean;
  volume?: boolean;
  shuffle?: boolean;
  loop?: boolean;
  playlist?: boolean;
}

export interface PlayerUIPlaylistConfig {
  enabled?: boolean;
  display?: PlaylistDisplay;
  initiallyOpen?: boolean;
  /** Show the playlist switcher when multiple playlists are loaded. Defaults to true. */
  switcher?: boolean;
  /** Show the built-in create-playlist wizard. Defaults to false. */
  creatable?: boolean;
  /** Allow removing playlists from the playlist panel. Defaults to false. */
  removable?: boolean;
}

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
  /** Enable the dedicated Previous / Play-Pause / Next minimized UI state. Defaults to false. */
  minimizable?: boolean;
  collapsedMode?: PlayerUIMode;
  expandedMode?: PlayerUIMode;
  controls?: PlayerControl[];
  features?: PlayerUIFeatures;
  artwork?: boolean | { fallback?: string };
  playlist?: boolean | PlayerUIPlaylistConfig;
  theme?: 'light' | 'dark' | 'auto';
  /** Optional minimalist canvas visualizer. Disabled by default. */
  visualizer?: PlayerVisualizerInput;
  /** Track-title rendering style. Defaults to 'sumi'. */
  titleStyle?: PlayerTitleStyle;
  /** SumiJS title rendering/effect options used when titleStyle is 'sumi'. */
  sumi?: PlayerSumiTitleConfig;
  offset?: { x?: number; y?: number };
  /** Enable built-in high-performance dragging. Defaults to false. */
  draggable?: boolean;
  /** Enable built-in resizing. Pass true for all handles or choose specific handles. Defaults to false. */
  resizable?: boolean | PlayerResizeHandle[];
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
  /** Multi-playlist source. When provided, it takes precedence over playlist. */
  playlists?: PlaylistCollectionData | PlaylistData[] | string;
  /** External playlist/feed source such as RSS. */
  source?: ExternalPlaylistSource;
  /** Playlist to select after a multi-playlist source loads. */
  activePlaylistId?: string;
  autoplay?: boolean;
  preload?: 'none' | 'metadata' | 'auto';
  /** Opt into anonymous CORS for direct media. The media server must permit the origin. Set before src. */
  audioCrossOrigin?: 'anonymous';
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
  /** Optional external-source configuration. Direct audio remains available without configuration. */
  sources?: false | PlayerSourcesConfig;
  keyboard?: boolean | KeyboardConfig;
  ui?: false | PlayerUIConfig;
}
