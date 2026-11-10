import type { PlayerConfig, PlayerPosition, PlayerSumiTitleEffect, PlayerSumiTitleLayout, PlayerTitleStyle, PlayerUIMode, PlayerVisualizerType, PlaylistData } from '../types/index.js';

const UI_MODES = new Set<PlayerUIMode>(['minimal', 'mini', 'bar', 'compact', 'card', 'full', 'playlist']);
const POSITIONS = new Set<PlayerPosition>(['inline', 'top', 'bottom', 'top-left', 'top-right', 'bottom-left', 'bottom-right', 'free']);
const THEMES = new Set(['light', 'dark', 'auto'] as const);
const TITLE_STYLES = new Set<PlayerTitleStyle>(['sumi', 'plain']);
const SUMI_EFFECTS = new Set<PlayerSumiTitleEffect>(['none', 'accent', 'gradient', 'glow']);
const SUMI_LAYOUTS = new Set<PlayerSumiTitleLayout>(['full', 'fitted', 'smushed']);
const VISUALIZER_TYPES = new Set<PlayerVisualizerType>(['line', 'spectrum', 'levels', 'pulse']);

export function parseBooleanAttribute(value: string | null): boolean | undefined {
  if (value == null) return undefined;
  const normalized = value.trim().toLowerCase();
  if (normalized === '' || normalized === 'true' || normalized === '1' || normalized === 'yes' || normalized === 'on') return true;
  if (normalized === 'false' || normalized === '0' || normalized === 'no' || normalized === 'off') return false;
  return true;
}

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
  if (Array.isArray(parsed)) {
    if (parsed.every(isPlaylist)) return { playlists: parsed as PlaylistData[] };
    return { playlist: { tracks: parsed } as PlaylistData };
  }
  if (isPlaylist(parsed)) return { playlist: parsed };
  if (!isObject(parsed)) throw new TypeError('neiroX embed JSON must be an object, playlist, or track array.');
  return parsed as PlayerConfig;
}

export function configFromElement(element: HTMLElement, embeddedSource?: string): PlayerConfig {
  let config: PlayerConfig = {};
  const raw = embeddedSource ?? '';
  if (raw.trim()) config = parseEmbeddedConfig(raw);

  const src = element.getAttribute('src') ?? element.dataset.playlist;
  const playlistsSrc = element.getAttribute('playlists-src') ?? element.dataset.playlists;
  const rssSrc = element.getAttribute('rss-src') ?? element.dataset.rss;
  const modeRaw = element.getAttribute('mode') ?? element.dataset.mode;
  const positionRaw = element.getAttribute('position') ?? element.dataset.position;
  const themeRaw = element.getAttribute('theme') ?? element.dataset.theme;
  const titleStyleRaw = element.getAttribute('title-style') ?? element.dataset.titleStyle;
  const sumiEffectRaw = element.getAttribute('sumi-effect') ?? element.dataset.sumiEffect;
  const sumiLayoutRaw = element.getAttribute('sumi-layout') ?? element.dataset.sumiLayout;
  const sumiGradientFrom = element.getAttribute('sumi-gradient-from') ?? element.dataset.sumiGradientFrom;
  const sumiGradientTo = element.getAttribute('sumi-gradient-to') ?? element.dataset.sumiGradientTo;
  const sumiGradientAngleRaw = element.getAttribute('sumi-gradient-angle') ?? element.dataset.sumiGradientAngle;
  const autoplayRaw = element.getAttribute('autoplay') ?? element.dataset.autoplay;
  const expandableRaw = element.getAttribute('expandable') ?? element.dataset.expandable;
  const minimizableRaw = element.getAttribute('minimizable') ?? element.dataset.minimizable;
  const draggableRaw = element.getAttribute('draggable') ?? element.dataset.draggable;
  const resizableRaw = element.getAttribute('resizable') ?? element.dataset.resizable;
  const visualizerRaw = element.getAttribute('visualizer') ?? element.dataset.visualizer;

  const uiBase = config.ui === false ? {} : (config.ui ?? {});
  const ui = { ...uiBase };

  if (modeRaw && UI_MODES.has(modeRaw as PlayerUIMode)) ui.mode = modeRaw as PlayerUIMode;
  if (positionRaw && POSITIONS.has(positionRaw as PlayerPosition)) ui.position = positionRaw as PlayerPosition;
  if (themeRaw && THEMES.has(themeRaw as 'light' | 'dark' | 'auto')) ui.theme = themeRaw as 'light' | 'dark' | 'auto';
  if (titleStyleRaw && TITLE_STYLES.has(titleStyleRaw as PlayerTitleStyle)) ui.titleStyle = titleStyleRaw as PlayerTitleStyle;

  const sumi = { ...(ui.sumi ?? {}) };
  if (sumiEffectRaw && SUMI_EFFECTS.has(sumiEffectRaw as PlayerSumiTitleEffect)) sumi.effect = sumiEffectRaw as PlayerSumiTitleEffect;
  if (sumiLayoutRaw && SUMI_LAYOUTS.has(sumiLayoutRaw as PlayerSumiTitleLayout)) sumi.layout = sumiLayoutRaw as PlayerSumiTitleLayout;
  if (sumiGradientFrom || sumiGradientTo || sumiGradientAngleRaw) {
    const angle = sumiGradientAngleRaw == null ? undefined : Number(sumiGradientAngleRaw);
    sumi.gradient = {
      ...(sumi.gradient ?? {}),
      ...(sumiGradientFrom ? { from: sumiGradientFrom } : {}),
      ...(sumiGradientTo ? { to: sumiGradientTo } : {}),
      ...(typeof angle === 'number' && Number.isFinite(angle) ? { angle } : {})
    };
  }
  if (Object.keys(sumi).length > 0) ui.sumi = sumi;

  if (expandableRaw != null) ui.expandable = parseBooleanAttribute(expandableRaw) ?? false;
  if (minimizableRaw != null) ui.minimizable = parseBooleanAttribute(minimizableRaw) ?? false;
  if (draggableRaw != null) ui.draggable = parseBooleanAttribute(draggableRaw) ?? false;
  if (resizableRaw != null) ui.resizable = parseBooleanAttribute(resizableRaw) ?? false;
  if (visualizerRaw != null) {
    const normalized = visualizerRaw.trim().toLowerCase();
    if (['false', '0', 'no', 'off', 'none'].includes(normalized)) ui.visualizer = false;
    else if (VISUALIZER_TYPES.has(normalized as PlayerVisualizerType)) ui.visualizer = { enabled: true, type: normalized as PlayerVisualizerType };
    else ui.visualizer = parseBooleanAttribute(visualizerRaw) ?? true;
  }

  return {
    ...config,
    ...(rssSrc ? { source: { type: 'rss' as const, url: rssSrc } } : {}),
    ...(src && !playlistsSrc && !rssSrc ? { playlist: src } : {}),
    ...(playlistsSrc && !rssSrc ? { playlists: playlistsSrc } : {}),
    ...(autoplayRaw != null ? { autoplay: autoplayRaw === '' || autoplayRaw === 'true' } : {}),
    ui
  };
}
