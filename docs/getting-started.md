# Getting started

## Install

```bash
npm install neirox
```

## Create a player

Add a target element:

```html
<div id="player"></div>
```

Then create the player:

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
        src: '/audio/track-1.mp3'
      }
    ]
  }
});
```

`createPlayer()` sets up playback and mounts the built-in UI when a target is provided.

## Use your own UI

If you only want the playback engine, use `Player` directly:

```ts
import { Player } from 'neirox/core';

const player = new Player({
  playlist: {
    tracks: [
      { id: 'track-1', title: 'Track One', src: '/audio/track-1.mp3' }
    ]
  }
});

await player.play();
```

## Common controls

```ts
await player.play();
player.pause();
await player.toggle();
await player.next();
await player.previous();
player.seek(30);
player.seekBy(10);
player.setVolume(0.75);
player.setMuted(true);
player.setPlaybackRate(1.25);
player.setShuffle(true);
player.setLoop('all');
```

## Read the current state

```ts
player.getState();
player.getCurrentTrack();
player.getPlaylist();
player.getQueue();
```

## Clean up

When the player is no longer needed:

```ts
player.destroy();
```
