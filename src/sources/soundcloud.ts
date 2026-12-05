import type { SoundCloudSourceConfig, Track } from '../types/index.js';
import { getSoundCloudTrackUrl } from '../types/source.js';
import type { ExternalPlayback, ExternalPlaybackCallbacks } from './playback.js';

const SDK_URL = 'https://w.soundcloud.com/player/api.js';
const TIMEOUT = 15000;
type Progress = { currentPosition?: number; loadProgress?: number };
type Widget = {
  bind(event: string, callback: (data?: Progress) => void): void;
  unbind(event: string): void;
  play(): void;
  pause(): void;
  seekTo(ms: number): void;
  setVolume(volume: number): void;
  getDuration(callback: (ms: number) => void): void;
  getSounds(callback: (sounds: unknown[]) => void): void;
};
type WidgetFactory = ((iframe: HTMLIFrameElement) => Widget) & { Events: Record<'READY' | 'PLAY' | 'PAUSE' | 'FINISH' | 'ERROR' | 'PLAY_PROGRESS' | 'LOAD_PROGRESS' | 'SEEK', string> };
type SCWindow = Window & { SC?: { Widget?: WidgetFactory }; __neiroxSoundCloudApiPromise?: Promise<WidgetFactory> };

function loadSdk(): Promise<WidgetFactory> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return Promise.reject(new Error('SoundCloud requires a browser.'));
  const win = window as SCWindow;
  if (win.SC?.Widget) return Promise.resolve(win.SC.Widget);
  if (win.__neiroxSoundCloudApiPromise) return win.__neiroxSoundCloudApiPromise;
  const promise = new Promise<WidgetFactory>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${SDK_URL}"]`);
    const script = existing ?? document.createElement('script');
    let timer: ReturnType<typeof setTimeout>;
    const cleanup = () => { clearTimeout(timer); script.removeEventListener('load', loaded); script.removeEventListener('error', failed); };
    const failed = () => { cleanup(); if (!existing) script.remove(); reject(new Error('SoundCloud Widget API failed to load.')); };
    const loaded = () => { if (!win.SC?.Widget) { failed(); return; } cleanup(); resolve(win.SC.Widget); };
    timer = setTimeout(failed, TIMEOUT);
    script.addEventListener('load', loaded);
    script.addEventListener('error', failed);
    if (!existing) { script.src = SDK_URL; script.async = true; document.head.appendChild(script); }
  });
  win.__neiroxSoundCloudApiPromise = promise;
  void promise.catch(() => { if (win.__neiroxSoundCloudApiPromise === promise) delete win.__neiroxSoundCloudApiPromise; });
  return promise;
}

const finite = (value: number | undefined) => typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : 0;
const fraction = (value: number | undefined) => Math.min(1, finite(value));

/** One widget per track, so old asynchronous events cannot affect a new track. */
export class SoundCloudPlayback implements ExternalPlayback {
  private widget: Widget | null = null;
  private iframe: HTMLIFrameElement | null = null;
  private target: HTMLElement | null = null;
  private events: string[] = [];
  private destroyed = false;
  private ready = false;
  private loading: Promise<void> | null = null;
  private cancel: ((reason: Error) => void) | null = null;
  private duration = 0;
  private position = 0;
  private loaded = 0;
  private volume = 1;
  private muted = false;
  private playTimer: ReturnType<typeof setTimeout> | null = null;
  private finished = false;
  private playing = false;
  private playRequest = 0;

  constructor(private readonly config: SoundCloudSourceConfig, private readonly callbacks: ExternalPlaybackCallbacks) {}

  setTarget(target: HTMLElement | null): void { this.target = target; }

  load(track: Track): Promise<void> {
    if (this.destroyed) return Promise.reject(new Error('SoundCloud playback destroyed.'));
    if (this.loading) return this.loading;
    this.loading = this.initialize(track);
    return this.loading;
  }

  private async initialize(track: Track): Promise<void> {
    const url = getSoundCloudTrackUrl(track);
    if (!url) throw new TypeError('SoundCloud requires a public individual track permalink (not a set or short link).');
    const target = this.target ?? (typeof this.config.target === 'string' ? document.querySelector<HTMLElement>(this.config.target) : this.config.target);
    if (!target) throw new Error('SoundCloud requires a visible target. Use PlayerUI or sources.soundcloud.target.');
    const sdk = await loadSdk();
    if (this.destroyed) throw new Error('SoundCloud playback destroyed.');
    const iframe = document.createElement('iframe');
    iframe.className = 'nx-soundcloud-widget';
    iframe.title = `SoundCloud: ${track.title}`;
    iframe.allow = 'autoplay';
    iframe.width = '100%';
    iframe.height = '166';
    iframe.src = `https://w.soundcloud.com/player/?${new URLSearchParams({ url, auto_play: 'false', visual: 'false', show_comments: 'false', show_reposts: 'false', show_teaser: 'false', single_active: 'false' })}`;
    this.iframe = iframe;
    target.hidden = false;
    target.appendChild(iframe);
    const widget = sdk(iframe);
    this.widget = widget;
    const ev = sdk.Events;
    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const finish = (error?: Error) => {
        if (settled) return;
        settled = true; clearTimeout(timeout); this.cancel = null;
        if (error) reject(error); else resolve();
      };
      const timeout = setTimeout(() => finish(new Error('SoundCloud widget readiness timed out.')), TIMEOUT);
      this.cancel = finish;
      const bind = (event: string, handler: (data?: Progress) => void) => {
        this.events.push(event);
        widget.bind(event, (data) => { if (!this.destroyed) handler(data); });
      };
      bind(ev.ERROR, () => {
        this.clearPlayTimer();
        const error = new Error('SoundCloud track unavailable or embedding is disabled.');
        if (!this.ready) finish(error); else this.callbacks.error('SOURCE_ERROR', error.message);
      });
      bind(ev.READY, () => {
        if (settled) return;
        widget.getSounds((sounds) => {
          if (this.destroyed || settled) return;
          if (!Array.isArray(sounds) || sounds.length !== 1) { finish(new Error('Only individual SoundCloud tracks are supported.')); return; }
          widget.getDuration((ms) => {
            if (this.destroyed || settled) return;
            this.duration = finite(ms) / 1000 || finite(track.duration);
            this.ready = true;
            this.applyVolume();
            this.callbacks.ready(this.duration);
            finish();
          });
        });
      });
      bind(ev.PLAY, () => {
        if (!this.ready) return;
        this.clearPlayTimer(); this.finished = false; this.playing = true;
        this.callbacks.play();
        widget.getDuration((ms) => { if (!this.destroyed && finite(ms) > 0) { this.duration = finite(ms) / 1000; this.emitTime(); } });
      });
      bind(ev.PAUSE, () => { this.playing = false; if (this.ready && !this.finished) this.callbacks.pause(); });
      const progress = (data?: Progress) => {
        if (!this.ready || this.finished) return;
        if (typeof data?.currentPosition === 'number') this.position = finite(data.currentPosition) / 1000;
        if (typeof data?.loadProgress === 'number') this.loaded = fraction(data.loadProgress);
        this.emitTime();
      };
      bind(ev.PLAY_PROGRESS, progress); bind(ev.LOAD_PROGRESS, progress); bind(ev.SEEK, progress);
      bind(ev.FINISH, () => {
        if (!this.ready || this.finished) return;
        this.clearPlayTimer(); this.finished = true; this.playing = false;
        this.position = this.duration; this.emitTime(); this.callbacks.ended();
      });
    });
  }

  async play(): Promise<void> {
    const request = ++this.playRequest;
    await this.loading;
    if (request !== this.playRequest) return;
    if (this.destroyed || !this.ready || !this.widget) throw new Error('SoundCloud track is not ready.');
    if (this.playing) return;
    if (this.finished && this.position >= this.duration) this.seek(0);
    this.clearPlayTimer();
    // The widget has no documented autoplay-blocked event. Detect lack of PLAY
    // acknowledgement without falsely claiming the reason is known.
    this.playTimer = setTimeout(() => { this.playTimer = null; this.callbacks.error('AUTOPLAY_BLOCKED', 'SoundCloud did not start. Press Play or use the visible widget to retry.'); }, 8000);
    this.widget.play();
  }
  pause(): void { ++this.playRequest; this.clearPlayTimer(); this.playing = false; this.widget?.pause(); }
  stop(): void { this.pause(); this.seek(0); }
  seek(seconds: number): void {
    this.position = Math.min(this.duration || Number.MAX_SAFE_INTEGER, finite(seconds));
    this.widget?.seekTo(Math.round(this.position * 1000));
  }
  setVolume(value: number): void { this.volume = fraction(value); this.applyVolume(); }
  setMuted(value: boolean): void { this.muted = value; this.applyVolume(); }
  setPlaybackRate(_rate: number): void { /* Widget API has no rate setter. */ }
  getDuration(): number { return this.duration; }
  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true; ++this.playRequest; this.clearPlayTimer();
    this.cancel?.(new Error('SoundCloud playback destroyed.'));
    for (const event of this.events) this.widget?.unbind(event);
    this.events = []; this.widget?.pause(); this.widget = null;
    this.iframe?.remove(); this.iframe = null; this.ready = false;
  }
  private clearPlayTimer(): void { if (this.playTimer !== null) clearTimeout(this.playTimer); this.playTimer = null; }
  private applyVolume(): void { if (this.ready) this.widget?.setVolume(this.muted ? 0 : Math.round(this.volume * 100)); }
  private emitTime(): void { this.callbacks.time(this.position, this.duration, this.duration * this.loaded); }
}
