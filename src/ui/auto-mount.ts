import { createPlayer, type DynamicPlayer } from '../create-player.js';
import type { PlayerPosition, PlayerUIMode } from '../types/index.js';

/**
 * Explicitly mounts simple `[data-neirox]` containers that provide a playlist URL.
 * For JSON embeds and `<neirox-player>`, use `neirox/embed` or the standalone CDN bundle.
 */
export function autoMount(root: ParentNode = document): DynamicPlayer[] {
  const players: DynamicPlayer[] = [];
  for (const element of root.querySelectorAll<HTMLElement>('[data-neirox]')) {
    const playlist = element.dataset.playlist;
    if (!playlist) continue;
    players.push(createPlayer({
      playlist,
      target: element,
      ui: {
        mode: (element.dataset.mode as PlayerUIMode | undefined) ?? 'bar',
        position: (element.dataset.position as PlayerPosition | undefined) ?? 'inline',
        theme: (element.dataset.theme as 'light' | 'dark' | 'auto' | undefined) ?? 'auto'
      }
    }));
  }
  return players;
}
