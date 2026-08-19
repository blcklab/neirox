# neiroX

neiroX is a lightweight, framework-agnostic TypeScript music player with a headless core and an optional dynamic DOM UI.

- Zero runtime dependencies
- Native `HTMLAudioElement`
- Vanilla JS/TS, Vue, React, Svelte, Astro, or static HTML
- Typed events and immutable public state
- Queue, shuffle, loop, persistence, Media Session, keyboard controls
- Inline, docked, and floating player positions
- Minimal, mini, bar, compact, card, full, and playlist modes
- ESM + CJS + `.d.ts`
- No top-level DOM or playback side effects
- Optional copy-paste CDN embed and `<neirox-player>` custom element

## Install

```bash
npm install neirox
```

## Copy-paste CDN embed

After publishing to npm, a plain HTML site can use the standalone embed bundle with no npm, framework, or build step. The standalone bundle injects the neiroX UI styles, registers `<neirox-player>`, mounts JSON embeds, and watches added/removed embed nodes for cleanup.

```html
<script src="https://cdn.jsdelivr.net/npm/neirox@latest/dist/neirox.embed.js"></script>

<neirox-player
  src="/music/playlist.json"
  mode="bar"
  position="bottom"
  theme="dark">
</neirox-player>
```

`src` points to the normal neiroX playlist JSON contract:

```json
{
  "tracks": [
    {
      "id": "night-drive",
      "src": "/music/night-drive.mp3",
      "title": "Night Drive",
      "artist": "Artist",
      "artwork": "/covers/night-drive.webp"
    }
  ]
}
```

You can also keep the complete player configuration directly in HTML:

```html
<script src="https://cdn.jsdelivr.net/npm/neirox@latest/dist/neirox.embed.js"></script>

<script type="application/json" data-neirox>
{
  "playlist": {
    "tracks": [
      {
        "id": "song-1",
        "src": "/music/song.mp3",
        "title": "My Song",
        "artist": "Artist"
      }
    ]
  },
  "ui": {
    "mode": "mini",
    "position": "bottom-right",
    "theme": "auto",
    "expandable": true
  }
}
</script>
```

The JSON block is inert data (`type="application/json"`), so the browser does not execute its contents as JavaScript. neiroX creates an internal host for it and removes the player cleanly if the source node is later removed from the page.

A custom element may also contain JSON directly:

```html
<neirox-player mode="card" theme="dark">
{
  "playlist": {
    "tracks": [
      { "id": "1", "src": "/song.mp3", "title": "Song" }
    ]
  }
}
</neirox-player>
```

The standalone bundle exposes a small global API as `window.neiroX` for advanced no-build usage:

```js
neiroX.startNeiroXEmbed();
neiroX.defineNeiroXPlayer();
neiroX.autoMountEmbeds();
```

The normal npm/module entries do **not** auto-scan the DOM. Auto behavior belongs only to the standalone embed bundle.

## Programmatic embed module

For applications that want the embed lifecycle but still use a bundler:

```ts
import {
  bootstrapNeiroX,
  defineNeiroXPlayer,
  autoMountEmbeds
} from 'neirox/embed';

const controller = bootstrapNeiroX();

// Later, if the whole embed environment should be shut down:
controller.destroy();
```

Importing `neirox/embed` itself is side-effect-free; call `bootstrapNeiroX()` explicitly.

## 30-second start

Import the stylesheet once when using the built-in UI:

```ts
import 'neirox/styles.css';
import { createPlayer } from 'neirox';

const player = createPlayer({
  playlist: {
    tracks: [
      {
        id: 'night-drive',
        src: '/music/night-drive.mp3',
        title: 'Night Drive',
        artist: 'Artist',
        artwork: '/covers/night-drive.webp'
      }
    ]
  },
  target: '#music-player',
  ui: {
    mode: 'bar',
    position: 'inline'
  }
});
```

## Headless core

```ts
import { Player } from 'neirox/core';

const player = new Player();

await player.loadPlaylist({
  tracks: [{ id: '1', src: '/song.mp3', title: 'Song' }]
});

player.on('trackchange', ({ track }) => console.log(track.title));
await player.play();
```

Importing `neirox/core` does not include the DOM UI entry point.

## Track JSON

```ts
interface Track {
  id: string;
  src: string;
  title: string;
  artist?: string;
  album?: string;
  artwork?: string;
  duration?: number;
  year?: number;
  genre?: string;
  description?: string;
  lyrics?: string;
  lyricsUrl?: string;
  waveform?: string | number[];
  accentColor?: string;
  [key: string]: unknown;
}
```

Unknown fields are preserved. Add application metadata without adapting the player schema.

```ts
{
  id: 'world-theme',
  src: '/music/world.mp3',
  title: 'Black Lab Prime',
  world: 'black-lab-prime',
  mood: 'night'
}
```

## Remote playlist JSON

```ts
await player.loadPlaylist('/music/playlist.json');
```

## UI modes

```ts
player.ui?.setMode('minimal');
player.ui?.setMode('mini');
player.ui?.setMode('bar');
player.ui?.setMode('compact');
player.ui?.setMode('card');
player.ui?.setMode('full');
player.ui?.setMode('playlist');
```

Changing UI mode does not recreate the underlying audio player.

## Positioning

```ts
player.ui?.setPosition('inline');
player.ui?.setPosition('top');
player.ui?.setPosition('bottom');
player.ui?.setPosition('top-left');
player.ui?.setPosition('top-right');
player.ui?.setPosition('bottom-left');
player.ui?.setPosition('bottom-right');
```

Floating/docked positions support safe-area insets.

## Expand / collapse

```ts
const player = createPlayer({
  playlist,
  ui: {
    mode: 'mini',
    expandable: true,
    collapsedMode: 'mini',
    expandedMode: 'full'
  }
});

player.ui?.expand();
player.ui?.collapse();
```

## Responsive UI

```ts
ui: {
  mode: 'bar',
  responsive: {
    mobile: 'mini',
    tablet: 'compact',
    desktop: 'bar'
  }
}
```

## Playback API

```ts
await player.play();
player.pause();
await player.toggle();
player.stop();
await player.next();
await player.previous();
player.seek(42);
player.seekBy(10);
player.setVolume(0.8);
player.setMuted(true);
player.mute();
player.unmute();
player.setPlaybackRate(1.25);
player.setShuffle(true);
player.setLoop('playlist');
await player.selectTrack('track-id');
```

## Queue

```ts
player.queue.add(track);
player.queue.playNext(track);
player.queue.remove(track.id);
player.queue.move(track.id, 0);
player.queue.clear();
player.queue.getTracks();
```

The queue is separate from the original playlist object.

## State

```ts
const state = player.getState();
```

Statuses:

```txt
idle | loading | ready | playing | paused | buffering | ended | error
```

Subscribe to all state changes:

```ts
const unsubscribe = player.subscribe((state) => {
  console.log(state.status, state.currentTime);
});
```

## Events

```ts
player.on('play', handler);
player.on('pause', handler);
player.on('ended', handler);
player.on('trackchange', handler);
player.on('timeupdate', handler);
player.on('volumechange', handler);
player.on('playlistchange', handler);
player.on('queuechange', handler);
player.on('error', handler);
```

`on()` returns an unsubscribe function. `off()` and `once()` are also available.

## Persistence

```ts
const player = createPlayer({
  playlist,
  persistence: {
    enabled: true,
    key: 'site-music',
    restore: true
  }
});
```

Track, position, volume, mute, shuffle, and loop are restored. Playback itself is not blindly resumed because browsers may require fresh user interaction.

## Media Session

```ts
createPlayer({ playlist, mediaSession: true });
```

When supported by the browser, track metadata and system play/pause/seek/next/previous actions are connected to the player.

## Keyboard

```ts
createPlayer({ playlist, keyboard: true });
```

Default shortcuts:

- Space: play/pause
- Left / Right: seek
- Up / Down: volume
- M: mute
- N: next
- P: previous

Inputs, textareas, selects, and contenteditable regions are ignored.

## Theming

```ts
ui: { theme: 'auto' }
```

Use `light`, `dark`, or `auto`. Override CSS variables on the player or an ancestor:

```css
.nx-player {
  --player-background: #111217;
  --player-text: #f7f7fb;
  --player-muted: #9294a0;
  --player-accent: #8b5cf6;
  --player-radius: 20px;
  --player-artwork-radius: 12px;
}
```

Tracks can optionally provide `accentColor` to change the active player's accent dynamically.

## Runtime theme switching

```ts
player.ui?.setTheme('dark');
player.ui?.setTheme('light');
player.ui?.setTheme('auto');
```

## Declarative auto-mount

Auto-mount is explicit; importing the package never scans the DOM.

```html
<div
  data-neirox
  data-playlist="/music/playlist.json"
  data-mode="card"
  data-position="inline"
  data-theme="auto"
></div>
```

```ts
import { autoMount } from 'neirox/ui';
autoMount();
```

## Accessibility

The built-in UI uses native buttons and range inputs, keyboard focus states, ARIA labels, pressed states, busy state, and `prefers-reduced-motion` support.

## Multiple players

```ts
const music = createPlayer({ playlist: musicPlaylist, ui: false });
const preview = createPlayer({ playlist: previewPlaylist, ui: false });
```

Instances do not share queue or playback state.

## Cleanup

```ts
player.destroy();
```

This removes player listeners, keyboard handlers, Media Session handlers, UI observers, DOM UI, and the audio source.

## Package entry points

```ts
import { createPlayer, PlayerUI } from 'neirox';
import { Player } from 'neirox/core';
import { PlayerUI as UIOnly } from 'neirox/ui';
import { bootstrapNeiroX } from 'neirox/embed';
import type { Track, PlaylistData, PlayerState } from 'neirox';
```

Built-in styles:

```ts
import 'neirox/styles.css';
```

Standalone no-build browser file after publishing:

```txt
dist/neirox.embed.js
```

## Development

```bash
npm install
npm run typecheck
npm test
npm run build
npm run size
npm run smoke
npm run dev:demo
```

## Browser target

Modern ES2020+ browsers with `HTMLAudioElement`. Media Session and ResizeObserver behavior is feature-detected.

## License

MIT
