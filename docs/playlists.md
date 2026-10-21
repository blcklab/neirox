# Playlists

A playlist is just an object with a `tracks` array. Each track needs an `id`, `title`, and `src`.

## Single playlist

```ts
const playlist = {
  id: 'favorites',
  title: 'Favorites',
  tracks: [
    {
      id: 'song-1',
      title: 'Song 1',
      artist: 'Artist',
      src: '/audio/song-1.mp3'
    }
  ]
};
```

Pass it when you create the player:

```ts
const player = createPlayer({ playlist, target: '#player' });
```

Or load one later:

```ts
await player.loadPlaylist(playlist);
await player.loadPlaylist('/playlist.json');
```

## Track fields

The smallest useful track looks like this:

```ts
{
  id: 'song-1',
  title: 'Song 1',
  src: '/audio/song-1.mp3'
}
```

You can add metadata when you have it:

```ts
{
  artist: 'Artist',
  album: 'Album',
  artwork: '/artwork.webp',
  duration: 240,
  year: 2026,
  genre: 'Electronic',
  description: 'Optional description',
  accentColor: '#8b5cf6'
}
```

Custom fields are preserved.

## Multiple playlists

Use `playlists` when one player needs to switch between several playlists:

```ts
const player = createPlayer({
  target: '#player',
  playlists: {
    activePlaylistId: 'night',
    playlists: [
      {
        id: 'night',
        title: 'Night',
        tracks: [
          { id: 'n1', title: 'Night Drive', src: '/audio/night.mp3' }
        ]
      },
      {
        id: 'focus',
        title: 'Focus',
        tracks: [
          { id: 'f1', title: 'Focus', src: '/audio/focus.mp3' }
        ]
      }
    ]
  }
});
```

Switch playlists at runtime:

```ts
await player.selectPlaylist('focus');
```

Or replace the whole collection:

```ts
await player.loadPlaylists({
  activePlaylistId: 'night',
  playlists
});
```

While the player instance stays alive, neiroX remembers the selected track and playback position for each playlist.

## Create, add, and remove

```ts
const playlist = await player.createPlaylist({
  title: 'Road Trip',
  tracks: []
});

await player.addTrackToPlaylist({
  id: 'road-1',
  title: 'Open Road',
  src: '/audio/open-road.mp3'
}, playlist.id);

await player.removePlaylist(playlist.id);
```

## Built-in playlist controls

```ts
ui: {
  mode: 'playlist',
  playlist: {
    enabled: true,
    switcher: true,
    creatable: true,
    removable: false
  }
}
```

The built-in creation wizard can also be opened from code:

```ts
player.ui?.openPlaylistWizard();
```
