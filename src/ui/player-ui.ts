import type { Player } from '../core/player.js';
import type { PlayerControl, PlayerPosition, PlayerState, PlayerUIConfig, PlayerUIMode, Track } from '../types/index.js';
import { formatTime } from '../utils/time.js';

const DEFAULT_CONTROLS: PlayerControl[] = ['previous', 'play', 'next', 'progress', 'time', 'volume', 'shuffle', 'loop', 'playlist', 'expand'];

const icon = (name: 'play' | 'pause' | 'previous' | 'next' | 'shuffle' | 'loop' | 'list' | 'expand' | 'collapse' | 'volume' | 'muted'): string => {
  const common = 'viewBox="0 0 24 24" aria-hidden="true" focusable="false"';
  const paths: Record<string, string> = {
    play: '<path d="M8 5v14l11-7z"/>',
    pause: '<path d="M7 5h4v14H7zm6 0h4v14h-4z"/>',
    previous: '<path d="M6 5h2v14H6zm3 7 9 7V5z"/>',
    next: '<path d="M16 5h2v14h-2zM6 5v14l9-7z"/>',
    shuffle: '<path d="M16 3h5v5l-2-2-4.5 4.5-1.5-1.5L17.5 4.5zM3 6h4c2.5 0 4.2 1.5 5.6 3.1l-1.5 1.4C9.9 9.2 8.8 8 7 8H3zm0 10h4c1.8 0 2.9-1.2 4.1-2.5l4.4-4.5 1.5 1.5-4.4 4.5C11.2 16.5 9.5 18 7 18H3zm13-1 2-2v3h3v2h-3v3l-2-2 3-3z"/>',
    loop: '<path d="M7 7h9V4l4 4-4 4V9H7a3 3 0 0 0-3 3v1H2v-1a5 5 0 0 1 5-5zm10 10H8v3l-4-4 4-4v3h9a3 3 0 0 0 3-3v-1h2v1a5 5 0 0 1-5 5z"/>',
    list: '<path d="M4 6h2v2H4zm4 0h12v2H8zM4 11h2v2H4zm4 0h12v2H8zM4 16h2v2H4zm4 0h12v2H8z"/>',
    expand: '<path d="M4 9V4h5v2H6v3zm11-5h5v5h-2V6h-3zM4 15h2v3h3v2H4zm14 0h2v5h-5v-2h3z"/>',
    collapse: '<path d="M9 4v5H4V7h3V4zm6 0h2v3h3v2h-5zM4 15h5v5H7v-3H4zm11 0h5v2h-3v3h-2z"/>',
    volume: '<path d="M4 9v6h4l5 4V5L8 9zm11.5 1.2v3.6a3 3 0 0 0 0-3.6zm0-4v2.1a5 5 0 0 1 0 7.4v2.1a7 7 0 0 0 0-11.6z"/>',
    muted: '<path d="M4 9v6h4l5 4V5L8 9zm12.4 1.6L18 9l1.4 1.4L21 8.8l1.2 1.2-1.6 1.6 1.6 1.6-1.2 1.2-1.6-1.6-1.6 1.6-1.2-1.2 1.6-1.6-1.6-1.6z"/>'
  };
  return `<svg ${common}>${paths[name] ?? ''}</svg>`;
};

export class PlayerUI {
  private config: PlayerUIConfig;
  private root: HTMLElement | null = null;
  private mountTarget: HTMLElement | null = null;
  private expanded = false;
  private playlistOpen = false;
  private unsubscribers: Array<() => void> = [];
  private resizeObserver: ResizeObserver | null = null;
  private raf = 0;
  private configuredMode: PlayerUIMode;
  private mode: PlayerUIMode;
  private position: PlayerPosition;

  private artworkEl: HTMLImageElement | null = null;
  private titleEl: HTMLElement | null = null;
  private artistEl: HTMLElement | null = null;
  private playButton: HTMLButtonElement | null = null;
  private progressEl: HTMLInputElement | null = null;
  private currentTimeEl: HTMLElement | null = null;
  private durationEl: HTMLElement | null = null;
  private volumeEl: HTMLInputElement | null = null;
  private muteButton: HTMLButtonElement | null = null;
  private shuffleButton: HTMLButtonElement | null = null;
  private loopButton: HTMLButtonElement | null = null;
  private playlistEl: HTMLElement | null = null;
  private expandButton: HTMLButtonElement | null = null;

  constructor(private readonly player: Player, config: PlayerUIConfig = {}) {
    this.config = config;
    this.configuredMode = config.mode ?? 'bar';
    this.mode = this.configuredMode;
    this.position = config.position ?? 'inline';
  }

  mount(target?: string | HTMLElement): void {
    this.unmount();
    if (typeof document === 'undefined') throw new Error('PlayerUI requires a browser DOM.');
    this.mountTarget = this.resolveTarget(target ?? this.config.target);
    this.root = document.createElement('section');
    this.root.className = 'nx-player';
    this.root.setAttribute('role', 'region');
    this.root.setAttribute('aria-label', 'Music player');
    this.mountTarget.appendChild(this.root);
    this.applyLayout();
    this.render();
    this.bindPlayer();
    this.installResponsiveMode();
    this.update(this.player.getState());
  }

  unmount(): void {
    this.stopProgressLoop();
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    for (const off of this.unsubscribers.splice(0)) off();
    this.root?.remove();
    this.root = null;
    this.mountTarget = null;
    this.clearRefs();
  }

  destroy(): void { this.unmount(); }

  setMode(mode: PlayerUIMode): void {
    this.configuredMode = mode;
    this.mode = mode;
    this.renderPreservingState();
  }

  getMode(): PlayerUIMode { return this.mode; }

  setPosition(position: PlayerPosition): void {
    this.position = position;
    this.applyLayout();
  }

  getPosition(): PlayerPosition { return this.position; }

  setTheme(theme: 'light' | 'dark' | 'auto'): void {
    this.config = { ...this.config, theme };
    if (this.root) this.root.dataset.theme = theme;
  }

  getTheme(): 'light' | 'dark' | 'auto' { return this.config.theme ?? 'auto'; }

  expand(): void {
    if (!this.config.expandable) return;
    this.expanded = true;
    this.mode = this.config.expandedMode ?? 'full';
    this.renderPreservingState();
  }

  collapse(): void {
    if (!this.config.expandable) return;
    this.expanded = false;
    this.mode = this.config.collapsedMode ?? this.configuredMode;
    this.renderPreservingState();
  }

  toggleExpanded(): void { this.expanded ? this.collapse() : this.expand(); }

  private bindPlayer(): void {
    this.unsubscribers.push(
      this.player.subscribe((state) => this.update(state)),
      this.player.on('playlistchange', () => this.renderPlaylist()),
      this.player.on('queuechange', () => this.renderPlaylist()),
      this.player.on('trackchange', () => this.renderPlaylist())
    );
  }

  private render(): void {
    if (!this.root) return;
    this.clearRefs();
    this.root.replaceChildren();
    this.root.dataset.mode = this.mode;
    this.root.dataset.theme = this.config.theme ?? 'auto';

    const main = document.createElement('div');
    main.className = 'nx-main';
    main.append(this.buildTrackInfo(), this.buildControls());
    this.root.appendChild(main);

    if (this.mode === 'playlist' || this.playlistOpen || this.config.playlist === true) {
      const playlist = document.createElement('div');
      playlist.className = 'nx-playlist';
      this.playlistEl = playlist;
      this.root.appendChild(playlist);
      this.renderPlaylist();
    }
  }

  private buildTrackInfo(): HTMLElement {
    const info = document.createElement('div');
    info.className = 'nx-track';

    if (this.config.artwork !== false) {
      const artwork = document.createElement('img');
      artwork.className = 'nx-artwork';
      artwork.alt = '';
      artwork.loading = 'lazy';
      artwork.addEventListener('error', () => {
        const fallback = typeof this.config.artwork === 'object' ? this.config.artwork.fallback : undefined;
        if (fallback && artwork.src !== new URL(fallback, document.baseURI).href) artwork.src = fallback;
        else artwork.hidden = true;
      });
      this.artworkEl = artwork;
      info.appendChild(artwork);
    }

    const meta = document.createElement('div');
    meta.className = 'nx-meta';
    const title = document.createElement('div');
    title.className = 'nx-title';
    title.textContent = 'No track';
    const artist = document.createElement('div');
    artist.className = 'nx-artist';
    artist.textContent = '—';
    this.titleEl = title;
    this.artistEl = artist;
    meta.append(title, artist);
    info.appendChild(meta);
    return info;
  }

  private buildControls(): HTMLElement {
    const controls = document.createElement('div');
    controls.className = 'nx-controls';
    const enabled = new Set(this.config.controls ?? DEFAULT_CONTROLS);

    const primary = document.createElement('div');
    primary.className = 'nx-primary';
    if (enabled.has('shuffle')) primary.appendChild(this.actionButton('Shuffle', icon('shuffle'), () => this.player.setShuffle(!this.player.getState().shuffle), (button) => this.shuffleButton = button));
    if (enabled.has('previous')) primary.appendChild(this.actionButton('Previous track', icon('previous'), () => { void this.player.previous(); }));
    if (enabled.has('play')) primary.appendChild(this.actionButton('Play', icon('play'), () => { void this.player.toggle(); }, (button) => { button.classList.add('nx-play'); this.playButton = button; }));
    if (enabled.has('next')) primary.appendChild(this.actionButton('Next track', icon('next'), () => { void this.player.next(); }));
    if (enabled.has('loop')) primary.appendChild(this.actionButton('Loop', icon('loop'), () => this.cycleLoop(), (button) => this.loopButton = button));
    controls.appendChild(primary);

    if (enabled.has('progress') && this.mode !== 'minimal' && this.mode !== 'mini') {
      const progressWrap = document.createElement('div');
      progressWrap.className = 'nx-progress-row';
      const current = document.createElement('span'); current.className = 'nx-time'; current.textContent = '0:00';
      const range = document.createElement('input');
      range.className = 'nx-progress'; range.type = 'range'; range.min = '0'; range.max = '0'; range.step = '0.01'; range.value = '0';
      range.setAttribute('aria-label', 'Seek');
      range.addEventListener('input', () => this.player.seek(Number(range.value)));
      const duration = document.createElement('span'); duration.className = 'nx-time'; duration.textContent = '0:00';
      this.currentTimeEl = current; this.progressEl = range; this.durationEl = duration;
      progressWrap.append(current, range, duration);
      controls.appendChild(progressWrap);
    }

    if (this.mode !== 'minimal') {
      const secondary = document.createElement('div');
      secondary.className = 'nx-secondary';
      if (enabled.has('volume')) {
        const mute = this.actionButton('Mute', icon('volume'), () => this.player.setMuted(!this.player.getState().muted), (button) => this.muteButton = button);
        const volume = document.createElement('input');
        volume.className = 'nx-volume'; volume.type = 'range'; volume.min = '0'; volume.max = '1'; volume.step = '0.01';
        volume.setAttribute('aria-label', 'Volume');
        volume.addEventListener('input', () => this.player.setVolume(Number(volume.value)));
        this.volumeEl = volume;
        secondary.append(mute, volume);
      }
      if (enabled.has('playlist')) secondary.appendChild(this.actionButton('Playlist', icon('list'), () => this.togglePlaylist()));
      if (enabled.has('expand') && this.config.expandable) secondary.appendChild(this.actionButton('Expand player', icon('expand'), () => this.toggleExpanded(), (button) => this.expandButton = button));
      controls.appendChild(secondary);
    }
    return controls;
  }

  private actionButton(label: string, markup: string, action: () => void, capture?: (button: HTMLButtonElement) => void): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'nx-control';
    button.setAttribute('aria-label', label);
    button.innerHTML = markup;
    button.addEventListener('click', action);
    capture?.(button);
    return button;
  }

  private update(state: PlayerState): void {
    const track = state.track;
    if (this.titleEl) this.titleEl.textContent = track?.title ?? 'No track';
    if (this.artistEl) this.artistEl.textContent = track?.artist ?? track?.album ?? '—';
    if (this.artworkEl) {
      const src = track?.artwork;
      if (src) { this.artworkEl.src = src; this.artworkEl.hidden = false; }
      else { this.artworkEl.removeAttribute('src'); this.artworkEl.hidden = true; }
    }
    if (this.root && track?.accentColor) this.root.style.setProperty('--player-accent', track.accentColor);
    else this.root?.style.removeProperty('--player-accent');

    if (this.playButton) {
      const playing = state.status === 'playing';
      this.playButton.innerHTML = icon(playing ? 'pause' : 'play');
      this.playButton.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    }
    if (this.progressEl) {
      this.progressEl.max = String(Math.max(0, state.duration));
      if (document.activeElement !== this.progressEl) this.progressEl.value = String(Math.min(state.currentTime, state.duration || state.currentTime));
      this.progressEl.style.setProperty('--nx-buffered', state.duration > 0 ? `${Math.min(100, state.buffered / state.duration * 100)}%` : '0%');
    }
    if (this.currentTimeEl) this.currentTimeEl.textContent = formatTime(state.currentTime);
    if (this.durationEl) this.durationEl.textContent = formatTime(state.duration);
    if (this.volumeEl && document.activeElement !== this.volumeEl) this.volumeEl.value = String(state.volume);
    if (this.muteButton) {
      this.muteButton.innerHTML = icon(state.muted || state.volume === 0 ? 'muted' : 'volume');
      this.muteButton.setAttribute('aria-label', state.muted ? 'Unmute' : 'Mute');
    }
    if (this.shuffleButton) {
      this.shuffleButton.dataset.active = String(state.shuffle);
      this.shuffleButton.setAttribute('aria-pressed', String(state.shuffle));
    }
    if (this.loopButton) {
      this.loopButton.dataset.active = String(state.loop !== 'none');
      this.loopButton.dataset.loop = state.loop;
      this.loopButton.setAttribute('aria-label', `Loop: ${state.loop}`);
      this.loopButton.setAttribute('aria-pressed', String(state.loop !== 'none'));
    }
    if (this.expandButton) {
      this.expandButton.innerHTML = icon(this.expanded ? 'collapse' : 'expand');
      this.expandButton.setAttribute('aria-label', this.expanded ? 'Collapse player' : 'Expand player');
    }
    this.root?.setAttribute('aria-busy', String(state.status === 'loading' || state.status === 'buffering'));
    if (state.status === 'playing') this.startProgressLoop(); else this.stopProgressLoop();
  }

  private renderPlaylist(): void {
    if (!this.playlistEl) return;
    const tracks = this.player.getQueue();
    const current = this.player.getCurrentTrack();
    const fragment = document.createDocumentFragment();
    for (const track of tracks) fragment.appendChild(this.playlistRow(track, track.id === current?.id));
    this.playlistEl.replaceChildren(fragment);
  }

  private playlistRow(track: Track, active: boolean): HTMLElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'nx-playlist-item';
    button.dataset.active = String(active);
    button.setAttribute('aria-current', active ? 'true' : 'false');
    button.addEventListener('click', () => { void this.player.selectTrack(track.id).then(() => this.player.play()); });

    const text = document.createElement('span');
    text.className = 'nx-playlist-meta';
    const title = document.createElement('strong'); title.textContent = track.title;
    const artist = document.createElement('span'); artist.textContent = track.artist ?? track.album ?? '';
    text.append(title, artist);
    const duration = document.createElement('span');
    duration.className = 'nx-playlist-duration'; duration.textContent = track.duration ? formatTime(track.duration) : '';
    button.append(text, duration);
    return button;
  }

  private togglePlaylist(): void {
    this.playlistOpen = !this.playlistOpen;
    this.renderPreservingState();
  }

  private cycleLoop(): void {
    const current = this.player.getState().loop;
    this.player.setLoop(current === 'none' ? 'playlist' : current === 'playlist' ? 'track' : 'none');
  }

  private renderPreservingState(): void {
    if (!this.root) return;
    this.render();
    this.applyLayout();
    this.update(this.player.getState());
  }

  private applyLayout(): void {
    if (!this.root) return;
    this.root.dataset.position = this.position;
    this.root.classList.toggle('nx-fixed', this.position !== 'inline');
    const x = this.config.offset?.x ?? 20;
    const y = this.config.offset?.y ?? 20;
    this.root.style.setProperty('--nx-offset-x', `${x}px`);
    this.root.style.setProperty('--nx-offset-y', `${y}px`);
  }

  private installResponsiveMode(): void {
    if (!this.root || !this.config.responsive || typeof ResizeObserver === 'undefined') return;
    const observed = this.position === 'inline' ? (this.mountTarget ?? this.root) : document.documentElement;
    this.resizeObserver = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? window.innerWidth;
      const responsive = this.config.responsive;
      if (!responsive || this.expanded) return;
      const next = width < 640 ? responsive.mobile : width < 1024 ? responsive.tablet : responsive.desktop;
      const target = next ?? this.configuredMode;
      if (target !== this.mode) { this.mode = target; this.renderPreservingState(); }
    });
    this.resizeObserver.observe(observed);
  }

  private startProgressLoop(): void {
    if (this.raf || typeof requestAnimationFrame === 'undefined') return;
    const tick = () => {
      if (this.player.getState().status !== 'playing' || !this.root) { this.raf = 0; return; }
      const state = this.player.getState();
      if (this.currentTimeEl) this.currentTimeEl.textContent = formatTime(state.currentTime);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  private stopProgressLoop(): void {
    if (this.raf && typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private resolveTarget(target?: string | HTMLElement): HTMLElement {
    if (target instanceof HTMLElement) return target;
    if (typeof target === 'string') {
      const found = document.querySelector<HTMLElement>(target);
      if (!found) throw new Error(`PlayerUI target not found: ${target}`);
      return found;
    }
    return document.body;
  }

  private clearRefs(): void {
    this.artworkEl = this.titleEl = this.artistEl = this.currentTimeEl = this.durationEl = this.playlistEl = null;
    this.playButton = this.progressEl = this.volumeEl = this.muteButton = this.shuffleButton = this.loopButton = this.expandButton = null;
  }
}
