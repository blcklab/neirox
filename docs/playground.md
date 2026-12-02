# Interactive Playground

Open the repository in Principia 0.23.1 or later. The optional Overview uses the minimal layout, then **Explore Playground** opens the examples. The Docs link returns to this documentation.

The Playground pins `neirox@0.4.0`. Its Player & interface examples use the published standalone `dist/neirox.embed.js` as a side-effect import. The bundle registers `<neirox-player>` and installs the original player CSS. This avoids unresolved bare SumiJS imports from the regular UI entry. The core examples import the actual dependency-free core ESM entry.

## Explore the interface

- Player modes — all seven layouts and three appearance choices.
- Layout gallery — mini, bar and card in one preview.
- Playback settings — real state changes for volume, mute, shuffle, repeat and speed.
- Expand and minimize — real UI methods and restoration.
- Floating player — drag, resize and reset the player position.
- Visualizer settings — line, spectrum, levels and pulse configuration in the idle state.
- Theme and title settings — theme, plain or SumiJS title and title effects.
- Playlist manager — create, switch and remove empty playlists without loading tracks.
- RSS feed parser — parse inline XML into track metadata without fetching audio.

## Core & utilities

Queue ordering, shuffle traversal, playlist collections, source detection, time formatting and RSS proxy URL construction execute in the disposable Module Worker. URL examples use reserved example hosts and are not fetched.

## Playback boundary

Principia's current DOM sandbox denies media loading, network connections, storage and external iframes. These examples intentionally do not load audio, YouTube, remote feeds or persistent state. They do not simulate audio playback or analyzer samples. The visualizer stays at rest. To test actual playback and visualizers, use neiroX's existing standalone demo:

```bash
npm ci
npm run dev:demo
```

Use the URL printed by Vite. Real media playback and RSS network loading require their normal browser permissions and source CORS support. No Principia sandbox settings need to change.

## Test a fresh GitHub commit

Push the repository changes first, then use `git rev-parse HEAD` to get the full 40-character commit SHA. Open `/blcklab/neirox?version=<SHA>` in Principia (replace `<SHA>`). The commit-pinned route avoids reusing the old branch cache and keeps the landing, docs and examples at the same revision. The new commit must be reachable by jsDelivr; this is not an offline mode. Older tags do not contain the new Playground until you create a new release containing it.

The npm assets still require the published `0.4.0` build. Verify its standalone embed and core entry are available before testing. No npm republish is needed if they already match this source.
