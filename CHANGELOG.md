# Changelog

## 0.5.2

- Add opt-in anonymous CORS for direct audio before source selection, improve capture readiness diagnostics, and retry suspended analysis on trusted input without rerouting audio.

## 0.5.1

- Expose the existing visualizer through `mountPlayerVisualizer` in `neirox/ui` for custom interfaces. Playback ownership and source handling are unchanged.

## 0.5.0

- Added public individual SoundCloud tracks through the official visible Widget API; no new runtime dependency or API credentials.
- Added shared internal iframe backend operations, SoundCloud source helpers, source configuration, mixed-provider playback, and ambient visualizer fallback.
- Added widget load and playback acknowledgement timeouts, cleanup on track changes, and preservation of the mounted iframe during UI re-renders.
- Added a mixed-source demo and regression tests. SoundCloud playback speed, sets, short URLs and authenticated streaming remain unsupported.
- Replaced the always-visible volume slider with an icon and on-demand volume panel for mouse, keyboard and touch. The panel preserves mute and volume controls without shifting the layout.

## 0.4.0

- Added an optional minimalist canvas visualizer with four modes: `line`, mirrored `spectrum`, upward `levels`, and `pulse`.
- Added real audio analysis for native audio and RSS playback when `HTMLMediaElement.captureStream()` is available, without rerouting or interrupting playback.
- Added a clearly non-audio-reactive ambient fallback for YouTube, with an option to disable it.
- Added runtime visualizer controls, Web Component support, JSON configuration, demo controls, and end-user documentation.
- Tuned line response against real music, redesigned spectrum with centered rounded capsules, and added compact-mode sensitivity so mini/bar layouts remain visibly responsive.
- Added `levels`, a bottom-anchored upward-bar analyzer with its own geometry, frequency grouping, response curve, and compact-mode tuning.
- Fixed analyzer lifecycle across Next/Previous, playlist changes, and audio → YouTube → audio transitions when neiroX reuses the same `<audio>` element.
- Added HiDPI canvas sizing, reduced-motion handling, visibility-aware animation, cleanup, and regression coverage.
- Added no new runtime dependency.

## 0.3.0

- Added direct-audio, YouTube, and RSS/Atom source support behind the existing track/playlist model.
- YouTube URLs are auto-detected and use the official visible YouTube iframe player.
- RSS/podcast feeds normalize audio enclosures into regular neiroX playlists, with proxy and custom-fetcher support.
- Added `neirox/sources` helpers and RSS support for the custom element.
- Added and hardened multiple-playlist support, switching, per-playlist session restoration, create/remove APIs, and the opt-in playlist creation wizard.
- Preserved existing single-playlist and `Track.src` usage.
- Hardened source integrity so generated JavaScript cannot shadow TypeScript source during tests.
- Added stable CI and tagged npm publishing workflows.
- Added repository-only end-user documentation under `docs/` and maintainer notes under gitignored `.internal/`.
- Updated Vite to 7.3.7.

## 0.2.0-rc.1

Multiple-playlist release candidate.

- Added `loadPlaylists()` for playlist collections and playlist arrays.
- Added `selectPlaylist()` with in-memory per-playlist track/time restoration.
- Added `createPlaylist()`, `removePlaylist()`, and `addTrackToPlaylist()`.
- Added playlist collection events: `playlistschange`, `activeplaylistchange`, `playlistcreated`, and `playlistremoved`.
- Added a built-in playlist switcher to the playlist panel.
- Added an opt-in three-step create-playlist wizard.
- Added optional playlist removal controls.
- Added `playlists-src` support for `<neirox-player>`.
- Preserved the existing single-playlist `playlist` and `loadPlaylist()` APIs.
- Kept minimize, fullscreen, drag/resize, SumiJS titles, and playback behavior unchanged.

## 0.1.1

- Added opt-in `ui.minimizable` support with `minimize()`, `restore()`, `toggleMinimized()`, and `isMinimized()`.
- Minimized players render only Previous, Play/Pause, and Next while preserving playback, track, time, mode, theme, playlist, and free-position state.
- Added `minimizable` support to the `<neirox-player>` custom element.
- Kept dragging available while minimized and temporarily disabled resize handles until restore.
- Updated Vite to `7.3.6` to address development-server security advisories.
- Replaced the legacy TypeScript CommonJS compilation pass with an esbuild CommonJS bundle so modern SumiJS subpath exports resolve reliably.
- Bundled SumiJS into CommonJS entry points while keeping the ESM build dependency-based and tree-shakeable.
- Strengthened release smoke/package verification across ESM, CommonJS, core, UI, and embed entry points.
- Changed test audio fixtures to data URLs to avoid Happy DOM localhost connection noise.

## 0.1.0

- Fullscreen/expand off is mode-driven and restores the last non-expanded mode even if transient UI state is disturbed.
- Restored the exact pre-expand UI mode when the expand/full control is toggled off.

- Mini mode now keeps its horizontal layout at corner positions.
- Long Sumi titles in mini mode use an overflow-aware marquee.
- Expand/collapse now restores the exact mode active before expansion and no longer gets overwritten by same-breakpoint responsive observer rerenders.
- Playlist panels now show the current playlist title when provided.

First stable release of neiroX.

- Framework-agnostic HTML audio player with TypeScript support.
- Headless core plus responsive built-in UI.
- Minimal, mini, bar, compact, card, full, and playlist modes.
- Inline, docked, corner, and free positioning.
- Optional native drag and resize controls.
- Playlist, queue, shuffle, loop, seeking, volume, mute, and playback rate.
- Light, dark, automatic, and CSS-token theming.
- SumiJS ASCII track titles with full, fitted, and smushed layouts plus accent, gradient, and glow effects.
- Media Session, keyboard controls, persistence, and accessibility support.
- Copy-paste `<neirox-player>` and JSON embed support.
- ESM, CommonJS, declarations, and standalone browser embed builds.
