import type { Track, YouTubeSourceConfig } from '../types/index.js';
import { getYouTubeVideoId } from '../types/source.js';

type YouTubePlayerState = -1 | 0 | 1 | 2 | 3 | 5;

type YouTubePlayerEvent = { target: YouTubePlayerLike; data?: number };
type YouTubeErrorEvent = { target: YouTubePlayerLike; data: number };

type YouTubePlayerLike = {
  cueVideoById(options: { videoId: string; startSeconds?: number }): void;
  playVideo(): void;
  pauseVideo(): void;
  stopVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  setVolume(volume: number): void;
  getVolume(): number;
  mute(): void;
  unMute(): void;
  isMuted(): boolean;
  setPlaybackRate(rate: number): void;
  getPlaybackRate(): number;
  getCurrentTime(): number;
  getDuration(): number;
  getVideoLoadedFraction(): number;
  getPlayerState(): number;
  getIframe(): HTMLIFrameElement;
  destroy(): void;
};

type YouTubeNamespace = {
  Player: new (element: HTMLElement, options: Record<string, unknown>) => YouTubePlayerLike;
  PlayerState?: Record<string, number>;
};

type YouTubeWindow = Window & typeof globalThis & {
  YT?: YouTubeNamespace;
  onYouTubeIframeAPIReady?: () => void;
  __neiroxYouTubeApiPromise?: Promise<YouTubeNamespace>;
};

import type { ExternalPlayback, ExternalPlaybackCallbacks } from './playback.js';

export type YouTubePlaybackCallbacks = ExternalPlaybackCallbacks;

export class YouTubePlayback implements ExternalPlayback {
  private target: HTMLElement | null = null;
  private player: YouTubePlayerLike | null = null;
  private host: HTMLElement | null = null;
  private readyPromise: Promise<void> | null = null;
  private resolveReady: (() => void) | null = null;
  private rejectReady: ((reason?: unknown) => void) | null = null;
  private currentVideoId: string | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private destroyed = false;

  constructor(
    private readonly config: YouTubeSourceConfig,
    private readonly callbacks: YouTubePlaybackCallbacks
  ) {}

  setTarget(target: string | HTMLElement | null): void {
    if (this.destroyed) return;
    const resolved = typeof target === 'string'
      ? (typeof document !== 'undefined' ? document.querySelector<HTMLElement>(target) : null)
      : target;
    if (resolved === this.target) return;
    if (this.player) {
      // A live YouTube iframe cannot be reparented safely through the API.
      // Recreate it on the next load when consumers intentionally change targets.
      this.player.destroy();
      this.host?.remove();
      this.host = null;
      this.player = null;
      this.readyPromise = null;
    }
    this.target = resolved;
  }

  async load(track: Track): Promise<void> {
    this.assertAlive();
    const videoId = getYouTubeVideoId(track);
    if (!videoId) throw new TypeError(`Invalid YouTube URL or video ID for track: ${track.title}`);
    this.currentVideoId = videoId;
    const player = await this.ensurePlayer();
    await this.waitUntilReady();
    this.assertAlive();
    player.cueVideoById({ videoId });
    this.applySettings();
    this.emitTime();
  }

  async play(): Promise<void> {
    this.assertAlive();
    const player = await this.ensurePlayer();
    await this.waitUntilReady();
    this.assertAlive();
    if (!this.currentVideoId) throw new Error('No YouTube track is loaded.');
    player.playVideo();
  }

  pause(): void {
    if (this.destroyed) return;
    this.player?.pauseVideo();
  }

  stop(): void {
    if (this.destroyed) return;
    this.stopTimer();
    this.player?.pauseVideo();
    this.player?.seekTo(0, true);
    this.emitTime();
  }

  seek(seconds: number): void {
    if (this.destroyed || !this.player) return;
    this.player.seekTo(Math.max(0, seconds), true);
    this.emitTime();
  }

  setVolume(volume: number): void {
    this.player?.setVolume(Math.round(Math.max(0, Math.min(1, volume)) * 100));
  }

  setMuted(muted: boolean): void {
    if (!this.player) return;
    if (muted) this.player.mute();
    else this.player.unMute();
  }

  setPlaybackRate(rate: number): void {
    if (!this.player) return;
    this.player.setPlaybackRate(rate);
  }

  getCurrentTime(): number {
    return finiteOrZero(this.player?.getCurrentTime());
  }

  getDuration(): number {
    return finiteOrZero(this.player?.getDuration());
  }

  getBuffered(): number {
    const duration = this.getDuration();
    const fraction = finiteOrZero(this.player?.getVideoLoadedFraction());
    return duration * Math.max(0, Math.min(1, fraction));
  }

  isReady(): boolean {
    return Boolean(this.player && this.readyPromise);
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.rejectReady?.(new Error('YouTube playback destroyed.'));
    this.stopTimer();
    this.player?.destroy();
    this.host?.remove();
    this.host = null;
    this.player = null;
    this.readyPromise = null;
    this.resolveReady = null;
    this.rejectReady = null;
    this.target = null;
  }

  private async ensurePlayer(): Promise<YouTubePlayerLike> {
    if (this.player) return this.player;
    if (typeof document === 'undefined') throw new Error('YouTube playback requires a browser DOM.');
    const target = this.target ?? resolveConfiguredTarget(this.config.target);
    if (!target) {
      throw new Error('YouTube playback requires a visible target. Use PlayerUI or configure sources.youtube.target.');
    }
    this.target = target;
    target.hidden = false;
    target.dataset.neiroxYoutubeSurface = '';

    const api = await loadYouTubeApi();
    this.assertAlive();
    target.replaceChildren();
    const host = document.createElement('div');
    host.className = 'nx-youtube-host';
    this.host = host;
    target.appendChild(host);

    this.readyPromise = new Promise<void>((resolve, reject) => {
      this.resolveReady = resolve;
      this.rejectReady = reject;
    });

    this.player = new api.Player(host, {
      width: '100%',
      height: '100%',
      playerVars: {
        controls: this.config.controls === false ? 0 : 1,
        playsinline: 1,
        enablejsapi: 1,
        ...(this.config.language ? { hl: this.config.language } : {}),
        ...(typeof location !== 'undefined' && /^https?:$/.test(location.protocol) ? { origin: location.origin } : {})
      },
      events: {
        onReady: (event: YouTubePlayerEvent) => this.onReady(event),
        onStateChange: (event: YouTubePlayerEvent) => this.onStateChange(event),
        onPlaybackRateChange: (event: YouTubePlayerEvent) => this.callbacks.ratechange(Number(event.data ?? 1)),
        onError: (event: YouTubeErrorEvent) => this.onError(event),
        onAutoplayBlocked: () => this.callbacks.error('AUTOPLAY_BLOCKED', 'YouTube playback was blocked until user interaction.')
      }
    });

    return this.player;
  }

  private waitUntilReady(): Promise<void> {
    return this.readyPromise ?? Promise.resolve();
  }

  private onReady(event: YouTubePlayerEvent): void {
    if (this.destroyed) return;
    this.player = event.target;
    this.applySettings();
    this.resolveReady?.();
    this.resolveReady = null;
    this.rejectReady = null;
    this.callbacks.ready(this.getDuration());
  }

  private onStateChange(event: YouTubePlayerEvent): void {
    if (this.destroyed) return;
    const state = Number(event.data ?? -1) as YouTubePlayerState;
    if (state === 0) {
      this.stopTimer();
      this.emitTime();
      this.callbacks.ended();
      return;
    }
    if (state === 1) {
      this.callbacks.play();
      this.startTimer();
      return;
    }
    if (state === 2) {
      this.stopTimer();
      this.emitTime();
      this.callbacks.pause();
      return;
    }
    if (state === 3) {
      this.callbacks.buffering();
      return;
    }
    if (state === 5) {
      this.emitTime();
      this.callbacks.ready(this.getDuration());
    }
  }

  private onError(event: YouTubeErrorEvent): void {
    if (this.destroyed) return;
    this.stopTimer();
    const messages: Record<number, string> = {
      2: 'Invalid YouTube video ID or parameter.',
      5: 'The YouTube video cannot be played in the HTML5 player.',
      100: 'The YouTube video was not found or is private.',
      101: 'The YouTube video owner does not allow embedded playback.',
      150: 'The YouTube video owner does not allow embedded playback.',
      153: 'YouTube requires an HTTP Referer or equivalent API client identification.'
    };
    this.callbacks.error(event.data, messages[event.data] ?? `YouTube playback failed with error ${event.data}.`);
    this.rejectReady?.(new Error(messages[event.data] ?? `YouTube error ${event.data}`));
    this.rejectReady = null;
    this.resolveReady = null;
  }

  private applySettings(): void {
    if (!this.player) return;
    // Player owns canonical settings and calls these setters after creation too.
  }

  private startTimer(): void {
    if (this.timer) return;
    this.emitTime();
    this.timer = setInterval(() => this.emitTime(), 250);
  }

  private stopTimer(): void {
    if (!this.timer) return;
    clearInterval(this.timer);
    this.timer = null;
  }

  private emitTime(): void {
    this.callbacks.time(this.getCurrentTime(), this.getDuration(), this.getBuffered());
  }

  private assertAlive(): void {
    if (this.destroyed) throw new Error('YouTube playback has been destroyed.');
  }
}

function resolveConfiguredTarget(target: string | HTMLElement | undefined): HTMLElement | null {
  if (!target) return null;
  if (typeof target !== 'string') return target;
  return typeof document === 'undefined' ? null : document.querySelector<HTMLElement>(target);
}

function finiteOrZero(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0;
}

function loadYouTubeApi(): Promise<YouTubeNamespace> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('YouTube playback requires a browser environment.'));
  }
  const win = window as YouTubeWindow;
  if (win.YT?.Player) return Promise.resolve(win.YT);
  if (win.__neiroxYouTubeApiPromise) return win.__neiroxYouTubeApiPromise;

  win.__neiroxYouTubeApiPromise = new Promise<YouTubeNamespace>((resolve, reject) => {
    const previous = win.onYouTubeIframeAPIReady;
    win.onYouTubeIframeAPIReady = () => {
      previous?.();
      if (win.YT?.Player) resolve(win.YT);
      else reject(new Error('YouTube IFrame API loaded without YT.Player.'));
    };

    let script = document.querySelector<HTMLScriptElement>('script[data-neirox-youtube-api], script[src="https://www.youtube.com/iframe_api"]');
    if (!script) {
      script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.referrerPolicy = 'strict-origin-when-cross-origin';
      script.dataset.neiroxYoutubeApi = '';
      script.addEventListener('error', () => reject(new Error('Failed to load the YouTube IFrame API.')), { once: true });
      (document.head ?? document.documentElement).appendChild(script);
    }
  });
  return win.__neiroxYouTubeApiPromise;
}
