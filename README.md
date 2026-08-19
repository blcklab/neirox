# neiroX

A lightweight, framework-agnostic music player for modern websites.

Use neiroX with plain HTML, JavaScript, TypeScript, Vue, React, Svelte, Astro, or any other frontend stack.

- Zero runtime dependencies
- Responsive built-in player UI
- Headless mode
- Playlist, queue, shuffle, and loop
- Inline, docked, and floating layouts
- Light, dark, and automatic themes
- Media Session and keyboard controls
- Copy-paste CDN embed
- TypeScript support

## Install

```bash
npm install neirox
```

## Quick start

```html
<div id="music-player"></div>
```

```ts
import { createPlayer } from 'neirox';
import 'neirox/styles.css';

const player = createPlayer({
  target: '#music-player',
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
  ui: {
    mode: 'bar',
    position: 'inline',
    theme: 'auto'
  }
});
```

That's it. neiroX creates the player UI and handles playback.

## Use without npm

Add neiroX directly to a normal HTML page:

```html
<script src="https://cdn.jsdelivr.net/npm/neirox@latest/dist/neirox.embed.js"></script>

<neirox-player
  src="/music/playlist.json"
  mode="bar"
  position="bottom"
  theme="dark">
</neirox-player>
```

Example `playlist.json`:

```json
{
  "tracks": [
    {
      "id": "night-drive",
      "src": "/music/night-drive.mp3",
      "title": "Night Drive",
      "artist": "Artist",
      "artwork": "/covers/night-drive.webp"
    },
    {
      "id": "blue-moon",
      "src": "/music/blue-moon.mp3",
      "title": "Blue Moon",
      "artist": "Artist"
    }
  ]
}
```

You can also put the configuration directly in HTML:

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

## Tracks

A track only needs `id`, `src`, and `title`:

```ts
{
  id: 'song-1',
  src: '/music/song.mp3',
  title: 'My Song'
}
```

Optional metadata:

```ts
{
  artist: 'Artist',
  album: 'Album',
  artwork: '/cover.webp',
  duration: 240,
  year: 2026,
  genre: 'Electronic',
  accentColor: '#8b5cf6'
}
```

Custom fields are preserved, so you can attach your own metadata.

## Load a playlist

From a JSON file:

```ts
await player.loadPlaylist('/music/playlist.json');
```

Or directly:

```ts
await player.loadPlaylist({
  tracks: [
    { id: '1', src: '/music/song.mp3', title: 'Song' }
  ]
});
```

## Player modes

Available modes:

```text
minimal
mini
bar
compact
card
full
playlist
```

Change modes at runtime:

```ts
player.ui?.setMode('mini');
player.ui?.setMode('bar');
player.ui?.setMode('full');
```

Changing the UI mode does not restart the current track.

## Player positions

Available positions:

```text
inline
top
bottom
top-left
top-right
bottom-left
bottom-right
```

Bottom player:

```ts
createPlayer({
  playlist,
  ui: {
    mode: 'bar',
    position: 'bottom'
  }
});
```

Floating player:

```ts
createPlayer({
  playlist,
  ui: {
    mode: 'mini',
    position: 'bottom-right'
  }
});
```

## Responsive layouts

```ts
createPlayer({
  playlist,
  ui: {
    mode: 'bar',
    responsive: {
      mobile: 'mini',
      tablet: 'compact',
      desktop: 'bar'
    }
  }
});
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
player.mute();
player.unmute();
player.setPlaybackRate(1.25);
player.setShuffle(true);
player.setLoop('playlist');
```

Loop modes are `none`, `track`, and `playlist`.

Select a track:

```ts
await player.selectTrack('song-2');
```

Read the current track or state:

```ts
const track = player.getCurrentTrack();
const state = player.getState();
```

## Queue

```ts
player.queue.add(track);
player.queue.playNext(track);
player.queue.remove(track.id);
player.queue.move(track.id, 0);
player.queue.clear();
```

## Events

```ts
player.on('play', () => {
  console.log('Playing');
});

player.on('trackchange', ({ track }) => {
  console.log(track.title);
});

player.on('error', ({ error }) => {
  console.error(error);
});
```

Common events:

```text
play
pause
ended
trackchange
timeupdate
volumechange
playlistchange
queuechange
error
```

## Themes

Use `light`, `dark`, or `auto`:

```ts
ui: {
  theme: 'auto'
}
```

Change the theme at runtime:

```ts
player.ui?.setTheme('dark');
player.ui?.setTheme('light');
player.ui?.setTheme('auto');
```

Customize colors with CSS variables:

```css
.nx-player {
  --player-background: #111217;
  --player-text: #f7f7fb;
  --player-muted: #9294a0;
  --player-accent: #8b5cf6;
  --player-radius: 20px;
}
```

## Useful options

```ts
const player = createPlayer({
  playlist,
  mediaSession: true,
  keyboard: true,
  persistence: {
    enabled: true,
    key: 'site-music',
    restore: true
  },
  ui: {
    mode: 'mini',
    position: 'bottom-right',
    expandable: true,
    collapsedMode: 'mini',
    expandedMode: 'full'
  }
});
```

Default keyboard shortcuts:

| Key | Action |
| --- | --- |
| Space | Play / pause |
| Left / Right | Seek |
| Up / Down | Volume |
| M | Mute |
| N | Next |
| P | Previous |

## Headless mode

Use neiroX without the built-in UI:

```ts
import { Player } from 'neirox/core';

const player = new Player();

await player.loadPlaylist({
  tracks: [
    { id: '1', src: '/music/song.mp3', title: 'Song' }
  ]
});

player.on('trackchange', ({ track }) => {
  console.log(track.title);
});

await player.play();
```

## Cleanup

```ts
player.destroy();
```

## Browser support

neiroX targets modern ES2020+ browsers with `HTMLAudioElement`.

Features such as Media Session are enabled only when supported by the browser.

## License

MIT
