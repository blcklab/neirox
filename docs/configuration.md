# Configuration

Most projects only need a playlist and a UI mode. Everything else is optional.

```ts
const player = createPlayer({
  target: '#player',
  autoplay: false,
  preload: 'metadata',
  volume: 1,
  muted: false,
  playbackRate: 1,
  shuffle: false,
  loop: 'off',
  mediaSession: true,
  keyboard: true,
  ui: {
    mode: 'bar',
    position: 'inline',
    theme: 'auto'
  }
});
```

## UI modes

Choose the layout that fits the page:

```text
minimal
mini
bar
compact
card
full
playlist
```

## Position

```text
inline
top
bottom
top-left
top-right
bottom-left
bottom-right
free
```

Use `free` when the player should be draggable around the page.

## Theme

```ts
ui: {
  theme: 'auto' // 'light' | 'dark' | 'auto'
}
```

## Volume control

Layouts with the volume feature enabled show a single speaker icon. Hover over it, focus it with the keyboard, or tap it to reveal the volume slider and mute button. Click or tap the speaker to keep the panel open; click again, tap outside, or press Escape to close it. Leaving the control closes an unpinned panel unless it still has keyboard focus. The slider uses the existing player volume state and does not move the progress bar. On touch devices, tapping is sufficient; hover is not required.

## Visualizer

Use `true`, one of `line`, `spectrum`, `levels`, or `pulse`, or a full config object:

```ts
ui: {
  visualizer: {
    enabled: true,
    type: 'line',
    intensity: 0.68,
    smoothing: 0.72,
    youtubeFallback: 'ambient',
    soundcloudFallback: 'ambient'
  }
}
```

Use `visualizer: true` for the default `line` renderer. Direct audio and RSS tracks can use real analyzer data when the browser exposes it. YouTube and SoundCloud use the configured ambient fallback because the iframe API does not expose decoded audio samples.

## Minimize

Minimize is opt-in:

```ts
ui: {
  minimizable: true
}
```

The minimized player keeps Previous, Play/Pause, and Next while playback and the underlying mode stay intact.

## Expand

```ts
ui: {
  expandable: true,
  collapsedMode: 'mini',
  expandedMode: 'full'
}
```

## Drag and resize

```ts
ui: {
  position: 'free',
  draggable: true,
  resizable: true
}
```

To limit the available resize handles:

```ts
ui: {
  resizable: ['e', 'w', 'se', 'sw']
}
```

## Responsive modes

```ts
ui: {
  responsive: {
    mobile: 'mini',
    tablet: 'bar',
    desktop: 'card'
  }
}
```

## Playlist UI

```ts
ui: {
  playlist: {
    enabled: true,
    display: 'panel',
    switcher: true,
    creatable: true,
    removable: false
  }
}
```

## Titles

SumiJS ASCII titles are the default:

```ts
ui: {
  titleStyle: 'sumi',
  sumi: {
    layout: 'full',
    effect: 'none'
  }
}
```

Available layouts:

```text
full
fitted
smushed
```

Available effects:

```text
none
accent
gradient
glow
```

For normal text instead:

```ts
ui: {
  titleStyle: 'plain'
}
```

## Persistence

Enable persistence when you want neiroX to restore its saved state:

```ts
persistence: {
  enabled: true,
  key: 'my-player',
  restore: true
}
```

Or turn it off completely:

```ts
persistence: false
```
