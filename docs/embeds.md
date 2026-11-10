# Web Component and embeds

Use the standalone browser bundle when you do not want a build step.

```html
<script src="https://cdn.jsdelivr.net/npm/neirox@0.4.0-rc.7/dist/neirox.embed.js"></script>
```

## Load a playlist file

```html
<neirox-player
  src="/playlist.json"
  mode="bar"
  position="bottom"
  theme="dark"
  visualizer="line"
  minimizable>
</neirox-player>
```

## Load multiple playlists

```html
<neirox-player
  playlists-src="/playlists.json"
  mode="playlist"
  theme="dark">
</neirox-player>
```

## Load an RSS feed

```html
<neirox-player
  rss-src="https://example.com/podcast/feed.xml"
  mode="playlist">
</neirox-player>
```

The `visualizer` attribute accepts `line`, `spectrum`, `levels`, `pulse`, or a false-like value such as `off`.

Changing supported presentation attributes updates the existing player instance rather than recreating playback.

## Inline JSON configuration

For larger configurations, put the settings in JSON instead of stacking attributes:

```html
<script type="application/json" data-neirox>
{
  "playlist": {
    "tracks": [
      {
        "id": "song-1",
        "title": "Song 1",
        "src": "/audio/song-1.mp3"
      }
    ]
  },
  "ui": {
    "mode": "mini",
    "position": "bottom-right",
    "theme": "auto",
    "expandable": true,
    "minimizable": true,
    "draggable": true
  }
}
</script>
```

## Useful attributes

```text
src
playlists-src
rss-src
mode
position
theme
visualizer
title-style
sumi-effect
sumi-layout
autoplay
expandable
minimizable
draggable
resizable
```

Boolean attributes support normal HTML presence syntax. The embed parser also accepts common values such as `true`, `false`, `1`, `0`, `yes`, `no`, `on`, and `off` where applicable.
