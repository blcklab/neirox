import { createPlayer, type DynamicPlayer } from '../create-player.js';
import type { PlayerPosition, PlayerSumiTitleEffect, PlayerSumiTitleLayout, PlayerUIMode } from '../types/index.js';

/**
 * Explicitly mounts simple `[data-neirox]` containers that provide a playlist URL.
 * For JSON embeds and `<neirox-player>`, use `neirox/embed` or the standalone CDN bundle.
 */
const readBoolean = (value: string | undefined): boolean | undefined => {
  if (value == null) return undefined;
  return !['false', '0', 'no', 'off'].includes(value.trim().toLowerCase());
};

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
        theme: (element.dataset.theme as 'light' | 'dark' | 'auto' | undefined) ?? 'auto',
        titleStyle: element.dataset.titleStyle === 'plain' ? 'plain' : 'sumi',
        sumi: {
          effect: (element.dataset.sumiEffect as PlayerSumiTitleEffect | undefined) ?? 'none',
          layout: (element.dataset.sumiLayout as PlayerSumiTitleLayout | undefined) ?? 'full',
          gradient: {
            ...(element.dataset.sumiGradientFrom ? { from: element.dataset.sumiGradientFrom } : {}),
            ...(element.dataset.sumiGradientTo ? { to: element.dataset.sumiGradientTo } : {}),
            ...(Number.isFinite(Number(element.dataset.sumiGradientAngle)) ? { angle: Number(element.dataset.sumiGradientAngle) } : {})
          }
        },
        draggable: readBoolean(element.dataset.draggable) ?? false,
        resizable: readBoolean(element.dataset.resizable) ?? false
      }
    }));
  }
  return players;
}
