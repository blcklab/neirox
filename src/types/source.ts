import type { PlaylistData, Track } from './track.js';

export type TrackSourceType = 'audio' | 'youtube';

export interface DirectAudioTrackSource {
  type: 'audio';
  /** Direct browser-playable media URL. Defaults to Track.src. */
  url?: string;
  mimeType?: string;
}

export interface YouTubeTrackSource {
  type: 'youtube';
  /** Standard YouTube URL. Defaults to Track.src. */
  url?: string;
  /** Explicit video ID when the URL is unavailable or non-standard. */
  videoId?: string;
}

export type TrackSource = DirectAudioTrackSource | YouTubeTrackSource;

export interface YouTubeSourceConfig {
  /** Enable YouTube playback. Defaults to true. */
  enabled?: boolean;
  /** Visible target used by the official YouTube iframe player. PlayerUI supplies one automatically. */
  target?: string | HTMLElement;
  /** Show YouTube's native controls. Defaults to true. */
  controls?: boolean;
  /** YouTube player language. */
  language?: string;
}

export interface RssSourceConfig {
  /** Optional CORS proxy template. Use {url} where the encoded feed URL should be inserted. */
  proxy?: string;
}

export interface PlayerSourcesConfig {
  youtube?: false | YouTubeSourceConfig;
  rss?: false | RssSourceConfig;
}

export interface RssLoadOptions {
  id?: string;
  title?: string;
  description?: string;
  artwork?: string;
  /** Select the imported playlist after loading. Defaults to true. */
  select?: boolean;
  /** Start playback after import. Defaults to false. */
  autoplay?: boolean;
  /** Optional per-call CORS proxy template. Overrides PlayerConfig.sources.rss.proxy. */
  proxy?: string;
  /** Custom fetch implementation for SSR, tests, authenticated feeds, or custom proxying. */
  fetcher?: (url: string) => Promise<Response>;
}

export interface RssParseOptions {
  id?: string;
  title?: string;
  description?: string;
  artwork?: string;
  sourceUrl?: string;
}

export type ExternalPlaylistSource = {
  type: 'rss';
  url: string;
  options?: Omit<RssLoadOptions, 'fetcher'>;
};

export function getTrackSourceType(track: Track): TrackSourceType {
  if (track.source?.type === 'youtube') return 'youtube';
  if (track.source?.type === 'audio') return 'audio';
  return isYouTubeUrl(track.src) ? 'youtube' : 'audio';
}

export function isYouTubeUrl(value: string): boolean {
  try {
    const url = new URL(value, typeof document !== 'undefined' ? document.baseURI : 'https://example.invalid/');
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    return host === 'youtube.com' || host.endsWith('.youtube.com') || host === 'youtu.be' || host === 'youtube-nocookie.com' || host.endsWith('.youtube-nocookie.com');
  } catch {
    return false;
  }
}

export function getYouTubeVideoId(track: Track): string | null {
  if (track.source?.type === 'youtube' && track.source.videoId?.trim()) return track.source.videoId.trim();
  const raw = track.source?.type === 'youtube' && track.source.url ? track.source.url : track.src;
  return extractYouTubeVideoId(raw);
}

export function extractYouTubeVideoId(value: string): string | null {
  const trimmed = value.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'youtu.be') return sanitizeVideoId(url.pathname.split('/').filter(Boolean)[0]);
    if (host === 'youtube.com' || host.endsWith('.youtube.com') || host === 'youtube-nocookie.com' || host.endsWith('.youtube-nocookie.com')) {
      const queryId = sanitizeVideoId(url.searchParams.get('v'));
      if (queryId) return queryId;
      const parts = url.pathname.split('/').filter(Boolean);
      const marker = parts.findIndex((part) => ['embed', 'shorts', 'live', 'v'].includes(part));
      if (marker >= 0) return sanitizeVideoId(parts[marker + 1]);
    }
  } catch {
    return null;
  }
  return null;
}

function sanitizeVideoId(value: string | null | undefined): string | null {
  if (!value) return null;
  const id = value.split(/[?&#/]/)[0]?.trim() ?? '';
  return /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : null;
}
