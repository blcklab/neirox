<p align="center">
  <img
    src="https://cdn.jsdelivr.net/gh/blcklab/neirox@master/docs/logo.png"
    alt="NeiroX logo"
    width="110"
  />
</p>

<p align="left">
  <img src="https://img.shields.io/npm/v/neirox?style=flat-square" alt="npm version" />
  <img src="https://img.shields.io/npm/dm/neirox?style=flat-square" alt="downloads" />
  <img src="https://github.com/blcklab/neirox/actions/workflows/ci.yml/badge.svg?style=flat-square" alt="tests" />
  <img src="https://img.shields.io/github/license/blcklab/neirox?style=flat-square" alt="license" />
</p>

# neiroX

A small, framework-agnostic media player for the web.

neiroX plays regular audio files, YouTube videos, SoundCloud tracks, and RSS/Atom podcast feeds. It also supports multiple playlists, a built-in UI, a headless core, and a no-build Web Component.

## Install

```bash
npm install neirox
```

## Quick start

```html
<div id="player"></div>
```

```ts
import { createPlayer } from 'neirox';
import 'neirox/styles.css';

const player = createPlayer({
  target: '#player',
  playlist: {
    title: 'My Playlist',
    tracks: [
      {
        id: 'track-1',
        title: 'Track One',
        artist: 'Artist',
        src: 'https://example.com/audio.mp3'
      }
    ]
  },
  ui: {
    mode: 'bar',
    theme: 'auto'
  }
});
```

That is enough for a normal audio playlist.

## YouTube

Use a regular YouTube URL as the track `src`. neiroX detects it automatically and uses the official YouTube iframe player.

```ts
{
  id: 'video-1',
  title: 'Video',
  src: 'https://www.youtube.com/watch?v=M7lc1UVf-VE'
}
```

## SoundCloud

Use a public individual track permalink as `src`. neiroX loads the official visible SoundCloud widget only when needed, with no API credentials or extra npm dependency.

```ts
{
  id: 'soundcloud-1',
  title: 'My SoundCloud Track',
  src: 'https://soundcloud.com/artist/track'
}
```

Replace the example URL with an embeddable track. Direct audio, YouTube and SoundCloud tracks can share a playlist. SoundCloud does not support playback-rate control or audio-reactive visualization through its widget. See [sources](docs/sources.md) for details.

## RSS and podcasts

Load a feed and neiroX will turn its audio enclosures into a normal playlist:

```ts
await player.loadRss('https://example.com/podcast/feed.xml');
```

Browser RSS requests still depend on the feed server's CORS policy. A proxy or custom fetcher can be configured when needed.

## Visualizer

Enable the visualizer when you want a quiet audio-reactive layer without changing the player architecture:

```ts
ui: {
  visualizer: 'line' // 'line' | 'spectrum' | 'levels' | 'pulse'
}
```

Direct audio and RSS tracks use real samples when the browser exposes them. YouTube and SoundCloud use an explicitly non-reactive ambient fallback instead of fake frequency data.

## Multiple playlists

```ts
const player = createPlayer({
  target: '#player',
  playlists: {
    activePlaylistId: 'music',
    playlists: [
      {
        id: 'music',
        title: 'Music',
        tracks: [
          { id: 'song-1', title: 'Song 1', src: '/audio/song-1.mp3' }
        ]
      },
      {
        id: 'podcasts',
        title: 'Podcasts',
        tracks: []
      }
    ]
  },
  ui: {
    mode: 'playlist',
    playlist: {
      switcher: true,
      creatable: true
    }
  }
});
```

## No-build embed

```html
<script src="https://cdn.jsdelivr.net/npm/neirox@0.5.0/dist/neirox.embed.js"></script>

<neirox-player
  src="/playlist.json"
  mode="bar"
  theme="dark"
  visualizer="line"
  minimizable>
</neirox-player>
```

## Documentation

- [Getting started](docs/getting-started.md)
- [Playlists](docs/playlists.md)
- [Audio, YouTube, SoundCloud, and RSS](docs/sources.md)
- [Visualizer](docs/visualizer.md)
- [Configuration](docs/configuration.md)
- [Web Component and embeds](docs/embeds.md)
- [API reference](docs/api.md)

The `docs/` folder lives in the repository only. It is not included in the npm package.

## Package entry points

```ts
import { Player, createPlayer } from 'neirox';
import { Player } from 'neirox/core';
import { PlayerUI } from 'neirox/ui';
import { parseRssPlaylist, isYouTubeUrl } from 'neirox/sources';
import { defineNeiroXPlayer } from 'neirox/embed';
```

Styles:

```ts
import 'neirox/styles.css';
```

## Requirements

- Node.js 20+ for development and builds
- A modern browser for playback
- A visible official YouTube iframe for YouTube playback

## License

MIT
