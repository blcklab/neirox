import type { PlayerConfig, PlayerPosition, PlayerUIMode, PlaylistData } from '../types/index.js';

const UI_MODES = new Set<PlayerUIMode>(['minimal', 'mini', 'bar', 'compact', 'card', 'full', 'playlist']);
const POSITIONS = new Set<PlayerPosition>(['inline', 'top', 'bottom', 'top-left', 'top-right', 'bottom-left', 'bottom-right']);
const THEMES = new Set(['light', 'dark', 'auto'] as const);

type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPlaylist(value: unknown): value is PlaylistData {
  return isObject(value) && Array.isArray(value.tracks);
}

export function parseEmbeddedConfig(source: string): PlayerConfig {
  const text = source.trim();
  if (!text) return {};
  const parsed: unknown = JSON.parse(text);
  if (Array.isArray(parsed)) return { playlist: { tracks: parsed } as PlaylistData };
  if (isPlaylist(parsed)) return { playlist: parsed };
  if (!isObject(parsed)) throw new TypeError('neiroX embed JSON must be an object, playlist, or track array.');
  return parsed as PlayerConfig;
}

export function configFromElement(element: HTMLElement, embeddedSource?: string): PlayerConfig {
  let config: PlayerConfig = {};
  const raw = embeddedSource ?? '';
  if (raw.trim()) config = parseEmbeddedConfig(raw);

  const src = element.getAttribute('src') ?? element.dataset.playlist;
  const modeRaw = element.getAttribute('mode') ?? element.dataset.mode;
  const positionRaw = element.getAttribute('position') ?? element.dataset.position;
  const themeRaw = element.getAttribute('theme') ?? element.dataset.theme;
  const autoplayRaw = element.getAttribute('autoplay') ?? element.dataset.autoplay;
  const expandableRaw = element.getAttribute('expandable') ?? element.dataset.expandable;

  const uiBase = config.ui === false ? {} : (config.ui ?? {});
  const ui = { ...uiBase };

  if (modeRaw && UI_MODES.has(modeRaw as PlayerUIMode)) ui.mode = modeRaw as PlayerUIMode;
  if (positionRaw && POSITIONS.has(positionRaw as PlayerPosition)) ui.position = positionRaw as PlayerPosition;
  if (themeRaw && THEMES.has(themeRaw as 'light' | 'dark' | 'auto')) ui.theme = themeRaw as 'light' | 'dark' | 'auto';
  if (expandableRaw != null) ui.expandable = expandableRaw === '' || expandableRaw === 'true';

  return {
    ...config,
    ...(src ? { playlist: src } : {}),
    ...(autoplayRaw != null ? { autoplay: autoplayRaw === '' || autoplayRaw === 'true' } : {}),
    ui
  };
}
