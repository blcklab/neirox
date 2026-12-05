import { clamp } from '../utils/clamp.js';
import { Emitter, type EventHandler } from '../utils/emitter.js';
import type {
  KeyboardConfig,
  LoopMode,
  PlayerConfig,
  PlayerError,
  PlayerEventMap,
  PlayerState,
  PlaylistCollectionData,
  PlaylistData,
  CreatePlaylistInput,
  PlaylistSelectionOptions,
  RssLoadOptions,
  ExternalPlaylistSource,
  Track,
  TrackSourceType
} from '../types/index.js';
import { PlayerQueue } from './queue.js';
import { PlaylistCollection } from './playlists.js';
import { PlayerPersistence, type PersistedPlayerState } from './persistence.js';
import { PlayerMediaSession } from './media-session.js';
import { getTrackSourceType } from '../types/source.js';
import { applyRssProxy, parseRssPlaylist } from '../sources/rss.js';
import { YouTubePlayback } from '../sources/youtube.js';
import { SoundCloudPlayback } from '../sources/soundcloud.js';
import type { ExternalPlayback, ExternalPlaybackCallbacks } from '../sources/playback.js';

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
  private readonly playlistCollection: PlaylistCollection;

  private readonly emitter = new Emitter<PlayerEventMap>();
  private readonly config: PlayerConfig;
  private state: PlayerState;
  private playlist: PlaylistData | null = null;
  private readonly playlistSessions = new Map<string, { trackId?: string; currentTime: number }>();
  private audio: HTMLAudioElement | null = null;
  private youtube: YouTubePlayback | null = null;
  private youtubeTarget: HTMLElement | null = null;
  private soundcloud: SoundCloudPlayback | null = null;
  private soundcloudTarget: HTMLElement | null = null;
  private playbackKind: TrackSourceType = 'audio';
  private previousRate = 1;
  private destroyed = false;
  private loadToken = 0;
  private pendingSeekTime: number | null = null;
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
    this.playlistCollection = new PlaylistCollection((playlists, activePlaylistId) => {
      this.emitter.emit('playlistschange', { playlists, activePlaylistId });
    });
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
    if (config.source) void this.loadSource(config.source).then(() => {
      if (config.autoplay) void this.play();
    });
    else if (config.playlists) void this.loadPlaylists(config.playlists, config.activePlaylistId).then(() => {
      if (config.autoplay) void this.play();
    });
    else if (config.playlist) void this.loadPlaylist(config.playlist).then(() => {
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
    const playlist = await this.resolvePlaylist(input);
    if (!playlist) return;
    this.validatePlaylist(playlist);
    this.playlistSessions.clear();
    const normalized = this.playlistCollection.setPlaylists([playlist], playlist.id) ?? playlist;
    await this.activatePlaylist(normalized, { applyPersistence: true, restoreSession: false });
  }

  async loadPlaylists(
    input: PlaylistCollectionData | PlaylistData[] | string,
    activePlaylistId?: string
  ): Promise<void> {
    this.assertAlive();
    let collection: PlaylistCollectionData | PlaylistData[];
    if (typeof input === 'string') {
      try {
        const response = await fetch(input);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        collection = await response.json() as PlaylistCollectionData | PlaylistData[];
      } catch (cause) {
        this.fail({ code: 'NETWORK_ERROR', message: `Failed to load playlists: ${input}`, cause });
        return;
      }
    } else {
      collection = input;
    }

    const playlists = Array.isArray(collection) ? collection : collection.playlists;
    if (!Array.isArray(playlists)) throw new TypeError('Playlist collection must contain a playlists array.');
    for (const playlist of playlists) this.validatePlaylist(playlist);

    const requestedActiveId = activePlaylistId ?? (Array.isArray(collection) ? undefined : collection.activePlaylistId);
    const active = this.playlistCollection.setPlaylists(playlists, requestedActiveId);
    this.playlistSessions.clear();

    if (!active) {
      this.playlist = null;
      this.queue.clear();
      this.setState({ status: 'idle', track: null, currentIndex: -1, currentTime: 0, duration: 0, buffered: 0 });
      return;
    }

    await this.activatePlaylist(active, { applyPersistence: true, restoreSession: false });
  }

  async loadSource(source: ExternalPlaylistSource): Promise<PlaylistData | null> {
    this.assertAlive();
    if (source.type === 'rss') return this.loadRss(source.url, source.options ?? {});
    return null;
  }

  async loadRss(url: string, options: RssLoadOptions = {}): Promise<PlaylistData | null> {
    this.assertAlive();
    const sourcesConfig = this.config.sources === false ? undefined : this.config.sources;
    const rssConfig = sourcesConfig?.rss === false ? undefined : sourcesConfig?.rss;
    if (this.config.sources === false || sourcesConfig?.rss === false) {
      throw new Error('RSS sources are disabled in PlayerConfig.sources.');
    }

    const proxy = options.proxy ?? rssConfig?.proxy;
    const requestUrl = applyRssProxy(url, proxy);
    const fetcher = options.fetcher ?? ((input: string) => fetch(input));
    let response: Response;
    try {
      response = await fetcher(requestUrl);
    } catch (cause) {
      this.fail({ code: 'NETWORK_ERROR', message: `Failed to load RSS feed: ${url}`, cause });
      return null;
    }
    if (!response.ok) {
      this.fail({ code: 'NETWORK_ERROR', message: `Failed to load RSS feed: ${url} (HTTP ${response.status})` });
      return null;
    }

    let playlist: PlaylistData;
    try {
      playlist = parseRssPlaylist(await response.text(), {
        ...(options.id ? { id: options.id } : {}),
        ...(options.title ? { title: options.title } : {}),
        ...(options.description ? { description: options.description } : {}),
        ...(options.artwork ? { artwork: options.artwork } : {}),
        sourceUrl: url
      });
    } catch (cause) {
      this.fail({ code: 'SOURCE_ERROR', message: `Failed to parse RSS feed: ${url}`, cause });
      return null;
    }

    const existing = this.playlistCollection.get(playlist.id ?? '');
    let result: PlaylistData;
    if (existing) {
      const activeId = this.getActivePlaylistId() ?? undefined;
      const all = this.playlistCollection.getAll().map((item) => item.id === existing.id ? playlist : item);
      this.playlistCollection.setPlaylists(all, activeId);
      result = this.playlistCollection.get(playlist.id!) ?? playlist;
    } else {
      result = this.playlistCollection.add(playlist);
      this.emitter.emit('playlistcreated', { playlist: result });
    }

    if (options.select ?? true) {
      const autoplay = options.autoplay ?? false;
      if (this.playlist?.id === result.id) {
        this.rememberPlaylistSession();
        await this.activatePlaylist(result, { applyPersistence: false, restoreSession: true });
        if (autoplay && result.tracks.length) await this.play();
      } else {
        await this.selectPlaylist(result.id!, { autoplay, restoreSession: false });
      }
    }
    return result;
  }

  setYouTubeTarget(target: string | HTMLElement | null): void {
    this.youtubeTarget = typeof target === 'string'
      ? (typeof document !== 'undefined' ? document.querySelector<HTMLElement>(target) : null)
      : target;
    this.youtube?.setTarget(this.youtubeTarget);
  }

  setSoundCloudTarget(target: string | HTMLElement | null): void {
    const previousTarget = this.soundcloudTarget;
    this.soundcloudTarget = typeof target === 'string' ? (typeof document !== 'undefined' ? document.querySelector<HTMLElement>(target) : null) : target;
    // A widget cannot safely be reparented. The next play recreates it.
    if (this.soundcloud && previousTarget !== this.soundcloudTarget) {
      ++this.loadToken;
      this.soundcloud.destroy();
      this.soundcloud = null;
      if (this.state.track && this.playbackKind === 'soundcloud') this.setState({ status: 'paused' });
    }
  }

  getActiveSourceType(): TrackSourceType | null {
    return this.state.track ? getTrackSourceType(this.state.track) : null;
  }

  async selectPlaylist(id: string, options: PlaylistSelectionOptions = {}): Promise<boolean> {
    this.assertAlive();
    const next = this.playlistCollection.get(id);
    if (!next) return false;
    const previousPlaylistId = this.playlist?.id ?? this.playlistCollection.getActiveId();
    if (previousPlaylistId === id && this.playlist?.id === id) return true;

    if (this.playlist?.id) this.rememberPlaylistSession();
    const continuePlayback = options.autoplay ?? this.state.status === 'playing';
    this.pauseActiveBackend();
    this.playlistCollection.select(id);
    await this.activatePlaylist(next, { applyPersistence: false, restoreSession: options.restoreSession ?? true });
    this.emitter.emit('activeplaylistchange', { playlist: next, previousPlaylistId });
    if (continuePlayback && next.tracks.length) await this.play();
    return true;
  }

  async createPlaylist(input: CreatePlaylistInput, options: { select?: boolean; autoplay?: boolean } = {}): Promise<PlaylistData> {
    this.assertAlive();
    if (!input || typeof input.title !== 'string' || !input.title.trim()) {
      throw new TypeError('A playlist title is required.');
    }
    for (const track of input.tracks ?? []) this.validateTrack(track);
    const playlist = this.playlistCollection.create({ ...input, title: input.title.trim(), tracks: [...(input.tracks ?? [])] });
    this.emitter.emit('playlistcreated', { playlist });
    if (options.select ?? true) await this.selectPlaylist(playlist.id!, { ...(options.autoplay !== undefined ? { autoplay: options.autoplay } : {}), restoreSession: false });
    return playlist;
  }

  async addTrackToPlaylist(track: Track, playlistId = this.getActivePlaylistId()): Promise<boolean> {
    this.assertAlive();
    this.validateTrack(track);
    if (!playlistId) return false;
    const playlist = this.playlistCollection.get(playlistId);
    if (!playlist) return false;
    if (playlist.tracks.some((item) => item.id === track.id)) throw new TypeError(`Duplicate track id in playlist ${playlistId}: ${track.id}`);
    const added = this.playlistCollection.addTrack(playlistId, track);
    if (!added) return false;
    if (playlistId === this.getActivePlaylistId()) {
      this.queue.add(track);
      if (!this.state.track) await this.load(track);
      if (this.playlist) this.emitter.emit('playlistchange', { playlist: this.playlist });
    }
    return true;
  }

  async removePlaylist(id: string): Promise<boolean> {
    this.assertAlive();
    const wasPlaying = this.state.status === 'playing';
    const currentId = this.playlistCollection.getActiveId();
    if (currentId === id) this.rememberPlaylistSession();
    const result = this.playlistCollection.remove(id);
    if (!result.removed) return false;
    this.playlistSessions.delete(id);
    this.emitter.emit('playlistremoved', { playlist: result.removed });

    if (!result.activeChanged) return true;
    const next = this.playlistCollection.getActive();
    if (!next) {
      this.pauseActiveBackend();
      ++this.loadToken;
      this.soundcloud?.destroy();
      this.soundcloud = null;
      this.playlist = null;
      this.queue.clear();
      this.setState({ status: 'idle', track: null, currentIndex: -1, currentTime: 0, duration: 0, buffered: 0 });
      return true;
    }

    this.pauseActiveBackend();
    await this.activatePlaylist(next, { applyPersistence: false, restoreSession: true });
    this.emitter.emit('activeplaylistchange', { playlist: next, previousPlaylistId: id });
    if (wasPlaying && next.tracks.length) await this.play();
    return true;
  }

  async load(track: Track): Promise<void> {
    this.assertAlive();
    this.validateTrack(track);
    const token = ++this.loadToken;
    this.pendingSeekTime = null;
    const kind = getTrackSourceType(track);
    const previousKind = this.playbackKind;
    this.playbackKind = kind;
    // SoundCloud is isolated per track. Remove its widget before publishing the new state.
    this.soundcloud?.destroy();
    this.soundcloud = null;
    if (kind !== 'youtube' && this.youtube) {
      if (kind === 'soundcloud' || this.state.status === 'loading') {
        this.youtube.destroy();
        this.youtube = null;
      } else this.youtube.pause();
    }
    if (kind !== 'audio') this.audio?.pause();
    if (kind === 'soundcloud' && previousKind !== 'soundcloud') this.previousRate = this.state.playbackRate;
    const playbackRate = kind === 'soundcloud' ? 1 : previousKind === 'soundcloud' ? this.previousRate : this.state.playbackRate;
    if (this.audio && this.audio.playbackRate !== playbackRate) this.audio.playbackRate = playbackRate;
    const index = this.queue.getTracks().findIndex((item) => item.id === track.id);
    if (index >= 0) this.queue.setCurrentIndex(index);

    this.clearErrorAndSet({
      status: 'loading',
      playbackRate,
      track,
      currentTime: 0,
      duration: Number.isFinite(track.duration) ? track.duration ?? 0 : 0,
      buffered: 0,
      currentIndex: this.queue.getCurrentIndex()
    });
    this.emitter.emit('loadstart', { track });
    this.emitter.emit('trackchange', { track, index: this.queue.getCurrentIndex() });
    this.emitter.emit('sourcechange', { track, type: kind });
    this.mediaSession?.setTrack(track);
    if (token !== this.loadToken || this.destroyed) return;

    if (kind !== 'audio') {
      try {
        const backend = kind === 'youtube' ? this.ensureYouTube() : this.ensureSoundCloud(token);
        // Settings are cached by SoundCloud even before READY.
        backend.setVolume(this.state.volume);
        backend.setMuted(this.state.muted);
        await backend.load(track);
        if (token !== this.loadToken || this.destroyed) return;
        backend.setVolume(this.state.volume);
        backend.setMuted(this.state.muted);
        backend.setPlaybackRate(this.state.playbackRate);
      } catch (cause) {
        if (token !== this.loadToken || this.destroyed) return;
        if (kind === 'soundcloud') { this.activeExternal()?.destroy(); this.soundcloud = null; }
        this.fail({ code: 'SOURCE_ERROR', message: `Failed to load ${kind === 'youtube' ? 'YouTube' : 'SoundCloud'} track: ${track.title}${cause instanceof Error ? ` (${cause.message})` : ''}`, track, cause });
      }
      this.persist();
      return;
    }

    const audio = this.ensureAudio();
    audio.src = track.source?.type === 'audio' && track.source.url ? track.source.url : track.src;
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

    if (this.playbackKind !== 'audio') {
      if (this.playbackKind === 'soundcloud' && !this.soundcloud && this.state.track) {
        const retryToken = this.loadToken + 1;
        const position = this.state.currentTime;
        await this.load(this.state.track);
        if (retryToken !== this.loadToken || this.destroyed || !this.soundcloud) return;
        if (position > 0) this.seek(position);
      }
      const token = this.loadToken;
      try {
        const backend = this.playbackKind === 'youtube' ? this.ensureYouTube() : this.activeExternal();
        if (!backend) return;
        await backend.play();
      } catch (cause) {
        if (token !== this.loadToken || this.destroyed) return;
        this.fail({
          code: 'SOURCE_ERROR',
          message: cause instanceof Error ? cause.message : 'External playback failed.',
          ...(this.state.track ? { track: this.state.track } : {}),
          cause
        });
      }
      return;
    }

    const audio = this.ensureAudio();
    this.applyPendingSeek(audio, this.getDuration());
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
    if (this.playbackKind !== 'audio') this.activeExternal()?.pause();
    else this.audio?.pause();
    if (this.state.track && this.state.status !== 'ended') this.setState({ status: 'paused' });
    this.persist();
  }

  async toggle(): Promise<void> {
    if (this.state.status === 'playing') this.pause();
    else await this.play();
  }

  stop(): void {
    if (this.destroyed) return;
    this.pendingSeekTime = null;
    if (this.playbackKind !== 'audio') this.activeExternal()?.stop();
    else {
      this.audio?.pause();
      if (this.audio) this.audio.currentTime = 0;
    }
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
    const token = this.loadToken + 1;
    await this.load(track);
    if (wasPlaying && token === this.loadToken && !this.destroyed && this.state.status !== 'error') await this.play();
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
    const token = this.loadToken + 1;
    await this.load(track);
    if (wasPlaying && token === this.loadToken && !this.destroyed && this.state.status !== 'error') await this.play();
  }

  seek(seconds: number): void {
    if (this.destroyed) return;
    const duration = this.getDuration();
    const target = clamp(Number.isFinite(seconds) ? seconds : 0, 0, duration > 0 ? duration : Number.MAX_SAFE_INTEGER);

    if (this.playbackKind !== 'audio') {
      this.activeExternal()?.seek(target);
      this.setState({ currentTime: target });
      this.emitter.emit('seek', { currentTime: target, track: this.state.track });
      this.emitter.emit('seeked', { currentTime: target, track: this.state.track });
      this.persist();
      return;
    }

    const audio = this.ensureAudio();
    this.pendingSeekTime = target;
    this.applyPendingSeek(audio, duration);
    this.setState({ currentTime: target });
    this.emitter.emit('seek', { currentTime: target, track: this.state.track });
    this.persist();
  }

  seekBy(seconds: number): void {
    this.seek(this.state.currentTime + seconds);
  }

  setVolume(volume: number): void {
    const next = clamp(volume, 0, 1);
    if (this.audio) this.audio.volume = next;
    this.youtube?.setVolume(next);
    this.soundcloud?.setVolume(next);
    this.setState({ volume: next });
    this.emitter.emit('volumechange', { volume: next, muted: this.state.muted });
    this.persist();
  }

  setMuted(muted: boolean): void {
    if (this.audio) this.audio.muted = muted;
    this.youtube?.setMuted(muted);
    this.soundcloud?.setMuted(muted);
    this.setState({ muted });
    this.emitter.emit('volumechange', { volume: this.state.volume, muted });
    this.persist();
  }

  mute(): void { this.setMuted(true); }
  unmute(): void { this.setMuted(false); }

  setPlaybackRate(rate: number): void {
    if (!Number.isFinite(rate) || rate <= 0 || this.playbackKind === 'soundcloud') return;
    if (this.audio) this.audio.playbackRate = rate;
    this.youtube?.setPlaybackRate(rate);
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
    const token = this.loadToken + 1;
    await this.load(current);
    if (wasPlaying && token === this.loadToken && !this.destroyed && this.state.status !== 'error') await this.play();
  }

  getState(): PlayerState { return this.state; }
  getCurrentTrack(): Track | null { return this.state.track; }
  getPlaylist(): PlaylistData | null { return this.playlist; }
  getPlaylists(): readonly PlaylistData[] { return this.playlistCollection.getAll(); }
  getActivePlaylistId(): string | null { return this.playlistCollection.getActiveId(); }
  getQueue(): readonly Track[] { return this.queue.getTracks(); }
  /** Native audio element for browser integrations. Iframe playback does not use it. */
  getAudioElement(): HTMLAudioElement | null { return this.audio; }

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
    this.youtube?.destroy();
    this.youtube = null;
    this.youtubeTarget = null;
    this.soundcloud?.destroy();
    this.soundcloud = null;
    this.soundcloudTarget = null;
    if (this.keyboardHandler && typeof document !== 'undefined') document.removeEventListener('keydown', this.keyboardHandler);
    this.keyboardHandler = null;
    this.mediaSession?.destroy();
    this.mediaSession = null;
    this.emitter.emit('destroy', undefined);
    this.emitter.clear();
  }

  private ensureYouTube(): YouTubePlayback {
    if (this.youtube) return this.youtube;
    if (this.config.sources === false || this.config.sources?.youtube === false || this.config.sources?.youtube?.enabled === false) {
      throw new Error('YouTube sources are disabled in PlayerConfig.sources.');
    }
    const sourceConfig = this.config.sources?.youtube || {};
    this.youtube = new YouTubePlayback(sourceConfig, this.externalCallbacks('youtube'));
    this.youtube.setTarget(this.youtubeTarget ?? sourceConfig.target ?? null);
    return this.youtube;
  }

  private ensureSoundCloud(token: number): SoundCloudPlayback {
    if (this.soundcloud) return this.soundcloud;
    if (this.config.sources === false || this.config.sources?.soundcloud === false || this.config.sources?.soundcloud?.enabled === false) {
      throw new Error('SoundCloud sources are disabled in PlayerConfig.sources.');
    }
    const sourceConfig = this.config.sources?.soundcloud || {};
    this.soundcloud = new SoundCloudPlayback(sourceConfig, this.externalCallbacks('soundcloud', token));
    this.soundcloud.setTarget(this.soundcloudTarget);
    return this.soundcloud;
  }

  private activeExternal(): ExternalPlayback | null {
    return this.playbackKind === 'youtube' ? this.youtube : this.playbackKind === 'soundcloud' ? this.soundcloud : null;
  }

  private externalCallbacks(kind: 'youtube' | 'soundcloud', token?: number): ExternalPlaybackCallbacks {
    const active = () => !this.destroyed && this.playbackKind === kind && (token === undefined || token === this.loadToken) && Boolean(this.state.track);
    return {
      ready: (duration) => {
        if (!active() || !this.state.track) return;
        const shouldSignalReady = this.state.status === 'loading' || this.state.status === 'buffering';
        const resolvedDuration = duration || this.state.track.duration || this.state.duration;
        this.setState({ duration: resolvedDuration, ...(shouldSignalReady ? { status: 'ready' as const } : {}) });
        if (shouldSignalReady) {
          this.emitter.emit('loadedmetadata', { track: this.state.track, duration: resolvedDuration });
          this.emitter.emit('canplay', { track: this.state.track });
          this.emitter.emit('ready', { track: this.state.track });
        }
        this.emitter.emit('durationchange', { duration: resolvedDuration, track: this.state.track });
      },
      play: () => {
        if (!active() || !this.state.track) return;
        this.clearErrorAndSet({ status: 'playing' });
        this.mediaSession?.setPlaybackState('playing');
        this.emitter.emit('play', { track: this.state.track });
        this.emitter.emit('playing', { track: this.state.track });
      },
      pause: () => {
        if (!active() || !this.state.track || this.state.status === 'ended') return;
        this.setState({ status: 'paused' });
        this.mediaSession?.setPlaybackState('paused');
        this.emitter.emit('pause', { track: this.state.track });
      },
      buffering: () => {
        if (!active() || !this.state.track) return;
        this.setState({ status: 'buffering' });
        this.emitter.emit('buffering', { track: this.state.track });
      },
      time: (currentTime, duration, buffered) => {
        if (!active()) return;
        const resolvedDuration = duration || this.state.track?.duration || this.state.duration;
        this.setState({ currentTime, duration: resolvedDuration, buffered });
        this.mediaSession?.setPosition(currentTime, resolvedDuration, this.state.playbackRate);
        this.emitter.emit('timeupdate', { currentTime, duration: resolvedDuration, track: this.state.track });
        this.emitter.emit('progress', { buffered, duration: resolvedDuration, track: this.state.track });
      },
      ended: () => {
        if (active()) void this.handleEnded();
      },
      ratechange: (rate) => {
        if (!active() || !Number.isFinite(rate) || rate <= 0) return;
        this.setState({ playbackRate: rate });
        this.emitter.emit('ratechange', { playbackRate: rate });
      },
      error: (code, message) => {
        if (!active()) return;
        this.fail({
          code: code === 'AUTOPLAY_BLOCKED' ? 'PLAYBACK_BLOCKED' : 'SOURCE_ERROR',
          message,
          ...(this.state.track ? { track: this.state.track } : {})
        });
        if (this.config.skipOnError && code !== 'AUTOPLAY_BLOCKED') void this.next();
      }
    };
  }

  private pauseActiveBackend(): void {
    if (this.playbackKind !== 'audio') this.activeExternal()?.pause();
    else this.audio?.pause();
  }

  private ensureAudio(): HTMLAudioElement {
    if (this.audio) return this.audio;
    if (typeof document === 'undefined') throw new Error('neirox requires a browser environment for playback.');
    const audio = document.createElement('audio');
    if (this.config.audioCrossOrigin === 'anonymous') audio.crossOrigin = 'anonymous';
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
      const guarded = ((event: HTMLMediaElementEventMap[K]) => {
        if (this.playbackKind !== 'audio') return;
        handler(event);
      }) as EventListener;
      audio.addEventListener(type, guarded);
      this.audioCleanup.push(() => audio.removeEventListener(type, guarded));
    };

    listen('loadedmetadata', () => {
      const duration = this.getDuration();
      this.setState({ duration, status: audio.readyState >= 2 ? 'ready' : this.state.status });
      this.applyPendingSeek(audio, duration);
      if (this.state.track) this.emitter.emit('loadedmetadata', { track: this.state.track, duration });
      this.emitter.emit('durationchange', { duration, track: this.state.track });
    });
    listen('canplay', () => {
      if (!this.state.track) return;
      this.applyPendingSeek(audio, this.getDuration());
      if (this.state.status === 'loading' || this.state.status === 'buffering') this.setState({ status: 'ready' });
      this.emitter.emit('canplay', { track: this.state.track });
      this.emitter.emit('ready', { track: this.state.track });
    });
    listen('loadeddata', () => {
      this.applyPendingSeek(audio, this.getDuration());
    });
    listen('durationchange', () => {
      this.applyPendingSeek(audio, this.getDuration());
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
      if (this.pendingSeekTime != null && this.isSeekTargetReached(currentTime, this.pendingSeekTime)) {
        this.pendingSeekTime = null;
        this.persist();
      }

      // Never retry currentTime writes on the playback hot path. A remote
      // source may not be seekable yet, and repeatedly forcing currentTime on
      // every timeupdate can prevent normal playback from advancing. Pending
      // seeks are retried only by readiness/progress events.
      this.setState({ currentTime, duration });
      this.mediaSession?.setPosition(currentTime, duration, this.state.playbackRate);
      this.emitter.emit('timeupdate', { currentTime, duration, track: this.state.track });
    });
    listen('progress', () => {
      const duration = this.getDuration();
      let buffered = 0;
      if (audio.buffered.length) buffered = audio.buffered.end(audio.buffered.length - 1);
      this.setState({ buffered });
      this.applyPendingSeek(audio, duration);
      this.emitter.emit('progress', { buffered, duration, track: this.state.track });
    });
    listen('seeking', () => this.emitter.emit('seeking', { currentTime: audio.currentTime, track: this.state.track }));
    listen('seeked', () => {
      const currentTime = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
      if (this.pendingSeekTime != null && this.isSeekTargetReached(currentTime, this.pendingSeekTime)) {
        this.pendingSeekTime = null;
        this.setState({ currentTime });
        this.persist();
      }
      this.emitter.emit('seeked', { currentTime, track: this.state.track });
    });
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
    const token = this.loadToken + 1;
    await this.load(next);
    if (token === this.loadToken && !this.destroyed && this.state.status !== 'error') await this.play();
  }

  private async resolvePlaylist(input: PlaylistData | string): Promise<PlaylistData | null> {
    if (typeof input !== 'string') return input;
    try {
      const response = await fetch(input);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json() as PlaylistData;
    } catch (cause) {
      this.fail({ code: 'NETWORK_ERROR', message: `Failed to load playlist: ${input}`, cause });
      return null;
    }
  }

  private async activatePlaylist(
    playlist: PlaylistData,
    options: { applyPersistence: boolean; restoreSession: boolean }
  ): Promise<void> {
    this.playlist = playlist;
    const session = options.restoreSession && playlist.id ? this.playlistSessions.get(playlist.id) : undefined;
    let requestedTrackId = session?.trackId;
    let requestedTime = session?.currentTime ?? 0;

    const restore = options.applyPersistence ? this.pendingRestore : null;
    if (options.applyPersistence) this.pendingRestore = null;
    if (restore) {
      if (typeof restore.volume === 'number') this.setVolume(restore.volume);
      if (typeof restore.muted === 'boolean') this.setMuted(restore.muted);
      if (typeof restore.shuffle === 'boolean') this.setShuffle(restore.shuffle);
      if (restore.loop) this.setLoop(restore.loop);
      if (restore.trackId) requestedTrackId = restore.trackId;
      if (restore.currentTime && restore.currentTime > 0) requestedTime = restore.currentTime;
    }

    const initialIndex = requestedTrackId
      ? Math.max(0, playlist.tracks.findIndex((track) => track.id === requestedTrackId))
      : (playlist.tracks.length ? 0 : -1);
    this.queue.setTracks(playlist.tracks, initialIndex);
    this.emitter.emit('playlistchange', { playlist });

    if (!playlist.tracks.length) {
      this.pauseActiveBackend();
      ++this.loadToken;
      this.soundcloud?.destroy();
      this.soundcloud = null;
      this.setState({ status: 'idle', track: null, currentIndex: -1, currentTime: 0, duration: 0, buffered: 0 });
      return;
    }

    const track = this.queue.current() ?? playlist.tracks[0]!;
    await this.load(track);
    if (requestedTime > 0) this.seek(requestedTime);
  }

  private rememberPlaylistSession(): void {
    const id = this.playlist?.id;
    if (!id) return;
    this.playlistSessions.set(id, {
      ...(this.state.track ? { trackId: this.state.track.id } : {}),
      currentTime: this.state.currentTime
    });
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

  private applyPendingSeek(audio: HTMLAudioElement, duration: number): void {
    if (this.pendingSeekTime == null) return;
    const target = clamp(this.pendingSeekTime, 0, duration > 0 ? duration : Number.MAX_SAFE_INTEGER);

    // If the browser exposes seekable ranges, only assign currentTime once the
    // requested point is actually inside one of them. This avoids fighting
    // playback on progressive/non-range responses. Some browsers briefly
    // expose no ranges after metadata; in that case a single optimistic write
    // is still safe and later progress/canplay events can retry.
    if (audio.seekable.length > 0 && !this.isTimeSeekable(audio, target)) return;
    if (audio.readyState === 0 && !(duration > 0)) return;

    try {
      audio.currentTime = target;
      const actual = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
      if (this.isSeekTargetReached(actual, target)) {
        this.pendingSeekTime = null;
        this.setState({ currentTime: actual });
        this.persist();
      }
    } catch {
      // Keep it pending. Readiness/progress events will retry without blocking
      // the normal playback timeupdate path.
    }
  }

  private isTimeSeekable(audio: HTMLAudioElement, target: number): boolean {
    const epsilon = 0.35;
    for (let index = 0; index < audio.seekable.length; index += 1) {
      const start = audio.seekable.start(index);
      const end = audio.seekable.end(index);
      if (target >= start - epsilon && target <= end + epsilon) return true;
    }
    return false;
  }

  private isSeekTargetReached(actual: number, target: number): boolean {
    return Math.abs(actual - target) <= 0.35;
  }

  private getDuration(): number {
    if (this.playbackKind !== 'audio') {
      const value = this.activeExternal()?.getDuration();
      if (typeof value === 'number' && Number.isFinite(value) && value > 0) return value;
    } else {
      const value = this.audio?.duration;
      if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return value;
    }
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
