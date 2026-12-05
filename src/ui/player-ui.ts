import { renderText } from '@blcklab/sumijs/text';
import { mini as sumiMiniFont } from '@blcklab/sumijs/fonts/mini';
import type { Player } from '../core/player.js';
import type {
  PlayerControl,
  PlayerPosition,
  PlayerResizeHandle,
  PlayerState,
  PlayerSumiGradientConfig,
  PlayerSumiTitleConfig,
  PlayerSumiTitleEffect,
  PlayerSumiTitleLayout,
  PlayerTitleStyle,
  PlayerUIConfig,
  PlayerUIFeatures,
  PlayerUIMode,
  PlayerVisualizerInput,
  PlayerVisualizerType,
  PlaylistDisplay,
  Track
} from '../types/index.js';
import { formatTime } from '../utils/time.js';
import { PlayerVisualizer } from './visualizer.js';

const DEFAULT_CONTROLS: PlayerControl[] = [
  'previous',
  'play',
  'next',
  'progress',
  'time',
  'volume',
  'shuffle',
  'loop',
  'playlist',
  'expand'
];

type ResolvedFeatures = Required<PlayerUIFeatures>;

type WindowPoint = { x: number; y: number };
type WindowSize = { width: number; height: number };
type InteractionKind = 'drag' | 'resize';
type ResponsiveBucket = 'mobile' | 'tablet' | 'desktop';
type InteractionSession = {
  kind: InteractionKind;
  pointerId: number;
  startPointer: WindowPoint;
  startRect: DOMRect;
  handle?: PlayerResizeHandle;
  pendingPoint: WindowPoint;
  pendingSize?: WindowSize;
};

const MODE_FEATURES: Record<PlayerUIMode, ResolvedFeatures> = {
  minimal: { artwork: false, progress: false, time: false, volume: false, shuffle: false, loop: false, playlist: false },
  mini: { artwork: true, progress: false, time: false, volume: false, shuffle: false, loop: false, playlist: false },
  bar: { artwork: true, progress: true, time: true, volume: true, shuffle: true, loop: true, playlist: true },
  compact: { artwork: true, progress: true, time: false, volume: false, shuffle: false, loop: false, playlist: true },
  card: { artwork: true, progress: true, time: true, volume: true, shuffle: false, loop: true, playlist: true },
  full: { artwork: true, progress: true, time: true, volume: true, shuffle: true, loop: true, playlist: true },
  playlist: { artwork: true, progress: true, time: true, volume: true, shuffle: true, loop: true, playlist: true }
};

const icon = (name: 'play' | 'pause' | 'previous' | 'next' | 'shuffle' | 'loop' | 'list' | 'expand' | 'collapse' | 'volume' | 'muted' | 'close'): string => {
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
    muted: '<path d="M4 9v6h4l5 4V5L8 9zm12.4 1.6L18 9l1.4 1.4L21 8.8l1.2 1.2-1.6 1.6 1.6 1.6-1.2 1.2-1.6-1.6-1.6 1.6-1.2-1.2 1.6-1.6-1.6-1.6z"/>',
    close: '<path d="M6.7 5.3 12 10.6l5.3-5.3 1.4 1.4-5.3 5.3 5.3 5.3-1.4 1.4-5.3-5.3-5.3 5.3-1.4-1.4 5.3-5.3-5.3-5.3z"/>'
  };
  return `<svg ${common}>${paths[name] ?? ''}</svg>`;
};

export class PlayerUI {
  private config: PlayerUIConfig;
  private root: HTMLElement | null = null;
  private sourceSurfaceEl: HTMLElement | null = null;
  private visualizerSurfaceEl: HTMLElement | null = null;
  private readonly visualizer: PlayerVisualizer;
  private dragHandleEl: HTMLElement | null = null;
  private mountTarget: HTMLElement | null = null;
  private expansionOriginMode: PlayerUIMode | null = null;
  private lastNonExpandedMode: PlayerUIMode;
  private playlistOpen: boolean;
  private playlistWizardOpen = false;
  private playlistWizardStep = 0;
  private playlistWizardDraft: { title: string; description: string; tracks: Track[] } = { title: '', description: '', tracks: [] };
  private unsubscribers: Array<() => void> = [];
  private resizeObserver: ResizeObserver | null = null;
  private responsiveBucket: ResponsiveBucket | null = null;
  private responsiveModeLockBucket: ResponsiveBucket | null = null;
  private titleResizeObserver: ResizeObserver | null = null;
  private titleOverflowRaf = 0;
  private interactionRaf = 0;
  private interaction: InteractionSession | null = null;
  private interactionCleanup: (() => void) | null = null;
  private deferredState: PlayerState | null = null;
  private lastState: PlayerState | null = null;
  private resizeHandleEls: HTMLElement[] = [];
  private configuredMode: PlayerUIMode;
  private mode: PlayerUIMode;
  private minimized = false;
  private minimizedOriginMode: PlayerUIMode | null = null;
  private position: PlayerPosition;
  private anchorOffset: WindowPoint;
  private freeOffset: WindowPoint | null = null;
  private lastWindowSize: WindowSize | null = null;
  private userResized = false;

  private artworkEl: HTMLImageElement | null = null;
  private titleEl: HTMLElement | null = null;
  private titleAccessibleEl: HTMLElement | null = null;
  private artistEl: HTMLElement | null = null;
  private playButton: HTMLButtonElement | null = null;
  private progressEl: HTMLInputElement | null = null;
  private currentTimeEl: HTMLElement | null = null;
  private durationEl: HTMLElement | null = null;
  private volumeEl: HTMLInputElement | null = null;
  private volumeButton: HTMLButtonElement | null = null;
  private disposeVolumeControl: (() => void) | null = null;
  private muteButton: HTMLButtonElement | null = null;
  private shuffleButton: HTMLButtonElement | null = null;
  private loopButton: HTMLButtonElement | null = null;
  private playlistButton: HTMLButtonElement | null = null;
  private playlistEl: HTMLElement | null = null;
  private expandButton: HTMLButtonElement | null = null;

  constructor(private readonly player: Player, config: PlayerUIConfig = {}) {
    this.config = config;
    this.visualizer = new PlayerVisualizer(player, config.visualizer);
    this.configuredMode = config.mode ?? 'bar';
    this.mode = this.configuredMode;
    this.lastNonExpandedMode = this.configuredMode === (config.expandedMode ?? 'full')
      ? (config.collapsedMode ?? 'bar')
      : this.configuredMode;
    this.position = config.position ?? 'inline';
    this.anchorOffset = {
      x: config.offset?.x ?? 20,
      y: config.offset?.y ?? 20
    };
    if (this.position === 'free') this.freeOffset = { ...this.anchorOffset };
    this.playlistOpen = this.initialPlaylistOpen(config);
  }

  mount(target?: string | HTMLElement): void {
    this.unmount();
    if (typeof document === 'undefined') throw new Error('PlayerUI requires a browser DOM.');
    this.mountTarget = this.resolveTarget(target ?? this.config.target);
    this.root = document.createElement('section');
    this.root.className = 'nx-player';
    this.root.setAttribute('role', 'region');
    this.root.setAttribute('aria-label', 'Music player');
    this.sourceSurfaceEl = document.createElement('div');
    this.sourceSurfaceEl.className = 'nx-source-surface';
    this.sourceSurfaceEl.hidden = true;
    this.sourceSurfaceEl.setAttribute('aria-label', 'External media player');
    this.player.setYouTubeTarget(this.sourceSurfaceEl);
    this.player.setSoundCloudTarget(this.sourceSurfaceEl);
    this.visualizerSurfaceEl = document.createElement('div');
    this.visualizerSurfaceEl.className = 'nx-visualizer';
    this.visualizer.mount(this.visualizerSurfaceEl);
    this.dragHandleEl = document.createElement('div');
    this.dragHandleEl.className = 'nx-drag-handle';
    this.dragHandleEl.dataset.neiroxDragHandle = '';
    this.dragHandleEl.setAttribute('aria-hidden', 'true');
    this.resizeHandleEls = this.createResizeHandles();
    this.mountTarget.appendChild(this.root);
    this.applyLayout();
    this.render();
    this.bindPlayer();
    this.installPointerInteractions();
    this.installResponsiveMode();
    this.update(this.player.getState());
  }

  unmount(): void {
    this.cancelInteraction(false);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.titleResizeObserver?.disconnect();
    this.titleResizeObserver = null;
    if (this.titleOverflowRaf && typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(this.titleOverflowRaf);
    this.titleOverflowRaf = 0;
    for (const off of this.unsubscribers.splice(0)) off();
    this.player.setYouTubeTarget(null);
    this.player.setSoundCloudTarget(null);
    this.visualizer.unmount();
    this.root?.remove();
    this.root = null;
    this.sourceSurfaceEl = null;
    this.visualizerSurfaceEl = null;
    this.dragHandleEl = null;
    this.resizeHandleEls = [];
    this.mountTarget = null;
    this.lastState = null;
    this.deferredState = null;
    this.clearRefs();
  }

  destroy(): void { this.unmount(); }

  setMode(mode: PlayerUIMode): void {
    this.configuredMode = mode;
    this.mode = mode;
    if (this.minimized) this.minimizedOriginMode = mode;
    this.expansionOriginMode = null;
    if (mode !== (this.config.expandedMode ?? 'full')) this.lastNonExpandedMode = mode;
    // A runtime mode selection is authoritative inside the current responsive
    // breakpoint. Responsive mode will take over only after the breakpoint
    // itself changes, not merely because this mode rerendered the player.
    this.lockResponsiveModeToCurrentBucket();
    if (mode === 'playlist') this.playlistOpen = true;
    this.renderPreservingState();
  }

  getMode(): PlayerUIMode { return this.mode; }

  setMinimizable(enabled: boolean): void {
    this.config = { ...this.config, minimizable: enabled };
    if (!enabled && this.minimized) this.restore();
  }

  isMinimizable(): boolean { return this.config.minimizable === true; }

  minimize(): void {
    if (!this.isMinimizable() || this.minimized) return;
    this.minimizedOriginMode = this.mode;
    this.minimized = true;
    this.lockResponsiveModeToCurrentBucket();
    this.renderPreservingState();
  }

  restore(): void {
    if (!this.minimized) return;
    this.minimized = false;
    if (this.minimizedOriginMode) this.mode = this.minimizedOriginMode;
    this.minimizedOriginMode = null;
    if (this.mode !== (this.config.expandedMode ?? 'full')) this.lastNonExpandedMode = this.mode;
    this.lockResponsiveModeToCurrentBucket();
    this.renderPreservingState();
  }

  toggleMinimized(): void {
    if (this.minimized) this.restore();
    else this.minimize();
  }

  isMinimized(): boolean { return this.minimized; }

  setVisualizer(input: PlayerVisualizerInput): void {
    this.config = { ...this.config, visualizer: input };
    this.visualizer.configure(input);
    this.renderPreservingState();
  }

  isVisualizerEnabled(): boolean { return this.visualizer.isEnabled(); }
  getVisualizerType(): PlayerVisualizerType { return this.visualizer.getType(); }

  setPosition(position: PlayerPosition): void {
    const previous = this.position;
    const rect = this.root?.getBoundingClientRect();
    this.cancelInteraction(false);

    this.position = position;
    this.userResized = false;
    this.lastWindowSize = null;

    if (position === 'free') {
      if (previous !== 'free' && rect) {
        this.freeOffset = { x: rect.left, y: rect.top };
      }
      const free = this.freeOffset ?? { ...this.anchorOffset };
      this.freeOffset = free;
      this.config = { ...this.config, position, offset: { ...free } };
      this.clearManagedGeometry();
      this.applyFreeGeometry(free.x, free.y, rect?.width);
    } else {
      this.config = { ...this.config, position, offset: { ...this.anchorOffset } };
      this.clearManagedGeometry();
    }

    this.applyLayout();
    this.refreshResponsiveObserver();
  }

  getPosition(): PlayerPosition { return this.position; }

  setDraggable(enabled: boolean): void {
    this.config = { ...this.config, draggable: enabled };
    if (!enabled && this.interaction?.kind === 'drag') this.cancelInteraction(true);
    this.applyLayout();
  }

  isDraggable(): boolean { return this.config.draggable === true; }

  setResizable(enabled: boolean | PlayerResizeHandle[]): void {
    this.config = { ...this.config, resizable: enabled };
    if (!this.isResizableEnabled() && this.interaction?.kind === 'resize') this.cancelInteraction(true);
    this.applyLayout();
  }

  isResizable(): boolean { return this.isResizableEnabled(); }

  /** Returns the mounted player root for advanced integrations. */
  getElement(): HTMLElement | null { return this.root; }

  /** Returns the stable drag handle used by built-in or external window integrations. */
  getDragHandle(): HTMLElement | null { return this.dragHandleEl; }

  setOffset(offset: { x?: number; y?: number }): void {
    const current = this.position === 'free'
      ? (this.freeOffset ?? { x: 20, y: 20 })
      : this.anchorOffset;
    const next = {
      x: offset.x ?? current.x,
      y: offset.y ?? current.y
    };

    if (this.position === 'free') {
      this.freeOffset = next;
      this.config = { ...this.config, offset: { ...next } };
      if (this.root && !this.interaction) {
        this.root.style.left = `${next.x}px`;
        this.root.style.top = `${next.y}px`;
        this.root.style.transform = 'none';
      }
      this.applyLayout();
      return;
    }

    this.anchorOffset = next;
    this.config = { ...this.config, offset: { ...next } };
    this.applyLayout();
  }

  getOffset(): { x: number; y: number } {
    if (this.position === 'free') return { ...(this.freeOffset ?? { x: 20, y: 20 }) };
    return { ...this.anchorOffset };
  }

  setTheme(theme: 'light' | 'dark' | 'auto'): void {
    this.config = { ...this.config, theme };
    if (this.root) this.root.dataset.theme = theme;
  }

  getTheme(): 'light' | 'dark' | 'auto' { return this.config.theme ?? 'auto'; }

  setTitleStyle(style: PlayerTitleStyle): void {
    if (this.getTitleStyle() === style) return;
    this.config = { ...this.config, titleStyle: style };
    this.renderPreservingState();
  }

  getTitleStyle(): PlayerTitleStyle { return this.config.titleStyle ?? 'sumi'; }

  setSumiOptions(options: PlayerSumiTitleConfig): void {
    this.config = {
      ...this.config,
      sumi: { ...(this.config.sumi ?? {}), ...options, gradient: { ...(this.config.sumi?.gradient ?? {}), ...(options.gradient ?? {}) } }
    };
    this.applySumiAppearance();
    if (options.layout && this.getTitleStyle() === 'sumi') this.renderTrackTitle(this.player.getCurrentTrack()?.title ?? 'No track');
  }

  getSumiOptions(): PlayerSumiTitleConfig {
    return {
      layout: this.getSumiLayout(),
      effect: this.getSumiEffect(),
      gradient: { ...(this.config.sumi?.gradient ?? {}) }
    };
  }

  setSumiEffect(effect: PlayerSumiTitleEffect): void { this.setSumiOptions({ effect }); }
  getSumiEffect(): PlayerSumiTitleEffect { return this.config.sumi?.effect ?? 'none'; }

  setSumiLayout(layout: PlayerSumiTitleLayout): void { this.setSumiOptions({ layout }); }
  getSumiLayout(): PlayerSumiTitleLayout { return this.config.sumi?.layout ?? 'full'; }

  setSumiGradient(gradient: PlayerSumiGradientConfig): void { this.setSumiOptions({ gradient }); }

  setPlaylistDisplay(display: PlaylistDisplay): void {
    const current = typeof this.config.playlist === 'object' ? this.config.playlist : {};
    this.config = {
      ...this.config,
      playlist: { ...current, enabled: current.enabled ?? true, display }
    };
    this.renderPreservingState();
  }

  getPlaylistDisplay(): PlaylistDisplay { return this.resolvePlaylistDisplay(); }

  openPlaylist(): void {
    if (!this.isPlaylistEnabled()) return;
    this.playlistOpen = true;
    this.renderPreservingState();
  }

  closePlaylist(): void {
    if (this.mode === 'playlist') return;
    this.playlistOpen = false;
    this.renderPreservingState();
  }

  togglePlaylist(): void {
    if (!this.isPlaylistEnabled()) return;
    this.playlistOpen ? this.closePlaylist() : this.openPlaylist();
  }

  isPlaylistOpen(): boolean { return this.mode === 'playlist' || this.playlistOpen; }

  openPlaylistWizard(): void {
    if (!this.isPlaylistCreateEnabled()) return;
    this.playlistOpen = true;
    this.playlistWizardOpen = true;
    this.playlistWizardStep = 0;
    this.playlistWizardDraft = { title: '', description: '', tracks: [] };
    this.renderPreservingState();
  }

  closePlaylistWizard(): void {
    if (!this.playlistWizardOpen) return;
    this.playlistWizardOpen = false;
    this.playlistWizardStep = 0;
    this.playlistWizardDraft = { title: '', description: '', tracks: [] };
    this.renderPreservingState();
  }

  isPlaylistWizardOpen(): boolean { return this.playlistWizardOpen; }

  expand(): void {
    if (!this.config.expandable) return;

    const expandedMode = this.config.expandedMode ?? 'full';
    if (this.mode === expandedMode) return;

    // Keep two restoration signals on purpose: expansionOriginMode describes
    // this expansion session, while lastNonExpandedMode survives any unrelated
    // observer/state work. Fullscreen-off never depends on a single boolean.
    this.expansionOriginMode = this.mode;
    this.lastNonExpandedMode = this.mode;
    this.mode = expandedMode;
    if (this.mode === 'playlist') this.playlistOpen = true;
    this.renderPreservingState();
  }

  collapse(): void {
    if (!this.config.expandable) return;

    const expandedMode = this.config.expandedMode ?? 'full';
    if (this.mode !== expandedMode && this.expansionOriginMode === null) return;

    let restoreMode = this.config.collapsedMode
      ?? this.expansionOriginMode
      ?? this.lastNonExpandedMode
      ?? this.configuredMode;

    // A collapse target must never resolve back to the expanded mode. This can
    // happen when a consumer starts directly in `full` and then uses the toggle.
    if (restoreMode === expandedMode) {
      restoreMode = this.lastNonExpandedMode !== expandedMode
        ? this.lastNonExpandedMode
        : 'bar';
    }

    this.expansionOriginMode = null;
    this.mode = restoreMode;
    this.lastNonExpandedMode = restoreMode;

    // A collapse is a direct user choice. Keep it authoritative inside the
    // current responsive breakpoint; responsive presets may take over only
    // after the viewport/container actually crosses into another bucket.
    this.lockResponsiveModeToCurrentBucket();
    this.renderPreservingState();
  }

  toggleExpanded(): void {
    const expandedMode = this.config.expandedMode ?? 'full';
    if (this.mode === expandedMode) this.collapse();
    else this.expand();
  }

  private isExpandedState(): boolean {
    return this.mode === (this.config.expandedMode ?? 'full');
  }

  private bindPlayer(): void {
    this.unsubscribers.push(
      this.player.subscribe((state) => this.update(state)),
      this.player.on('playlistchange', () => this.renderPreservingState()),
      this.player.on('playlistschange', () => this.renderPreservingState()),
      this.player.on('queuechange', () => this.renderPlaylist()),
      this.player.on('trackchange', () => this.renderPlaylist())
    );
  }

  private render(): void {
    if (!this.root) return;
    this.clearRefs();
    // Keep interaction handles and the visualizer surface stable across mode/playlist re-renders.
    const stableHandles = [this.sourceSurfaceEl, this.visualizerSurfaceEl, this.dragHandleEl, ...this.resizeHandleEls].filter((node): node is HTMLElement => Boolean(node));
    // Removing and reinserting even the same iframe ancestor can reload its
    // browsing context. Keep the external surface connected across renders.
    for (const child of Array.from(this.root.children)) {
      if (!stableHandles.includes(child as HTMLElement)) child.remove();
    }
    for (const handle of stableHandles) {
      if (handle.parentElement !== this.root) this.root.appendChild(handle);
    }
    this.lastState = null;
    this.root.dataset.mode = this.mode;
    this.root.dataset.minimized = String(this.minimized);
    this.root.setAttribute('aria-label', this.minimized ? 'Minimized music player' : 'Music player');
    this.root.dataset.theme = this.config.theme ?? 'auto';
    this.root.dataset.titleStyle = this.getTitleStyle();
    this.root.dataset.visualizer = this.visualizer.getType();
    this.root.dataset.visualizerEnabled = String(this.visualizer.isEnabled());
    this.applySumiAppearance();
    this.root.dataset.playlistOpen = String(this.isPlaylistOpen());
    this.root.dataset.playlistDisplay = this.resolvePlaylistDisplay();
    this.updateSourceSurface();

    const main = document.createElement('div');
    main.className = 'nx-main';
    if (this.minimized) main.append(this.buildMinimizedControls());
    else main.append(this.buildTrackInfo(), this.buildControls());
    this.root.appendChild(main);
    if (!this.minimized && this.visualizerSurfaceEl) this.root.appendChild(this.visualizerSurfaceEl);

    if (!this.minimized && this.isPlaylistOpen() && this.isPlaylistEnabled()) {
      this.root.appendChild(this.buildPlaylistPanel());
      this.renderPlaylist();
    }

    this.installTitleOverflowObserver();
  }

  private buildTrackInfo(): HTMLElement {
    const info = document.createElement('div');
    info.className = 'nx-track';

    const features = this.resolveFeatures();
    if (features.artwork && this.config.artwork !== false) {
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
    const title = document.createElement(this.getTitleStyle() === 'sumi' ? 'pre' : 'div');
    title.className = `nx-title nx-title--${this.getTitleStyle()}`;
    const accessibleTitle = document.createElement('span');
    accessibleTitle.className = 'nx-sr-only nx-title-accessible';
    const artist = document.createElement('div');
    artist.className = 'nx-artist';
    artist.textContent = '—';
    this.titleEl = title;
    this.titleAccessibleEl = accessibleTitle;
    this.artistEl = artist;
    this.renderTrackTitle('No track');
    meta.append(title, accessibleTitle, artist);
    info.appendChild(meta);
    return info;
  }

  private renderTrackTitle(value: string): void {
    if (!this.titleEl) return;
    const title = value || 'No track';
    const style = this.getTitleStyle();
    const effect = this.getSumiEffect();
    this.titleEl.className = style === 'sumi'
      ? `nx-title nx-title--sumi nx-title--sumi-${effect}`
      : 'nx-title nx-title--plain';
    if (style === 'sumi') {
      try {
        this.titleEl.textContent = renderText(title, {
          font: sumiMiniFont,
          layout: this.getSumiLayout(),
          overflow: 'preserve',
          trim: true
        }).toPlainText({ preserveTrailingWhitespace: false });
      } catch {
        this.titleEl.textContent = title;
      }
      this.titleEl.setAttribute('aria-hidden', 'true');
      if (this.titleAccessibleEl) {
        this.titleAccessibleEl.hidden = false;
        this.titleAccessibleEl.textContent = title;
      }
      this.scheduleTitleOverflowCheck();
      return;
    }

    this.titleEl.textContent = title;
    this.titleEl.removeAttribute('aria-hidden');
    if (this.titleAccessibleEl) {
      this.titleAccessibleEl.textContent = '';
      this.titleAccessibleEl.hidden = true;
    }
    this.scheduleTitleOverflowCheck();
  }

  private installTitleOverflowObserver(): void {
    this.titleResizeObserver?.disconnect();
    this.titleResizeObserver = null;

    const title = this.titleEl;
    const meta = title?.parentElement;
    if (!title || !meta) return;

    if (typeof ResizeObserver !== 'undefined') {
      this.titleResizeObserver = new ResizeObserver(() => this.scheduleTitleOverflowCheck());
      this.titleResizeObserver.observe(meta);
      this.titleResizeObserver.observe(title);
    }

    this.scheduleTitleOverflowCheck();
  }

  private scheduleTitleOverflowCheck(): void {
    if (!this.titleEl) return;
    if (this.titleOverflowRaf && typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(this.titleOverflowRaf);

    const run = () => {
      this.titleOverflowRaf = 0;
      this.updateTitleOverflow();
    };

    if (typeof requestAnimationFrame === 'undefined') run();
    else this.titleOverflowRaf = requestAnimationFrame(run);
  }

  private updateTitleOverflow(): void {
    const title = this.titleEl;
    const meta = title?.parentElement;
    if (!title || !meta) return;

    title.dataset.overflow = 'false';
    title.style.removeProperty('--nx-title-overflow-distance');
    title.style.removeProperty('--nx-title-marquee-duration');

    if (this.minimized || this.mode !== 'mini' || this.getTitleStyle() !== 'sumi') return;

    const overflow = Math.ceil(title.scrollWidth - meta.clientWidth);
    if (overflow <= 4) return;

    title.dataset.overflow = 'true';
    title.style.setProperty('--nx-title-overflow-distance', `${overflow}px`);
    const duration = Math.max(7, Math.min(14, 6 + overflow / 28));
    title.style.setProperty('--nx-title-marquee-duration', `${duration.toFixed(2)}s`);
  }

  private applySumiAppearance(): void {
    if (!this.root) return;
    const effect = this.getSumiEffect();
    const layout = this.getSumiLayout();
    const gradient = this.config.sumi?.gradient;

    this.root.dataset.sumiEffect = effect;
    this.root.dataset.sumiLayout = layout;
    if (this.titleEl && this.getTitleStyle() === 'sumi') {
      this.titleEl.className = `nx-title nx-title--sumi nx-title--sumi-${effect}`;
    }

    if (gradient?.from) this.root.style.setProperty('--player-sumi-gradient-from', gradient.from);
    else this.root.style.removeProperty('--player-sumi-gradient-from');

    if (gradient?.to) this.root.style.setProperty('--player-sumi-gradient-to', gradient.to);
    else this.root.style.removeProperty('--player-sumi-gradient-to');

    if (typeof gradient?.angle === 'number' && Number.isFinite(gradient.angle)) this.root.style.setProperty('--player-sumi-gradient-angle', `${gradient.angle}deg`);
    else this.root.style.removeProperty('--player-sumi-gradient-angle');
  }

  private buildMinimizedControls(): HTMLElement {
    const controls = document.createElement('div');
    controls.className = 'nx-controls nx-controls--minimized';

    const primary = document.createElement('div');
    primary.className = 'nx-primary';
    primary.append(
      this.actionButton('Previous track', icon('previous'), () => { void this.player.previous(); }),
      this.actionButton('Play', icon('play'), () => { void this.player.toggle(); }, (button) => {
        button.classList.add('nx-play');
        this.playButton = button;
      }),
      this.actionButton('Next track', icon('next'), () => { void this.player.next(); })
    );
    controls.appendChild(primary);
    return controls;
  }

  private buildControls(): HTMLElement {
    const controls = document.createElement('div');
    controls.className = 'nx-controls';
    const enabled = new Set(this.config.controls ?? DEFAULT_CONTROLS);
    const features = this.resolveFeatures();

    const primary = document.createElement('div');
    primary.className = 'nx-primary';
    if (enabled.has('shuffle') && features.shuffle) {
      primary.appendChild(this.actionButton('Shuffle', icon('shuffle'), () => this.player.setShuffle(!this.player.getState().shuffle), (button) => this.shuffleButton = button));
    }
    if (enabled.has('previous')) primary.appendChild(this.actionButton('Previous track', icon('previous'), () => { void this.player.previous(); }));
    if (enabled.has('play')) {
      primary.appendChild(this.actionButton('Play', icon('play'), () => { void this.player.toggle(); }, (button) => {
        button.classList.add('nx-play');
        this.playButton = button;
      }));
    }
    if (enabled.has('next')) primary.appendChild(this.actionButton('Next track', icon('next'), () => { void this.player.next(); }));
    if (enabled.has('loop') && features.loop) {
      primary.appendChild(this.actionButton('Loop', icon('loop'), () => this.cycleLoop(), (button) => this.loopButton = button));
    }
    controls.appendChild(primary);

    if (enabled.has('progress') && features.progress) controls.appendChild(this.buildProgress(features.time && enabled.has('time')));

    const secondary = document.createElement('div');
    secondary.className = 'nx-secondary';

    if (enabled.has('volume') && features.volume) secondary.appendChild(this.buildVolumeControl());

    if (enabled.has('playlist') && this.isPlaylistEnabled()) {
      secondary.appendChild(this.actionButton('Playlist', icon('list'), () => this.togglePlaylist(), (button) => this.playlistButton = button));
    }

    if (enabled.has('expand') && this.config.expandable) {
      secondary.appendChild(this.actionButton('Expand player', icon('expand'), () => this.toggleExpanded(), (button) => this.expandButton = button));
    }

    if (secondary.childElementCount > 0) controls.appendChild(secondary);
    return controls;
  }

  private buildVolumeControl(): HTMLElement {
    const group = document.createElement('div');
    group.className = 'nx-volume-control';
    const panel = document.createElement('div');
    panel.className = 'nx-volume-panel';
    panel.hidden = true;
    panel.setAttribute('role', 'group');
    panel.setAttribute('aria-label', 'Volume adjustment');
    let pinned = false;
    let hovered = false;
    const trigger = this.actionButton('Volume controls', icon('volume'), () => {
      if (pinned) close();
      else { pinned = true; open(); }
    });
    trigger.classList.add('nx-volume-trigger');
    trigger.setAttribute('aria-expanded', 'false');
    this.volumeButton = trigger;

    const mute = this.actionButton('Mute', icon('volume'), () => this.player.setMuted(!this.player.getState().muted), (button) => this.muteButton = button);
    const volume = document.createElement('input');
    volume.className = 'nx-volume';
    volume.type = 'range';
    volume.min = '0';
    volume.max = '1';
    volume.step = '0.01';
    volume.setAttribute('aria-label', 'Volume');
    volume.addEventListener('input', () => this.player.setVolume(Number(volume.value)));
    this.volumeEl = volume;
    panel.append(volume, mute);
    group.append(trigger, panel);

    // The player clips its contents. Keep the panel inside the player, on the
    // side with enough room, without changing the size of the control row.
    const place = () => {
      const bounds = this.root?.getBoundingClientRect();
      if (!bounds || bounds.width <= 0) return;
      const anchor = group.getBoundingClientRect();
      const left = Math.max(0, anchor.left - bounds.left - 6);
      const right = Math.max(0, bounds.right - anchor.right - 6);
      const useRight = left < 148 && right > left;
      group.dataset.volumeSide = useRight ? 'right' : 'left';
      panel.style.maxWidth = `${Math.min(148, Math.floor(useRight ? right : left))}px`;
    };
    const open = () => {
      place();
      panel.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
    };
    const close = () => {
      pinned = false;
      panel.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
    };
    group.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
      hovered = true;
      open();
    });
    group.addEventListener('pointerleave', (event) => {
      if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
      hovered = false;
      if (!pinned && !panel.contains(document.activeElement) && !trigger.matches(':focus-visible')) close();
    });
    group.addEventListener('focusin', open);
    group.addEventListener('focusout', (event) => {
      if (!(event.relatedTarget instanceof Node) || !group.contains(event.relatedTarget)) {
        if (!hovered || pinned) close();
      }
    });
    group.addEventListener('keydown', (event) => {
      // Let native button activation win over the player's global Space shortcut.
      if (event.key === ' ' && (event.target === trigger || event.target === mute)) {
        event.stopPropagation();
        return;
      }
      if (event.key !== 'Escape' || panel.hidden) return;
      event.preventDefault();
      event.stopPropagation();
      trigger.focus();
      close();
    });
    const outside = (event: PointerEvent) => {
      if (!(event.target instanceof Node) || !group.contains(event.target)) close();
    };
    const resize = () => { if (!panel.hidden) place(); };
    document.addEventListener('pointerdown', outside);
    window.addEventListener('resize', resize);
    this.disposeVolumeControl = () => {
      document.removeEventListener('pointerdown', outside);
      window.removeEventListener('resize', resize);
    };
    return group;
  }

  private buildProgress(showTime: boolean): HTMLElement {
    const progressWrap = document.createElement('div');
    progressWrap.className = `nx-progress-row${showTime ? '' : ' nx-progress-row--no-time'}`;

    if (showTime) {
      const current = document.createElement('span');
      current.className = 'nx-time';
      current.textContent = '0:00';
      this.currentTimeEl = current;
      progressWrap.appendChild(current);
    }

    const range = document.createElement('input');
    range.className = 'nx-progress';
    range.type = 'range';
    range.min = '0';
    range.max = '0';
    range.step = '0.01';
    range.value = '0';
    range.setAttribute('aria-label', 'Seek through track');
    range.addEventListener('input', () => {
      const seconds = Number(range.value);
      this.player.seek(seconds);
      if (this.currentTimeEl) this.currentTimeEl.textContent = formatTime(seconds);
      range.setAttribute('aria-valuetext', formatTime(seconds));
    });
    this.progressEl = range;
    progressWrap.appendChild(range);

    if (showTime) {
      const duration = document.createElement('span');
      duration.className = 'nx-time';
      duration.textContent = '0:00';
      this.durationEl = duration;
      progressWrap.appendChild(duration);
    }

    return progressWrap;
  }

  private buildPlaylistPanel(): HTMLElement {
    const panel = document.createElement('section');
    panel.className = 'nx-playlist';
    panel.setAttribute('aria-label', 'Playlist');

    const header = document.createElement('div');
    header.className = 'nx-playlist-header';
    const label = document.createElement('strong');
    label.textContent = this.playlistWizardOpen ? 'Create playlist' : (this.player.getPlaylist()?.title ?? 'Playlist');
    const count = document.createElement('span');
    count.className = 'nx-playlist-count';
    count.textContent = this.playlistWizardOpen
      ? `Step ${this.playlistWizardStep + 1} of 3`
      : `${this.player.getQueue().length} tracks`;
    const heading = document.createElement('div');
    heading.className = 'nx-playlist-heading';
    heading.append(label, count);
    header.appendChild(heading);

    const actions = document.createElement('div');
    actions.className = 'nx-playlist-header-actions';
    if (!this.playlistWizardOpen && this.isPlaylistCreateEnabled()) {
      const create = document.createElement('button');
      create.type = 'button';
      create.className = 'nx-playlist-text-action';
      create.textContent = 'New playlist';
      create.addEventListener('click', () => this.openPlaylistWizard());
      actions.appendChild(create);
    }
    if (this.playlistWizardOpen) {
      actions.appendChild(this.actionButton('Close playlist wizard', icon('close'), () => this.closePlaylistWizard()));
    } else if (this.mode !== 'playlist') {
      actions.appendChild(this.actionButton('Close playlist', icon('close'), () => this.closePlaylist()));
    }
    if (actions.childElementCount) header.appendChild(actions);

    panel.appendChild(header);

    if (this.playlistWizardOpen) {
      panel.appendChild(this.buildPlaylistWizard());
      return panel;
    }

    if (this.isPlaylistSwitcherEnabled() && this.player.getPlaylists().length > 1) {
      panel.appendChild(this.buildPlaylistSwitcher());
    }

    const rows = document.createElement('div');
    rows.className = 'nx-playlist-rows';
    this.playlistEl = rows;
    panel.appendChild(rows);
    return panel;
  }

  private buildPlaylistSwitcher(): HTMLElement {
    const switcher = document.createElement('div');
    switcher.className = 'nx-playlist-switcher';
    switcher.setAttribute('aria-label', 'Available playlists');
    const activeId = this.player.getActivePlaylistId();
    const playlists = this.player.getPlaylists();

    for (const playlist of playlists) {
      const item = document.createElement('div');
      item.className = 'nx-playlist-switcher-item';
      item.dataset.active = String(playlist.id === activeId);

      const select = document.createElement('button');
      select.type = 'button';
      select.className = 'nx-playlist-switcher-button';
      select.dataset.active = String(playlist.id === activeId);
      select.setAttribute('aria-pressed', String(playlist.id === activeId));
      select.innerHTML = `<strong></strong><span></span>`;
      select.querySelector('strong')!.textContent = playlist.title ?? playlist.id ?? 'Playlist';
      select.querySelector('span')!.textContent = `${playlist.tracks.length} tracks`;
      select.addEventListener('click', () => {
        if (playlist.id) void this.player.selectPlaylist(playlist.id);
      });
      item.appendChild(select);

      if (this.isPlaylistRemoveEnabled()) {
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'nx-playlist-remove';
        remove.setAttribute('aria-label', `Remove ${playlist.title ?? playlist.id ?? 'playlist'}`);
        remove.textContent = '×';
        remove.addEventListener('click', () => {
          if (playlist.id) void this.player.removePlaylist(playlist.id);
        });
        item.appendChild(remove);
      }
      switcher.appendChild(item);
    }
    return switcher;
  }

  private buildPlaylistWizard(): HTMLElement {
    const wizard = document.createElement('div');
    wizard.className = 'nx-playlist-wizard';
    wizard.dataset.step = String(this.playlistWizardStep + 1);

    if (this.playlistWizardStep === 0) wizard.appendChild(this.buildPlaylistWizardInfo());
    else if (this.playlistWizardStep === 1) wizard.appendChild(this.buildPlaylistWizardTracks());
    else wizard.appendChild(this.buildPlaylistWizardReview());

    return wizard;
  }

  private buildPlaylistWizardInfo(): HTMLElement {
    const step = document.createElement('div');
    step.className = 'nx-playlist-wizard-step';
    const intro = document.createElement('p');
    intro.className = 'nx-playlist-wizard-copy';
    intro.textContent = 'Name the playlist. You can add tracks in the next step.';

    const title = this.wizardField('Playlist title', 'text', this.playlistWizardDraft.title, 'e.g. Night Shift');
    title.input.required = true;
    title.input.addEventListener('input', () => { this.playlistWizardDraft.title = title.input.value; });

    const description = document.createElement('label');
    description.className = 'nx-playlist-wizard-field';
    const descriptionLabel = document.createElement('span');
    descriptionLabel.textContent = 'Description';
    const textarea = document.createElement('textarea');
    textarea.rows = 2;
    textarea.placeholder = 'Optional';
    textarea.value = this.playlistWizardDraft.description;
    textarea.addEventListener('input', () => { this.playlistWizardDraft.description = textarea.value; });
    description.append(descriptionLabel, textarea);

    const footer = this.wizardFooter();
    const next = this.wizardButton('Next', 'primary', () => {
      if (!this.playlistWizardDraft.title.trim()) {
        title.input.focus();
        return;
      }
      this.playlistWizardStep = 1;
      this.renderPreservingState();
    });
    footer.appendChild(next);
    step.append(intro, title.label, description, footer);
    return step;
  }

  private buildPlaylistWizardTracks(): HTMLElement {
    const step = document.createElement('div');
    step.className = 'nx-playlist-wizard-step';
    const copy = document.createElement('p');
    copy.className = 'nx-playlist-wizard-copy';
    copy.textContent = 'Add tracks now, or create an empty playlist and fill it later.';

    const row = document.createElement('div');
    row.className = 'nx-playlist-wizard-track-form';
    const trackTitle = this.wizardField('Track title', 'text', '', 'Track title');
    const trackSrc = this.wizardField('Audio URL', 'url', '', '/music/song.mp3');
    const trackArtist = this.wizardField('Artist', 'text', '', 'Optional');
    row.append(trackTitle.label, trackSrc.label, trackArtist.label);

    const add = this.wizardButton('Add track', 'secondary', () => {
      const title = trackTitle.input.value.trim();
      const src = trackSrc.input.value.trim();
      if (!title) { trackTitle.input.focus(); return; }
      if (!src) { trackSrc.input.focus(); return; }
      this.playlistWizardDraft.tracks.push({
        id: this.nextWizardTrackId(title),
        src,
        title,
        ...(trackArtist.input.value.trim() ? { artist: trackArtist.input.value.trim() } : {})
      });
      this.renderPreservingState();
    });

    const list = document.createElement('div');
    list.className = 'nx-playlist-wizard-track-list';
    if (!this.playlistWizardDraft.tracks.length) {
      const empty = document.createElement('span');
      empty.className = 'nx-playlist-wizard-empty';
      empty.textContent = 'No tracks added yet.';
      list.appendChild(empty);
    } else {
      this.playlistWizardDraft.tracks.forEach((track, index) => {
        const item = document.createElement('div');
        item.className = 'nx-playlist-wizard-track';
        const meta = document.createElement('div');
        const strong = document.createElement('strong');
        strong.textContent = track.title;
        const small = document.createElement('span');
        small.textContent = track.artist ? `${track.artist} · ${track.src}` : track.src;
        meta.append(strong, small);
        const remove = this.wizardButton('Remove', 'ghost', () => {
          this.playlistWizardDraft.tracks.splice(index, 1);
          this.renderPreservingState();
        });
        item.append(meta, remove);
        list.appendChild(item);
      });
    }

    const footer = this.wizardFooter();
    footer.append(
      this.wizardButton('Back', 'ghost', () => { this.playlistWizardStep = 0; this.renderPreservingState(); }),
      this.wizardButton('Review', 'primary', () => { this.playlistWizardStep = 2; this.renderPreservingState(); })
    );
    step.append(copy, row, add, list, footer);
    return step;
  }

  private buildPlaylistWizardReview(): HTMLElement {
    const step = document.createElement('div');
    step.className = 'nx-playlist-wizard-step';
    const card = document.createElement('div');
    card.className = 'nx-playlist-wizard-review';
    const title = document.createElement('strong');
    title.textContent = this.playlistWizardDraft.title.trim();
    const description = document.createElement('span');
    description.textContent = this.playlistWizardDraft.description.trim() || 'No description';
    const count = document.createElement('span');
    count.textContent = `${this.playlistWizardDraft.tracks.length} tracks`;
    card.append(title, description, count);

    const footer = this.wizardFooter();
    footer.append(
      this.wizardButton('Back', 'ghost', () => { this.playlistWizardStep = 1; this.renderPreservingState(); }),
      this.wizardButton('Create playlist', 'primary', () => {
        const description = this.playlistWizardDraft.description.trim();
        const submittedDraft = {
          title: this.playlistWizardDraft.title.trim(),
          ...(description ? { description } : {}),
          tracks: [...this.playlistWizardDraft.tracks]
        };
        const recoveryDraft = {
          title: this.playlistWizardDraft.title,
          description: this.playlistWizardDraft.description,
          tracks: [...this.playlistWizardDraft.tracks]
        };

        // Submission closes the wizard immediately. Playlist activation may perform
        // async source work, but the overlay should not remain open while that
        // completes. If creation fails, restore the review state so the draft is
        // not lost and the user can retry.
        this.playlistWizardOpen = false;
        this.playlistWizardStep = 0;
        this.playlistWizardDraft = { title: '', description: '', tracks: [] };
        this.renderPreservingState();

        void this.player.createPlaylist(submittedDraft).catch(() => {
          if (this.playlistWizardOpen) return;
          this.playlistWizardOpen = true;
          this.playlistWizardStep = 2;
          this.playlistWizardDraft = recoveryDraft;
          this.playlistOpen = true;
          this.renderPreservingState();
        });
      })
    );
    step.append(card, footer);
    return step;
  }

  private wizardField(labelText: string, type: string, value: string, placeholder: string): { label: HTMLLabelElement; input: HTMLInputElement } {
    const label = document.createElement('label');
    label.className = 'nx-playlist-wizard-field';
    const text = document.createElement('span');
    text.textContent = labelText;
    const input = document.createElement('input');
    input.type = type;
    input.value = value;
    input.placeholder = placeholder;
    label.append(text, input);
    return { label, input };
  }

  private wizardFooter(): HTMLElement {
    const footer = document.createElement('div');
    footer.className = 'nx-playlist-wizard-footer';
    return footer;
  }

  private wizardButton(label: string, variant: 'primary' | 'secondary' | 'ghost', action: () => void): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `nx-playlist-wizard-button nx-playlist-wizard-button--${variant}`;
    button.textContent = label;
    button.addEventListener('click', action);
    return button;
  }

  private nextWizardTrackId(title: string): string {
    const base = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'track';
    const existing = new Set(this.playlistWizardDraft.tracks.map((track) => track.id));
    if (!existing.has(base)) return base;
    let suffix = 2;
    while (existing.has(`${base}-${suffix}`)) suffix += 1;
    return `${base}-${suffix}`;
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
    if (this.interaction) {
      this.deferredState = state;
      return;
    }

    const previous = this.lastState;
    const trackChanged = !previous || previous.track !== state.track;
    const statusChanged = !previous || previous.status !== state.status;
    const progressChanged = !previous
      || previous.currentTime !== state.currentTime
      || previous.duration !== state.duration
      || previous.buffered !== state.buffered;
    const volumeChanged = !previous || previous.volume !== state.volume || previous.muted !== state.muted;
    const shuffleChanged = !previous || previous.shuffle !== state.shuffle;
    const loopChanged = !previous || previous.loop !== state.loop;

    if (trackChanged) {
      this.updateSourceSurface();
      const track = state.track;
      this.renderTrackTitle(track?.title ?? 'No track');
      if (this.artistEl) this.artistEl.textContent = track?.artist ?? track?.album ?? '—';
      if (this.artworkEl) {
        const src = track?.artwork;
        if (src) {
          if (this.artworkEl.getAttribute('src') !== src) this.artworkEl.src = src;
          this.artworkEl.hidden = false;
        } else {
          this.artworkEl.removeAttribute('src');
          this.artworkEl.hidden = true;
        }
      }

      if (this.root && track?.accentColor) this.root.style.setProperty('--nx-track-accent', track.accentColor);
      else this.root?.style.removeProperty('--nx-track-accent');
    }

    if (statusChanged && this.playButton) {
      const playing = state.status === 'playing';
      this.playButton.innerHTML = icon(playing ? 'pause' : 'play');
      this.playButton.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    }

    if (progressChanged && this.progressEl) {
      const duration = Math.max(0, state.duration);
      const currentTime = Math.max(0, Math.min(state.currentTime, duration || state.currentTime));
      this.progressEl.max = String(duration);
      if (document.activeElement !== this.progressEl) this.progressEl.value = String(currentTime);
      const valuePercent = duration > 0 ? Math.min(100, currentTime / duration * 100) : 0;
      const bufferedPercent = duration > 0 ? Math.min(100, state.buffered / duration * 100) : 0;
      this.progressEl.style.setProperty('--nx-progress-value', `${valuePercent}%`);
      this.progressEl.style.setProperty('--nx-buffered', `${bufferedPercent}%`);
      this.progressEl.setAttribute('aria-valuemax', String(duration));
      this.progressEl.setAttribute('aria-valuenow', String(currentTime));
      this.progressEl.setAttribute('aria-valuetext', `${formatTime(currentTime)} of ${formatTime(duration)}`);
      this.progressEl.title = `${formatTime(currentTime)} / ${formatTime(duration)}`;
    }

    if (progressChanged && this.currentTimeEl) this.currentTimeEl.textContent = formatTime(state.currentTime);
    if (progressChanged && this.durationEl) this.durationEl.textContent = formatTime(state.duration);

    if (volumeChanged && this.volumeEl) {
      this.volumeEl.value = String(state.volume);
      this.volumeEl.style.setProperty('--nx-volume-value', `${Math.max(0, Math.min(1, state.volume)) * 100}%`);
    }

    if (volumeChanged && this.volumeButton) {
      this.volumeButton.innerHTML = icon(state.muted || state.volume === 0 ? 'muted' : 'volume');
      this.volumeButton.setAttribute('aria-label', state.muted ? 'Volume controls (muted)' : 'Volume controls');
    }

    if (volumeChanged && this.muteButton) {
      this.muteButton.innerHTML = icon(state.muted || state.volume === 0 ? 'muted' : 'volume');
      this.muteButton.setAttribute('aria-label', state.muted ? 'Unmute' : 'Mute');
      this.muteButton.setAttribute('aria-pressed', String(state.muted));
    }

    if (shuffleChanged && this.shuffleButton) {
      this.shuffleButton.dataset.active = String(state.shuffle);
      this.shuffleButton.setAttribute('aria-pressed', String(state.shuffle));
    }

    if (loopChanged && this.loopButton) {
      this.loopButton.dataset.active = String(state.loop !== 'none');
      this.loopButton.dataset.loop = state.loop;
      this.loopButton.setAttribute('aria-label', `Loop: ${state.loop}`);
      this.loopButton.setAttribute('aria-pressed', String(state.loop !== 'none'));
    }

    if (this.playlistButton) {
      this.playlistButton.dataset.active = String(this.isPlaylistOpen());
      this.playlistButton.setAttribute('aria-pressed', String(this.isPlaylistOpen()));
    }

    if (this.expandButton) {
      const expanded = this.isExpandedState();
      this.expandButton.innerHTML = icon(expanded ? 'collapse' : 'expand');
      this.expandButton.setAttribute('aria-label', expanded ? 'Collapse player' : 'Expand player');
      this.expandButton.setAttribute('aria-pressed', String(expanded));
    }

    if (statusChanged) this.root?.setAttribute('aria-busy', String(state.status === 'loading' || state.status === 'buffering'));
    this.visualizer.update(state);
    this.lastState = state;
  }

  private updateSourceSurface(): void {
    if (!this.sourceSurfaceEl || !this.root) return;
    const source = this.player.getActiveSourceType() ?? 'audio';
    this.sourceSurfaceEl.hidden = source === 'audio';
    this.root.dataset.source = source;
    this.root.dataset.youtube = String(source === 'youtube');
    this.root.dataset.soundcloud = String(source === 'soundcloud');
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
    if (active) button.setAttribute('aria-current', 'true');
    button.addEventListener('click', () => {
      void this.player.selectTrack(track.id).then(() => this.player.play());
    });

    if (track.artwork) {
      const artwork = document.createElement('img');
      artwork.className = 'nx-playlist-artwork';
      artwork.src = track.artwork;
      artwork.alt = '';
      artwork.loading = 'lazy';
      artwork.addEventListener('error', () => { artwork.hidden = true; });
      button.appendChild(artwork);
    }

    const text = document.createElement('span');
    text.className = 'nx-playlist-meta';
    const title = document.createElement('strong');
    title.textContent = track.title;
    const artist = document.createElement('span');
    artist.textContent = track.artist ?? track.album ?? '';
    text.append(title, artist);

    const duration = document.createElement('span');
    duration.className = 'nx-playlist-duration';
    duration.textContent = track.duration ? formatTime(track.duration) : '';
    button.append(text, duration);
    return button;
  }

  private cycleLoop(): void {
    const current = this.player.getState().loop;
    this.player.setLoop(current === 'none' ? 'playlist' : current === 'playlist' ? 'track' : 'none');
  }

  private renderPreservingState(): void {
    if (!this.root) return;
    this.cancelInteraction(true);
    this.render();
    this.applyLayout();
    this.update(this.player.getState());
  }

  private applyLayout(): void {
    if (!this.root) return;

    this.syncManagedPositionGeometry();

    this.root.dataset.position = this.position;
    this.root.dataset.draggable = String(this.isDraggable());
    this.root.dataset.resizable = String(!this.minimized && this.isResizableEnabled());
    this.root.dataset.dragEdge = this.resolveDragEdge();
    this.root.classList.toggle('nx-fixed', this.position !== 'inline');

    const offset = this.position === 'free'
      ? (this.freeOffset ?? { x: 20, y: 20 })
      : this.anchorOffset;
    this.root.style.setProperty('--nx-offset-x', `${offset.x}px`);
    this.root.style.setProperty('--nx-offset-y', `${offset.y}px`);

    for (const handle of this.resizeHandleEls) {
      const direction = handle.dataset.resizeHandle as PlayerResizeHandle | undefined;
      handle.dataset.enabled = String(Boolean(!this.minimized && direction && this.isResizeHandleEnabled(direction)));
    }

    this.scheduleTitleOverflowCheck();
  }

  private createResizeHandles(): HTMLElement[] {
    if (typeof document === 'undefined') return [];
    const directions: PlayerResizeHandle[] = ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se'];
    return directions.map((direction) => {
      const handle = document.createElement('span');
      handle.className = `nx-resize-handle nx-resize-handle--${direction}`;
      handle.dataset.resizeHandle = direction;
      handle.dataset.enabled = 'false';
      handle.setAttribute('aria-hidden', 'true');
      return handle;
    });
  }

  private installPointerInteractions(): void {
    if (!this.dragHandleEl) return;

    const onDragPointerDown = (event: PointerEvent) => {
      if (!this.isDraggable()) return;
      this.beginInteraction(event, 'drag');
    };
    this.dragHandleEl.addEventListener('pointerdown', onDragPointerDown);
    this.unsubscribers.push(() => this.dragHandleEl?.removeEventListener('pointerdown', onDragPointerDown));

    for (const handle of this.resizeHandleEls) {
      const onResizePointerDown = (event: PointerEvent) => {
        const direction = handle.dataset.resizeHandle as PlayerResizeHandle | undefined;
        if (!direction || !this.isResizeHandleEnabled(direction)) return;
        this.beginInteraction(event, 'resize', direction);
      };
      handle.addEventListener('pointerdown', onResizePointerDown);
      this.unsubscribers.push(() => handle.removeEventListener('pointerdown', onResizePointerDown));
    }
  }

  private beginInteraction(event: PointerEvent, kind: InteractionKind, handle?: PlayerResizeHandle): void {
    if (!this.root || typeof window === 'undefined') return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;

    event.preventDefault();
    this.cancelInteraction(true);

    const rect = this.root.getBoundingClientRect();
    const startRect = new DOMRect(rect.left, rect.top, rect.width, rect.height);
    this.detachToFreeRect(startRect);

    this.interaction = {
      kind,
      pointerId: event.pointerId,
      startPointer: { x: event.clientX, y: event.clientY },
      startRect,
      ...(handle ? { handle } : {}),
      pendingPoint: { x: startRect.left, y: startRect.top },
      ...(kind === 'resize' ? { pendingSize: { width: startRect.width, height: startRect.height } } : {})
    };

    if (kind === 'resize') this.userResized = true;
    this.root.dataset.interacting = 'true';
    this.root.dataset.dragging = String(kind === 'drag');
    this.root.dataset.resizing = String(kind === 'resize');
    this.root.style.willChange = kind === 'drag' ? 'transform' : 'transform, width, height';
    this.deferredState = null;

    const source = event.currentTarget as HTMLElement | null;
    try { source?.setPointerCapture(event.pointerId); } catch { /* pointer capture is optional */ }

    const onMove = (moveEvent: PointerEvent) => {
      const session = this.interaction;
      if (!session || moveEvent.pointerId !== session.pointerId) return;
      moveEvent.preventDefault();
      this.updateInteraction(moveEvent);
    };
    const onEnd = (endEvent: PointerEvent) => {
      const session = this.interaction;
      if (!session || endEvent.pointerId !== session.pointerId) return;
      this.finishInteraction(true);
    };

    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onEnd, { passive: true });
    window.addEventListener('pointercancel', onEnd, { passive: true });
    this.interactionCleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
      try { source?.releasePointerCapture(event.pointerId); } catch { /* already released */ }
    };
  }

  private updateInteraction(event: PointerEvent): void {
    const session = this.interaction;
    if (!session) return;

    const dx = event.clientX - session.startPointer.x;
    const dy = event.clientY - session.startPointer.y;

    if (session.kind === 'drag') {
      const maxX = Math.max(0, window.innerWidth - session.startRect.width);
      const maxY = Math.max(0, window.innerHeight - session.startRect.height);
      session.pendingPoint = {
        x: this.clamp(session.startRect.left + dx, 0, maxX),
        y: this.clamp(session.startRect.top + dy, 0, maxY)
      };
    } else {
      const next = this.calculateResize(session, dx, dy);
      session.pendingPoint = next.position;
      session.pendingSize = next.size;
    }

    this.scheduleInteractionFrame();
  }

  private scheduleInteractionFrame(): void {
    if (this.interactionRaf || typeof requestAnimationFrame === 'undefined') {
      if (typeof requestAnimationFrame === 'undefined') this.applyInteractionFrame();
      return;
    }
    this.interactionRaf = requestAnimationFrame(() => {
      this.interactionRaf = 0;
      this.applyInteractionFrame();
    });
  }

  private applyInteractionFrame(): void {
    const root = this.root;
    const session = this.interaction;
    if (!root || !session) return;

    const tx = session.pendingPoint.x - session.startRect.left;
    const ty = session.pendingPoint.y - session.startRect.top;
    root.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;

    if (session.kind === 'resize' && session.pendingSize) {
      root.style.width = `${session.pendingSize.width}px`;
      root.style.height = `${session.pendingSize.height}px`;
    }
  }

  private finishInteraction(commit: boolean): void {
    const root = this.root;
    const session = this.interaction;
    if (!session) return;

    if (this.interactionRaf && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.interactionRaf);
      this.interactionRaf = 0;
    }
    this.applyInteractionFrame();
    this.interactionCleanup?.();
    this.interactionCleanup = null;

    if (root && commit) {
      const point = session.pendingPoint;
      root.style.left = `${point.x}px`;
      root.style.top = `${point.y}px`;
      root.style.transform = 'none';
      this.freeOffset = { ...point };
      this.config = { ...this.config, position: 'free', offset: { ...point } };
      root.style.setProperty('--nx-offset-x', `${point.x}px`);
      root.style.setProperty('--nx-offset-y', `${point.y}px`);

      if (session.kind === 'resize' && session.pendingSize) {
        root.style.width = `${session.pendingSize.width}px`;
        root.style.height = `${session.pendingSize.height}px`;
        this.lastWindowSize = { ...session.pendingSize };
      }
    }

    if (root) {
      delete root.dataset.interacting;
      delete root.dataset.dragging;
      delete root.dataset.resizing;
      root.style.removeProperty('will-change');
    }

    this.interaction = null;
    const deferred = this.deferredState;
    this.deferredState = null;
    if (deferred) this.update(deferred);
  }

  private cancelInteraction(commit: boolean): void {
    if (!this.interaction) return;
    this.finishInteraction(commit);
  }

  private detachToFreeRect(rect: DOMRect): void {
    if (!this.root) return;
    this.position = 'free';
    this.freeOffset = { x: rect.left, y: rect.top };
    this.config = { ...this.config, position: 'free', offset: { ...this.freeOffset } };
    this.root.dataset.position = 'free';
    this.root.dataset.dragEdge = 'top';
    this.root.classList.add('nx-fixed');
    this.applyFreeGeometry(rect.left, rect.top, rect.width);
  }

  private applyFreeGeometry(x: number, y: number, width?: number, height?: number): void {
    if (!this.root) return;
    this.root.style.position = 'fixed';
    this.root.style.left = `${x}px`;
    this.root.style.top = `${y}px`;
    this.root.style.right = 'auto';
    this.root.style.bottom = 'auto';
    this.root.style.transform = 'none';
    if (typeof width === 'number') this.root.style.width = `${Math.max(1, width)}px`;
    if (typeof height === 'number') this.root.style.height = `${Math.max(1, height)}px`;
  }

  private clearManagedGeometry(): void {
    if (!this.root) return;
    for (const property of ['position', 'left', 'top', 'right', 'bottom', 'transform', 'width', 'height', 'will-change']) {
      this.root.style.removeProperty(property);
    }
    delete this.root.dataset.interacting;
    delete this.root.dataset.dragging;
    delete this.root.dataset.resizing;
  }

  private syncManagedPositionGeometry(): void {
    if (!this.root || this.interaction) return;

    if (this.position === 'free') {
      const point = this.freeOffset ?? { ...this.anchorOffset };
      this.freeOffset = point;
      this.root.style.position = 'fixed';
      this.root.style.left = `${point.x}px`;
      this.root.style.top = `${point.y}px`;
      this.root.style.right = 'auto';
      this.root.style.bottom = 'auto';
      this.root.style.transform = 'none';

      if (this.userResized && this.lastWindowSize) {
        this.root.style.width = `${this.lastWindowSize.width}px`;
        this.root.style.height = `${this.lastWindowSize.height}px`;
      }
      return;
    }

    // Anchored and inline layouts are CSS-owned. Remove every managed free-drag
    // property so changing position can never inherit stale geometry.
    this.clearManagedGeometry();
  }

  private calculateResize(session: InteractionSession, dx: number, dy: number): { position: WindowPoint; size: WindowSize } {
    const handle = session.handle ?? 'se';
    const minWidth = 220;
    const minHeight = 54;
    const viewportWidth = Math.max(minWidth, window.innerWidth);
    const viewportHeight = Math.max(minHeight, window.innerHeight);
    const rect = session.startRect;

    let x = rect.left;
    let y = rect.top;
    let width = rect.width;
    let height = rect.height;

    if (handle.includes('e')) width = rect.width + dx;
    if (handle.includes('s')) height = rect.height + dy;
    if (handle.includes('w')) {
      width = rect.width - dx;
      x = rect.left + dx;
    }
    if (handle.includes('n')) {
      height = rect.height - dy;
      y = rect.top + dy;
    }

    if (width < minWidth) {
      if (handle.includes('w')) x -= minWidth - width;
      width = minWidth;
    }
    if (height < minHeight) {
      if (handle.includes('n')) y -= minHeight - height;
      height = minHeight;
    }

    x = this.clamp(x, 0, Math.max(0, viewportWidth - minWidth));
    y = this.clamp(y, 0, Math.max(0, viewportHeight - minHeight));
    width = Math.min(width, viewportWidth - x);
    height = Math.min(height, viewportHeight - y);

    return {
      position: { x, y },
      size: { width: Math.max(minWidth, width), height: Math.max(minHeight, height) }
    };
  }

  private isResizableEnabled(): boolean {
    return this.config.resizable === true || (Array.isArray(this.config.resizable) && this.config.resizable.length > 0);
  }

  private isResizeHandleEnabled(handle: PlayerResizeHandle): boolean {
    if (this.config.resizable === true) return true;
    return Array.isArray(this.config.resizable) && this.config.resizable.includes(handle);
  }

  private clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
  }

  private resolveDragEdge(): 'top' | 'bottom' {
    return this.position === 'top' || this.position.startsWith('top-') ? 'bottom' : 'top';
  }

  private refreshResponsiveObserver(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.installResponsiveMode();
  }

  private installResponsiveMode(): void {
    if (!this.root || !this.config.responsive || typeof ResizeObserver === 'undefined') return;
    const observed = this.position === 'inline' ? (this.mountTarget ?? this.root) : document.documentElement;
    this.resizeObserver = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? window.innerWidth;
      this.scheduleTitleOverflowCheck();
      const responsive = this.config.responsive;
      if (!responsive) return;

      const bucket = this.resolveResponsiveBucket(width);
      const breakpointChanged = bucket !== this.responsiveBucket;
      this.responsiveBucket = bucket;

      if (this.minimized || this.isExpandedState()) return;

      // Explicit mode/collapse selections are locked only within the bucket in
      // which the user made them. Repeated ResizeObserver callbacks in that same
      // bucket must not overwrite the choice. Crossing a breakpoint releases
      // the lock and allows responsive presets to take over again.
      if (this.responsiveModeLockBucket === bucket) return;
      if (this.responsiveModeLockBucket !== null && this.responsiveModeLockBucket !== bucket) {
        this.responsiveModeLockBucket = null;
      }
      if (!breakpointChanged) return;

      const next = bucket === 'mobile'
        ? responsive.mobile
        : bucket === 'tablet'
          ? responsive.tablet
          : responsive.desktop;
      const target = next ?? this.configuredMode;
      if (target !== this.mode) {
        this.mode = target;
        if (target !== (this.config.expandedMode ?? 'full')) this.lastNonExpandedMode = target;
        if (target === 'playlist') this.playlistOpen = true;
        this.renderPreservingState();
      }
    });
    this.resizeObserver.observe(observed);
  }

  private resolveResponsiveBucket(width: number): ResponsiveBucket {
    return width < 640 ? 'mobile' : width < 1024 ? 'tablet' : 'desktop';
  }

  private getResponsiveWidth(): number {
    if (typeof window === 'undefined') return 1024;
    return this.position === 'inline'
      ? (this.mountTarget?.getBoundingClientRect().width || window.innerWidth)
      : (document.documentElement.getBoundingClientRect().width || window.innerWidth);
  }

  private syncResponsiveBucket(): void {
    if (!this.config.responsive || typeof window === 'undefined') return;
    this.responsiveBucket = this.resolveResponsiveBucket(this.getResponsiveWidth());
  }

  private lockResponsiveModeToCurrentBucket(): void {
    if (!this.config.responsive || typeof window === 'undefined') return;
    const bucket = this.resolveResponsiveBucket(this.getResponsiveWidth());
    this.responsiveBucket = bucket;
    this.responsiveModeLockBucket = bucket;
  }

  private resolveFeatures(): ResolvedFeatures {
    const defaults = MODE_FEATURES[this.mode];
    const configured = this.config.features;
    return {
      artwork: configured?.artwork ?? defaults.artwork,
      progress: configured?.progress ?? defaults.progress,
      time: configured?.time ?? defaults.time,
      volume: configured?.volume ?? defaults.volume,
      shuffle: configured?.shuffle ?? defaults.shuffle,
      loop: configured?.loop ?? defaults.loop,
      playlist: configured?.playlist ?? defaults.playlist
    };
  }

  private isPlaylistSwitcherEnabled(): boolean {
    return typeof this.config.playlist === 'object' ? (this.config.playlist.switcher ?? true) : true;
  }

  private isPlaylistCreateEnabled(): boolean {
    return typeof this.config.playlist === 'object' && this.config.playlist.creatable === true;
  }

  private isPlaylistRemoveEnabled(): boolean {
    return typeof this.config.playlist === 'object' && this.config.playlist.removable === true;
  }

  private isPlaylistEnabled(): boolean {
    if (this.mode === 'playlist') return true;
    if (typeof this.config.playlist === 'boolean') return this.config.playlist;
    if (typeof this.config.playlist === 'object') return this.config.playlist.enabled ?? true;
    return this.resolveFeatures().playlist;
  }

  private resolvePlaylistDisplay(): PlaylistDisplay {
    if (typeof this.config.playlist === 'object' && this.config.playlist.display) return this.config.playlist.display;
    if (this.mode === 'mini') return 'popover';
    if (this.mode === 'bar' || this.mode === 'compact') return 'drawer';
    if (this.mode === 'card') return 'panel';
    return 'inline';
  }

  private initialPlaylistOpen(config: PlayerUIConfig): boolean {
    if (config.mode === 'playlist') return true;
    if (config.playlist === true) return true;
    return typeof config.playlist === 'object' ? (config.playlist.initiallyOpen ?? false) : false;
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
    this.disposeVolumeControl?.();
    this.disposeVolumeControl = null;
    this.volumeButton = null;
    this.artworkEl = this.titleEl = this.titleAccessibleEl = this.artistEl = this.currentTimeEl = this.durationEl = this.playlistEl = null;
    this.playButton = this.progressEl = this.volumeEl = this.muteButton = this.shuffleButton = this.loopButton = this.playlistButton = this.expandButton = null;
  }
}
