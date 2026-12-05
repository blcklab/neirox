# Interactive Playground

Open the repository in Principia 0.23.2 or later. The optional Overview uses the minimal layout, then **Explore Playground** opens the examples. The Docs link returns to this documentation.

The Playground pins `neirox@0.5.0`. Its Player & interface examples use the published standalone `dist/neirox.embed.js` as a side-effect import. The bundle registers `<neirox-player>` and installs the original player CSS. This avoids unresolved bare SumiJS imports from the regular UI entry. The core examples import the actual dependency-free core ESM entry.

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

Select **Import local music**, enable local audio in the host toolbar, then choose up to 20 audio files (100 MiB total). The example creates temporary object URLs inside its isolated iframe and loads them into the real neiroX playlist. Press Play manually. Clear music or rerun to release the files. Browser format/codec support varies. Do not select sensitive files for untrusted examples or packages; their code can read the files you select. Principia does not upload or persist them. The capability permits blob media only; other examples still block media, and external network connections and frames remain blocked by the DOM sandbox. For streaming, YouTube or SoundCloud, use the standalone demo (`npm run dev:demo`).

## Test a fresh GitHub commit

Push the repository changes first, then use `git rev-parse HEAD` to get the full 40-character commit SHA. Open `/blcklab/neirox?version=<SHA>` in Principia (replace `<SHA>`). The commit-pinned route avoids reusing the old branch cache and keeps the landing, docs and examples at the same revision. The new commit must be reachable by jsDelivr; this is not an offline mode. Older tags do not contain the new Playground until you create a new release containing it.

The npm assets still require the published `0.5.0` build. Verify its standalone embed and core entry are available before testing. Publish 0.5.0 before testing the new version-pinned examples.
