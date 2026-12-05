# Standalone visualizer

For custom interfaces, attach the existing NeiroX visualizer to a dedicated, sized DOM element. Use the same Player instance that already owns playback.

```ts
import { mountPlayerVisualizer } from 'neirox/ui';

const detach = mountPlayerVisualizer(player, host, {
  enabled: true, type: 'line', youtubeFallback: 'none', soundcloudFallback: 'none'
});
// When the interface closes:
detach();
```

Set the host width and height, and `--player-visualizer-color` to match your theme. Style its canvas to fill the host. The returned cleanup function is idempotent and does not pause or destroy playback. Destroying the Player also releases the visualizer. Use one dedicated host per attachment; detach before reuse.

The visualization uses the existing capture-based analyzer and quiet fallback. Browser media capture and CORS limitations can prevent live analysis; the player does not reroute its audio output to force it. This is a live display, not a precomputed seek waveform. SoundCloud's official widget remains the authoritative waveform.
