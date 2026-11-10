# Changelog

## 0.4.0-rc.7

- Added `levels`, a fourth visualizer mode with slim upward bars anchored to a bottom baseline.
- Kept the existing mirrored `spectrum` unchanged; `levels` has its own denser geometry, broader frequency coverage, response curve, and compact-mode sensitivity.
- Added `levels` to the TypeScript API, Web Component attribute parsing, runtime visualizer switching, demo controls, README, and end-user docs.
- Added regression coverage for the levels geometry and public configuration surface.
- No new runtime dependency.


## 0.4.0-rc.6

- Fixed native-audio visualizer analysis after Next/Previous and playlist track changes when the player reuses the same `<audio>` element.
- Rebuilds `captureStream()` analysis when the media `src` changes or the captured audio track ends instead of reusing a stale stream.
- Releases native analysis while YouTube playback is active so switching back to audio always starts with a fresh analyzer.
- Added regression coverage for the exact same-element/source-swap lifecycle that caused the demo visualizer to stop moving after Next.
- No visual design, sensitivity, spectrum geometry, or public API changes from rc.5.

## 0.4.0-rc.5

- Increased mini-mode visualizer sensitivity so line motion remains clearly readable at the 18px visualizer height.
- Added a smaller mini-specific spectrum boost and faster attack without changing card/full/playlist response.
- Tightened mini-mode vertical spacing around the visualizer and reduced excess lower breathing room.
- Kept the public visualizer configuration API unchanged.

## 0.4.0-rc.4

- Tightened spectrum capsule spacing to better match the reference while preserving negative space.
- Lowered the spectrum resting/minimum capsule height so quiet passages settle more naturally.
- Softened spectrum release so bars decay more fluidly after peaks.
- Kept line and pulse renderers unchanged.


## 0.4.0-rc.3

- Redesigned `spectrum` around the supplied visual references: centered rounded capsule bars instead of generic full-width analyzer sticks.
- Kept the spectrum field intentionally sparse and centered, with responsive bar count/spacing and a capped vertical envelope for a more composed silhouette.
- Added log-grouped frequency bands with peak blending, neighbor smoothing, and fast-attack/slower-release motion so adjacent bars move cohesively without looking static.
- Reworked the resting spectrum into the same capsule language so paused/idle states no longer fall back to thin line ticks.
- Left `line` and `pulse` behavior unchanged.
- Added regression coverage for spectrum geometry and attack/release behavior.

## 0.4.0-rc.2

- Tuned the visualizer response against a real dynamic music sample instead of synthetic/static assumptions.
- Added soft nonlinear waveform gain so quiet and medium passages remain visibly expressive without clipping loud sections.
- Spectrum bars now average frequency ranges and use perceptual energy shaping instead of sampling a single FFT bin.
- Pulse mode now uses shaped low-frequency energy for a clearer but still restrained response.
- Increased analyzer FFT resolution from 256 to 1024 and reduced default spectral smoothing for a more stable but responsive waveform and spectrum.
- Tuned the local demo with a user-supplied dynamic music sample and a slightly more responsive showcase configuration.
- Added regression coverage for the response curves.

## 0.4.0-rc.1

- Added an opt-in minimalist canvas visualizer with `line`, `spectrum`, and `pulse` renderers.
- Added real audio analysis for native audio/RSS playback when `HTMLMediaElement.captureStream()` is available, without rerouting or interrupting playback.
- Added an explicitly non-audio-reactive `ambient` fallback for YouTube playback, with an option to disable it.
- Added runtime `PlayerUI` controls for enabling, switching, and disabling the visualizer.
- Added `<neirox-player visualizer="…">` support and JSON configuration support.
- Added HiDPI canvas sizing, reduced-motion handling, visibility-aware animation, and cleanup of audio/animation resources.
- Added visualizer docs, demo controls, and regression coverage.
- No new runtime dependency.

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
