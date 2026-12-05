import type { Player } from '../core/player.js';
import type { PlayerVisualizerInput } from '../types/index.js';
import { PlayerVisualizer } from './visualizer.js';

/** Mount the existing visualizer on a dedicated host, without creating or owning a player.
 * The caller owns the host; dispose before reusing it. Player destruction also disposes it.
 */
export function mountPlayerVisualizer(
  player: Player,
  host: HTMLElement,
  input: PlayerVisualizerInput = true
): () => void {
  const visualizer = new PlayerVisualizer(player, input);
  let disposed = false;
  let offState: (() => void) | undefined;
  let offDestroy: (() => void) | undefined;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    // Visualization is optional and must never interrupt playback or teardown.
    try { offState?.(); } catch { /* best effort */ }
    try { offDestroy?.(); } catch { /* best effort */ }
    try { visualizer.destroy(); } catch { /* best effort */ }
  };
  try {
    visualizer.mount(host);
    offState = player.on('statechange', state => {
      if (disposed) return;
      try { visualizer.update(state); } catch { dispose(); }
    });
    offDestroy = player.on('destroy', dispose);
  } catch (error) {
    dispose();
    throw error;
  }
  return dispose;
}
