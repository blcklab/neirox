import { createPlayer, type DynamicPlayer } from '../create-player.js';
import type { PlayerPosition, PlayerUIMode } from '../types/index.js';
import { configFromElement } from './config.js';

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
      return ['src', 'mode', 'position', 'theme'];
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
      else if (name === 'src' && newValue) void this.instance.loadPlaylist(newValue);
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
