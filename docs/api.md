# API reference

This page is a quick reference for the public API. For normal setup, start with [Getting started](getting-started.md).

## Main exports

```ts
import {
  Player,
  PlayerQueue,
  PlaylistCollection,
  PlayerUI,
  DynamicPlayer,
  createPlayer,
  autoMount,
  formatTime
} from 'neirox';
```

## Common `Player` methods

Load content:

```ts
await player.loadPlaylist(playlistOrUrl);
await player.loadPlaylists(collectionOrArrayOrUrl);
await player.loadSource(source);
await player.loadRss(url, options);
```

Work with playlists:

```ts
await player.selectPlaylist(id, options);
await player.createPlaylist(input, options);
await player.addTrackToPlaylist(track, playlistId);
await player.removePlaylist(id);
```

Playback:

```ts
await player.load(track);
await player.play();
player.pause();
await player.toggle();
player.stop();
await player.next();
await player.previous();
player.seek(seconds);
player.seekBy(seconds);
player.setVolume(volume);
player.setMuted(muted);
player.setPlaybackRate(rate);
player.setLoop(mode);
player.setShuffle(enabled);
await player.selectTrack(id);
```

Read state:

```ts
player.getState();
player.getCurrentTrack();
player.getPlaylist();
player.getPlaylists();
player.getActivePlaylistId();
player.getQueue();
player.getActiveSourceType();
```

External widget targets and cleanup:

```ts
player.setYouTubeTarget(target);
player.setSoundCloudTarget(target);
player.destroy();
```

## Common `PlayerUI` methods

```ts
player.ui?.setTheme('dark');
player.ui?.minimize();
player.ui?.restore();
player.ui?.setVisualizer('line');
player.ui?.setVisualizer('levels');
player.ui?.setVisualizer(false);
player.ui?.isVisualizerEnabled();
player.ui?.getVisualizerType();
```

## Subscribe to state

```ts
const unsubscribe = player.subscribe((state) => {
  console.log(state);
});

unsubscribe();
```

## Entry points

Core only:

```ts
import { Player, PlaylistCollection } from 'neirox/core';
```

UI:

```ts
import { PlayerUI } from 'neirox/ui';
```

Source helpers:

```ts
import {
  parseRssPlaylist,
  applyRssProxy,
  isYouTubeUrl,
  extractYouTubeVideoId,
  getYouTubeVideoId,
  getTrackSourceType
} from 'neirox/sources';
```

Embed helpers:

```ts
import {
  bootstrapNeiroX,
  defineNeiroXPlayer
} from 'neirox/embed';
```
