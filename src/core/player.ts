import { clamp } from '../utils/clamp.js';
import { Emitter, type EventHandler } from '../utils/emitter.js';
import type {
  KeyboardConfig,
  LoopMode,
  PlayerConfig,
  PlayerError,
  PlayerEventMap,
  PlayerState,
  PlaylistData,
  Track
} from '../types/index.js';
import { PlayerQueue } from './queue.js';
import { PlayerPersistence, type PersistedPlayerState } from './persistence.js';
import { PlayerMediaSession } from './media-session.js';

const DEFAULT_STATE: PlayerState = Object.freeze({
  status: 'idle',
  track: null,
  currentTime: 0,
  duration: 0,
  buffered: 0,
  volume: 1,
  muted: false,
  playbackRate: 1,
  shuffle: false,
  loop: 'none',
  currentIndex: -1
});

export class Player {
  readonly queue: PlayerQueue;

  private readonly emitter = new Emitter<PlayerEventMap>();
  private readonly config: PlayerConfig;
  private state: PlayerState;
  private playlist: PlaylistData | null = null;
  private audio: HTMLAudioElement | null = null;
  private destroyed = false;
  private loadToken = 0;
  private persistence: PlayerPersistence | null = null;
  private pendingRestore: PersistedPlayerState | null = null;
  private mediaSession: PlayerMediaSession | null = null;
  private keyboardHandler: ((event: KeyboardEvent) => void) | null = null;
  private audioCleanup: Array<() => void> = [];

  constructor(config: PlayerConfig = {}) {
    this.config = config;
    this.state = Object.freeze({
      ...DEFAULT_STATE,
      volume: clamp(config.volume ?? 1, 0, 1),
      muted: config.muted ?? false,
      playbackRate: config.playbackRate ?? 1,
      shuffle: config.shuffle ?? false,
      loop: config.loop ?? 'none'
    });

    this.queue = new PlayerQueue((tracks) => this.emitter.emit('queuechange', { tracks }));
    this.queue.setShuffle(this.state.shuffle);

    if (config.persistence !== false && config.persistence?.enabled) {
      this.persistence = new PlayerPersistence(config.persistence.key ?? 'neirox');
      if (config.persistence.restore !== false) this.pendingRestore = this.persistence.read();
    }

    if (config.mediaSession) {
      this.mediaSession = new PlayerMediaSession({
        play: () => { void this.play(); },
        pause: () => this.pause(),
        next: () => { void this.next(); },
        previous: () => { void this.previous(); },
        seekBy: (seconds) => this.seekBy(seconds),
        seekTo: (seconds) => this.seek(seconds)
      });
      this.mediaSession.enable();
    }

    if (config.keyboard) this.installKeyboard(config.keyboard === true ? {} : config.keyboard);
    if (!config.lazy && (config.volume != null || config.muted != null || config.playbackRate != null)) this.ensureAudio();
    if (config.playlist) void this.loadPlaylist(config.playlist).then(() => {
      if (config.autoplay) void this.play();
    });
  }

  on<K extends keyof PlayerEventMap>(event: K, handler: EventHandler<PlayerEventMap[K]>): () => void {
    return this.emitter.on(event, handler);
  }

  once<K extends keyof PlayerEventMap>(event: K, handler: EventHandler<PlayerEventMap[K]>): () => void {
    return this.emitter.once(event, handler);
  }

  off<K extends keyof PlayerEventMap>(event: K, handler: EventHandler<PlayerEventMap[K]>): void {
    this.emitter.off(event, handler);
  }

  subscribe(handler: (state: PlayerState) => void): () => void {
    handler(this.state);
    return this.on('statechange', handler);
  }

  async loadPlaylist(input: PlaylistData | string): Promise<void> {
    this.assertAlive();
    let playlist: PlaylistData;
    if (typeof input === 'string') {
      try {
        const response = await fetch(input);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        playlist = await response.json() as PlaylistData;
      } catch (cause) {
        this.fail({ code: 'NETWORK_ERROR', message: `Failed to load playlist: ${input}`, cause });
        return;
      }
    } else {
      playlist = input;
    }

    this.validatePlaylist(playlist);
    this.playlist = playlist;
    this.queue.setTracks(playlist.tracks, playlist.tracks.length ? 0 : -1);
    this.emitter.emit('playlistchange', { playlist });

    if (!playlist.tracks.length) {
      this.setState({ status: 'idle', track: null, currentIndex: -1, currentTime: 0, duration: 0, buffered: 0 });
      return;
    }

    const restore = this.pendingRestore;
    this.pendingRestore = null;
    if (restore) {
      if (typeof restore.volume === 'number') this.setVolume(restore.volume);
      if (typeof restore.muted === 'boolean') this.setMuted(restore.muted);
      if (typeof restore.shuffle === 'boolean') this.setShuffle(restore.shuffle);
      if (restore.loop) this.setLoop(restore.loop);
      if (restore.trackId) this.queue.setCurrentById(restore.trackId);
    }

    const track = this.queue.current() ?? playlist.tracks[0]!;
    await this.load(track);
    if (restore?.currentTime && restore.currentTime > 0) this.seek(restore.currentTime);
  }

  async load(track: Track): Promise<void> {
    this.assertAlive();
    this.validateTrack(track);
    const token = ++this.loadToken;
    const audio = this.ensureAudio();
    const index = this.queue.getTracks().findIndex((item) => item.id === track.id);
    if (index >= 0) this.queue.setCurrentIndex(index);

    this.clearErrorAndSet({
      status: 'loading',
      track,
      currentTime: 0,
      duration: Number.isFinite(track.duration) ? track.duration ?? 0 : 0,
      buffered: 0,
      currentIndex: this.queue.getCurrentIndex()
    });
    this.emitter.emit('loadstart', { track });
    this.emitter.emit('trackchange', { track, index: this.queue.getCurrentIndex() });
    this.mediaSession?.setTrack(track);

    audio.src = track.src;
    audio.preload = this.config.preload ?? 'metadata';
    try {
      audio.load();
    } catch (cause) {
      if (token !== this.loadToken) return;
      this.fail({ code: 'LOAD_FAILED', message: `Failed to load ${track.title}`, track, cause });
    }
    this.persist();
  }

  async play(): Promise<void> {
    this.assertAlive();
    if (!this.state.track) {
      const track = this.queue.current();
      if (!track) return;
      await this.load(track);
    }
    const audio = this.ensureAudio();
    try {
      await audio.play();
      if (audio.paused === false) this.setState({ status: 'playing' });
    } catch (cause) {
      const name = cause instanceof DOMException ? cause.name : '';
      this.fail({
        code: name === 'NotAllowedError' ? 'PLAYBACK_BLOCKED' : 'MEDIA_ERROR',
        message: name === 'NotAllowedError' ? 'Playback was blocked until user interaction.' : 'Playback failed.',
        ...(this.state.track ? { track: this.state.track } : {}),
        cause
      });
    }
  }

  pause(): void {
    if (this.destroyed) return;
    this.audio?.pause();
    if (this.state.track && this.state.status !== 'ended') this.setState({ status: 'paused' });
    this.persist();
  }

  async toggle(): Promise<void> {
    if (this.state.status === 'playing') this.pause();
    else await this.play();
  }

  stop(): void {
    if (this.destroyed) return;
    this.audio?.pause();
    if (this.audio) this.audio.currentTime = 0;
    this.setState({ status: this.state.track ? 'paused' : 'idle', currentTime: 0 });
    this.emitter.emit('stop', { track: this.state.track });
    this.persist();
  }

  async next(): Promise<void> {
    this.assertAlive();
    const index = this.queue.nextIndex(this.state.loop === 'playlist');
    if (index == null) return;
    const wasPlaying = this.state.status === 'playing';
    const track = this.queue.setCurrentIndex(index);
    if (!track) return;
    await this.load(track);
    if (wasPlaying) await this.play();
  }

  async previous(): Promise<void> {
    this.assertAlive();
    const behavior = this.config.previousBehavior ?? 'restart-or-track';
    const threshold = this.config.previousRestartThreshold ?? 3;
    if (behavior === 'restart-or-track' && this.state.currentTime > threshold) {
      this.seek(0);
      return;
    }
    const index = this.queue.previousIndex(this.state.loop === 'playlist');
    if (index == null) {
      this.seek(0);
      return;
    }
    const wasPlaying = this.state.status === 'playing';
    const track = this.queue.setCurrentIndex(index);
    if (!track) return;
    await this.load(track);
    if (wasPlaying) await this.play();
  }

  seek(seconds: number): void {
    if (this.destroyed) return;
    const duration = this.getDuration();
    const target = clamp(Number.isFinite(seconds) ? seconds : 0, 0, duration > 0 ? duration : Number.MAX_SAFE_INTEGER);
    const audio = this.ensureAudio();
    try { audio.currentTime = target; } catch { return; }
    this.setState({ currentTime: target });
    this.emitter.emit('seek', { currentTime: target, track: this.state.track });
    this.persist();
  }

  seekBy(seconds: number): void {
    this.seek(this.state.currentTime + seconds);
  }

  setVolume(volume: number): void {
    const next = clamp(volume, 0, 1);
    const audio = this.ensureAudio();
    audio.volume = next;
    this.setState({ volume: next });
    this.emitter.emit('volumechange', { volume: next, muted: this.state.muted });
    this.persist();
  }

  setMuted(muted: boolean): void {
    const audio = this.ensureAudio();
    audio.muted = muted;
    this.setState({ muted });
    this.emitter.emit('volumechange', { volume: this.state.volume, muted });
    this.persist();
  }

  mute(): void { this.setMuted(true); }
  unmute(): void { this.setMuted(false); }

  setPlaybackRate(rate: number): void {
    if (!Number.isFinite(rate) || rate <= 0) return;
    const audio = this.ensureAudio();
    audio.playbackRate = rate;
    this.setState({ playbackRate: rate });
    this.emitter.emit('ratechange', { playbackRate: rate });
  }

  setLoop(loop: LoopMode): void {
    this.setState({ loop });
    this.emitter.emit('loopchange', { loop });
    this.persist();
  }

  setShuffle(shuffle: boolean): void {
    this.queue.setShuffle(shuffle);
    this.setState({ shuffle });
    this.emitter.emit('shufflechange', { shuffle });
    this.persist();
  }

  async selectTrack(id: string): Promise<void> {
    const current = this.queue.setCurrentById(id);
    if (!current) return;
    const wasPlaying = this.state.status === 'playing';
    await this.load(current);
    if (wasPlaying) await this.play();
  }

  getState(): PlayerState { return this.state; }
  getCurrentTrack(): Track | null { return this.state.track; }
  getPlaylist(): PlaylistData | null { return this.playlist; }
  getQueue(): readonly Track[] { return this.queue.getTracks(); }

  destroy(): void {
    if (this.destroyed) return;
    this.persist();
    this.destroyed = true;
    this.loadToken += 1;
    for (const cleanup of this.audioCleanup.splice(0)) cleanup();
    if (this.audio) {
      this.audio.pause();
      this.audio.removeAttribute('src');
      try { this.audio.load(); } catch { /* noop */ }
      this.audio = null;
    }
    if (this.keyboardHandler && typeof document !== 'undefined') document.removeEventListener('keydown', this.keyboardHandler);
    this.keyboardHandler = null;
    this.mediaSession?.destroy();
    this.mediaSession = null;
    this.emitter.emit('destroy', undefined);
    this.emitter.clear();
  }

  private ensureAudio(): HTMLAudioElement {
    if (this.audio) return this.audio;
    if (typeof document === 'undefined') throw new Error('neirox requires a browser environment for playback.');
    const audio = document.createElement('audio');
    audio.preload = this.config.preload ?? 'metadata';
    audio.volume = this.state.volume;
    audio.muted = this.state.muted;
    audio.playbackRate = this.state.playbackRate;
    this.audio = audio;
    this.bindAudio(audio);
    return audio;
  }

  private bindAudio(audio: HTMLAudioElement): void {
    const listen = <K extends keyof HTMLMediaElementEventMap>(type: K, handler: (event: HTMLMediaElementEventMap[K]) => void) => {
      audio.addEventListener(type, handler as EventListener);
      this.audioCleanup.push(() => audio.removeEventListener(type, handler as EventListener));
    };

    listen('loadedmetadata', () => {
      const duration = this.getDuration();
      this.setState({ duration, status: audio.readyState >= 2 ? 'ready' : this.state.status });
      if (this.state.track) this.emitter.emit('loadedmetadata', { track: this.state.track, duration });
      this.emitter.emit('durationchange', { duration, track: this.state.track });
    });
    listen('canplay', () => {
      if (!this.state.track) return;
      if (this.state.status === 'loading' || this.state.status === 'buffering') this.setState({ status: 'ready' });
      this.emitter.emit('canplay', { track: this.state.track });
      this.emitter.emit('ready', { track: this.state.track });
    });
    listen('play', () => {
      if (!this.state.track) return;
      this.setState({ status: 'playing' });
      this.mediaSession?.setPlaybackState('playing');
      this.emitter.emit('play', { track: this.state.track });
    });
    listen('playing', () => {
      if (!this.state.track) return;
      this.setState({ status: 'playing' });
      this.emitter.emit('playing', { track: this.state.track });
    });
    listen('pause', () => {
      if (!this.state.track || audio.ended) return;
      this.setState({ status: 'paused' });
      this.mediaSession?.setPlaybackState('paused');
      this.emitter.emit('pause', { track: this.state.track });
    });
    listen('waiting', () => {
      if (!this.state.track) return;
      this.setState({ status: 'buffering' });
      this.emitter.emit('buffering', { track: this.state.track });
    });
    listen('timeupdate', () => {
      const currentTime = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
      const duration = this.getDuration();
      this.setState({ currentTime, duration });
      this.mediaSession?.setPosition(currentTime, duration, this.state.playbackRate);
      this.emitter.emit('timeupdate', { currentTime, duration, track: this.state.track });
    });
    listen('progress', () => {
      const duration = this.getDuration();
      let buffered = 0;
      if (audio.buffered.length) buffered = audio.buffered.end(audio.buffered.length - 1);
      this.setState({ buffered });
      this.emitter.emit('progress', { buffered, duration, track: this.state.track });
    });
    listen('seeking', () => this.emitter.emit('seeking', { currentTime: audio.currentTime, track: this.state.track }));
    listen('seeked', () => this.emitter.emit('seeked', { currentTime: audio.currentTime, track: this.state.track }));
    listen('ended', () => { void this.handleEnded(); });
    listen('error', () => {
      const code = audio.error?.code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED ? 'UNSUPPORTED_FORMAT' : 'MEDIA_ERROR';
      this.fail({
        code,
        message: audio.error?.message || 'Audio playback failed.',
        ...(this.state.track ? { track: this.state.track } : {})
      });
      if (this.config.skipOnError) void this.next();
    });
  }

  private async handleEnded(): Promise<void> {
    const track = this.state.track;
    if (!track) return;
    this.emitter.emit('ended', { track });
    if (this.state.loop === 'track') {
      this.seek(0);
      await this.play();
      return;
    }
    const index = this.queue.nextIndex(this.state.loop === 'playlist');
    if (index == null) {
      this.setState({ status: 'ended', currentTime: this.getDuration() });
      this.mediaSession?.setPlaybackState('none');
      this.persist();
      return;
    }
    const next = this.queue.setCurrentIndex(index);
    if (!next) return;
    await this.load(next);
    await this.play();
  }

  private installKeyboard(config: KeyboardConfig): void {
    if (typeof document === 'undefined' || config.enabled === false) return;
    const seekStep = config.seekStep ?? 5;
    const volumeStep = config.volumeStep ?? 0.05;
    this.keyboardHandler = (event) => {
      const target = event.target as HTMLElement | null;
      if (target?.matches('input, textarea, select, [contenteditable="true"]')) return;
      let handled = true;
      switch (event.key.toLowerCase()) {
        case ' ': void this.toggle(); break;
        case 'arrowleft': this.seekBy(-seekStep); break;
        case 'arrowright': this.seekBy(seekStep); break;
        case 'arrowup': this.setVolume(this.state.volume + volumeStep); break;
        case 'arrowdown': this.setVolume(this.state.volume - volumeStep); break;
        case 'm': this.setMuted(!this.state.muted); break;
        case 'n': void this.next(); break;
        case 'p': void this.previous(); break;
        default: handled = false;
      }
      if (handled) event.preventDefault();
    };
    document.addEventListener('keydown', this.keyboardHandler);
  }

  private validatePlaylist(playlist: PlaylistData): void {
    if (!playlist || !Array.isArray(playlist.tracks)) throw new TypeError('Playlist must contain a tracks array.');
    for (const track of playlist.tracks) this.validateTrack(track);
  }

  private validateTrack(track: Track): void {
    if (!track || typeof track.id !== 'string' || !track.id || typeof track.src !== 'string' || !track.src || typeof track.title !== 'string' || !track.title) {
      const error: PlayerError = { code: 'INVALID_TRACK', message: 'A track requires non-empty id, src, and title strings.' };
      this.fail(error);
      throw new TypeError(error.message);
    }
  }

  private getDuration(): number {
    const value = this.audio?.duration;
    if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return value;
    const metadataDuration = this.state.track?.duration;
    return typeof metadataDuration === 'number' && Number.isFinite(metadataDuration) ? metadataDuration : this.state.duration;
  }

  private setState(patch: Partial<PlayerState>): void {
    this.state = Object.freeze({ ...this.state, ...patch });
    this.emitter.emit('statechange', this.state);
  }

  private clearErrorAndSet(patch: Partial<PlayerState>): void {
    const next = { ...this.state, ...patch } as PlayerState & { error?: PlayerError };
    delete next.error;
    this.state = Object.freeze(next);
    this.emitter.emit('statechange', this.state);
  }

  private fail(error: PlayerError): void {
    this.setState({ status: 'error', error });
    this.emitter.emit('error', error);
  }

  private persist(): void {
    if (!this.persistence) return;
    this.persistence.write({
      ...(this.state.track ? { trackId: this.state.track.id } : {}),
      currentTime: this.state.currentTime,
      volume: this.state.volume,
      muted: this.state.muted,
      shuffle: this.state.shuffle,
      loop: this.state.loop
    });
  }

  private assertAlive(): void {
    if (this.destroyed) throw new Error('Player has been destroyed.');
  }
}
