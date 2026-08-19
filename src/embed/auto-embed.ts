import { createPlayer, type DynamicPlayer } from '../create-player.js';
import type { PlayerConfig } from '../types/index.js';
import { configFromElement, parseEmbeddedConfig } from './config.js';
import { defineNeiroXPlayer, NEIROX_PLAYER_TAG, type NeiroXPlayerElement } from './custom-element.js';

interface AutoMountedRecord {
  player: DynamicPlayer;
  host: HTMLElement | null;
}

const mounted = new WeakMap<Element, AutoMountedRecord>();

function selectorCandidates(root: ParentNode): Element[] {
  const found = [...root.querySelectorAll('[data-neirox]')];
  if (root instanceof Element && root.matches('[data-neirox]')) found.unshift(root);
  return found;
}

function customElementCandidates(root: ParentNode): NeiroXPlayerElement[] {
  const found = [...root.querySelectorAll<NeiroXPlayerElement>(NEIROX_PLAYER_TAG)];
  if (root instanceof Element && root.matches(NEIROX_PLAYER_TAG)) found.unshift(root as NeiroXPlayerElement);
  return found;
}

function mountJsonScript(script: HTMLScriptElement): AutoMountedRecord | null {
  const text = script.textContent?.trim() ?? '';
  if (!text) return null;
  const config = parseEmbeddedConfig(text);
  const position = config.ui === false ? 'inline' : (config.ui?.position ?? 'inline');
  let host: HTMLElement | null = null;
  let target = config.target;

  if (!target && config.ui !== false) {
    host = document.createElement('div');
    host.dataset.neiroxHost = '';
    script.insertAdjacentElement('afterend', host);
    target = host;
  }

  const player = createPlayer({
    ...config,
    ...(target ? { target } : {}),
    ...(config.ui === false ? { ui: false } : {
      ui: {
        ...(config.ui ?? {}),
        ...(target ? { target } : {}),
        position
      }
    })
  });
  return { player, host };
}

function mountElement(element: HTMLElement): AutoMountedRecord | null {
  if (mounted.has(element)) return null;
  try {
    let record: AutoMountedRecord | null;
    if (element instanceof HTMLScriptElement && element.type === 'application/json') {
      record = mountJsonScript(element);
    } else {
      const config = configFromElement(element);
      const ui = config.ui === false ? {} : (config.ui ?? {});
      const next: PlayerConfig = {
        ...config,
        target: element,
        ui: { ...ui, target: element }
      };
      record = { player: createPlayer(next), host: null };
    }
    if (!record) return null;
    mounted.set(element, record);
    element.setAttribute('data-neirox-mounted', '');
    return record;
  } catch (error) {
    console.error('[neiroX] Failed to mount embed.', error);
    element.setAttribute('data-neirox-error', '');
    return null;
  }
}

export function autoMountEmbeds(root?: ParentNode): DynamicPlayer[] {
  if (typeof document === 'undefined') return [];
  const scope = root ?? document;
  const players: DynamicPlayer[] = [];
  for (const candidate of selectorCandidates(scope)) {
    if (!(candidate instanceof HTMLElement)) continue;
    const record = mountElement(candidate);
    if (record) players.push(record.player);
  }
  return players;
}

export function destroyAutoMounted(root: ParentNode | Element): void {
  if (typeof document === 'undefined') return;
  const candidates: Element[] = [];
  if (root instanceof Element) candidates.push(root);
  if ('querySelectorAll' in root) candidates.push(...root.querySelectorAll('[data-neirox-mounted]'));

  for (const candidate of candidates) {
    const record = mounted.get(candidate);
    if (!record) continue;
    record.player.destroy();
    record.host?.remove();
    mounted.delete(candidate);
    candidate.removeAttribute('data-neirox-mounted');
  }
}

export function observeNeiroX(root?: ParentNode): () => void {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return () => {};
  const scope = root ?? document;
  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const removed of mutation.removedNodes) {
        if (removed instanceof Element) destroyAutoMounted(removed);
      }
      for (const added of mutation.addedNodes) {
        if (added instanceof Element) autoMountEmbeds(added);
      }
    }
  });
  observer.observe(scope, { childList: true, subtree: true });
  return () => observer.disconnect();
}

export interface NeiroXBootstrapController {
  readonly players: DynamicPlayer[];
  disconnect(): void;
  destroy(): void;
}

export function bootstrapNeiroX(root?: ParentNode): NeiroXBootstrapController {
  if (typeof document === 'undefined') return { players: [], disconnect() {}, destroy() {} };
  const scope = root ?? document;
  defineNeiroXPlayer();
  const players = autoMountEmbeds(scope);
  const disconnect = observeNeiroX(scope);
  return {
    players,
    disconnect,
    destroy() {
      disconnect();
      destroyAutoMounted(scope);
      for (const element of customElementCandidates(scope)) element.destroy();
      for (const player of players) player.destroy();
    }
  };
}
