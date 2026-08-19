import { Player } from './core/player.js';
import { PlayerUI } from './ui/player-ui.js';
import type { PlayerConfig } from './types/index.js';

export class DynamicPlayer extends Player {
  readonly ui: PlayerUI | null;

  constructor(config: PlayerConfig = {}) {
    super(config);
    if (config.ui === false || (!config.ui && !config.target) || typeof document === 'undefined') {
      this.ui = null;
      return;
    }
    const uiConfig = config.ui ?? {};
    this.ui = new PlayerUI(this, { ...uiConfig, ...(config.target && !uiConfig.target ? { target: config.target } : {}) });
    this.ui.mount();
  }

  override destroy(): void {
    this.ui?.destroy();
    super.destroy();
  }
}

export function createPlayer(config: PlayerConfig = {}): DynamicPlayer {
  return new DynamicPlayer(config);
}
