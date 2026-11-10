import { createPlayer, type DynamicPlayer } from '../create-player.js';
import type { PlayerPosition, PlayerSumiTitleEffect, PlayerSumiTitleLayout, PlayerUIMode, PlayerVisualizerType } from '../types/index.js';
import { configFromElement, parseBooleanAttribute } from './config.js';

export const NEIROX_PLAYER_TAG = 'neirox-player';

export interface NeiroXPlayerElement extends HTMLElement {
  readonly player: DynamicPlayer | null;
  reload(): void;
  destroy(): void;
}

export function defineNeiroXPlayer(tagName = NEIROX_PLAYER_TAG): void {
  if (typeof window === 'undefined' || typeof customElements === 'undefined' || customElements.get(tagName)) return;

  class NeiroXPlayerHTMLElement extends HTMLElement implements NeiroXPlayerElement {
    private instance: DynamicPlayer | null = null;
    private source = '';
    private mountTimer: ReturnType<typeof setTimeout> | null = null;

    static get observedAttributes(): string[] {
      return ['src', 'playlists-src', 'rss-src', 'mode', 'position', 'theme', 'title-style', 'sumi-effect', 'sumi-layout', 'sumi-gradient-from', 'sumi-gradient-to', 'sumi-gradient-angle', 'draggable', 'resizable', 'minimizable', 'visualizer'];
    }

    constructor() {
      super();
      this.addEventListener('dragstart', (event) => {
        if (this.instance?.ui?.isDraggable()) event.preventDefault();
      });
    }

    get player(): DynamicPlayer | null { return this.instance; }

    connectedCallback(): void {
      if (!this.source) this.source = this.textContent?.trim() ?? '';
      this.scheduleMount();
    }

    disconnectedCallback(): void {
      this.destroy();
    }

    attributeChangedCallback(name: string, _oldValue: string | null, newValue: string | null): void {
      if (!this.instance) return;
      if (name === 'mode' && newValue) this.instance.ui?.setMode(newValue as PlayerUIMode);
      else if (name === 'position' && newValue) this.instance.ui?.setPosition(newValue as PlayerPosition);
      else if (name === 'theme' && newValue) this.instance.ui?.setTheme(newValue as 'light' | 'dark' | 'auto');
      else if (name === 'title-style' && (newValue === 'sumi' || newValue === 'plain')) this.instance.ui?.setTitleStyle(newValue);
      else if (name === 'sumi-effect' && newValue && ['none', 'accent', 'gradient', 'glow'].includes(newValue)) this.instance.ui?.setSumiEffect(newValue as PlayerSumiTitleEffect);
      else if (name === 'sumi-layout' && newValue && ['full', 'fitted', 'smushed'].includes(newValue)) this.instance.ui?.setSumiLayout(newValue as PlayerSumiTitleLayout);
      else if (name === 'sumi-gradient-from' && newValue) this.instance.ui?.setSumiGradient({ from: newValue });
      else if (name === 'sumi-gradient-to' && newValue) this.instance.ui?.setSumiGradient({ to: newValue });
      else if (name === 'sumi-gradient-angle' && newValue && Number.isFinite(Number(newValue))) this.instance.ui?.setSumiGradient({ angle: Number(newValue) });
      else if (name === 'draggable') this.instance.ui?.setDraggable(parseBooleanAttribute(newValue) ?? false);
      else if (name === 'resizable') this.instance.ui?.setResizable(parseBooleanAttribute(newValue) ?? false);
      else if (name === 'minimizable') this.instance.ui?.setMinimizable(parseBooleanAttribute(newValue) ?? false);
      else if (name === 'visualizer') {
        const normalized = newValue?.trim().toLowerCase() ?? '';
        if (newValue == null || ['false', '0', 'no', 'off', 'none'].includes(normalized)) this.instance.ui?.setVisualizer(false);
        else if (['line', 'spectrum', 'levels', 'pulse'].includes(normalized)) this.instance.ui?.setVisualizer(normalized as PlayerVisualizerType);
        else this.instance.ui?.setVisualizer(parseBooleanAttribute(newValue) ?? true);
      }
      else if (name === 'rss-src' && newValue) void this.instance.loadRss(newValue);
      else if (name === 'playlists-src' && newValue && !this.hasAttribute('rss-src')) void this.instance.loadPlaylists(newValue);
      else if (name === 'src' && newValue && !this.hasAttribute('playlists-src') && !this.hasAttribute('rss-src')) void this.instance.loadPlaylist(newValue);
    }

    reload(): void {
      this.destroy();
      this.mountNow();
    }

    destroy(): void {
      if (this.mountTimer) clearTimeout(this.mountTimer);
      this.mountTimer = null;
      this.instance?.destroy();
      this.instance = null;
    }

    private scheduleMount(): void {
      if (this.instance || this.mountTimer) return;
      this.mountTimer = setTimeout(() => {
        this.mountTimer = null;
        if (this.isConnected) this.mountNow();
      }, 0);
    }

    private mountNow(): void {
      if (this.instance) return;
      const config = configFromElement(this, this.source);
      this.replaceChildren();
      const ui = config.ui === false ? {} : (config.ui ?? {});
      this.instance = createPlayer({
        ...config,
        target: this,
        ui: { ...ui, target: this }
      });
    }
  }

  customElements.define(tagName, NeiroXPlayerHTMLElement);
}
