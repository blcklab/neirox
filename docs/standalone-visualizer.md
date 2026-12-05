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

For media hosted on another origin, construct the Player with `audioCrossOrigin: 'anonymous'` **before loading any track**. The audio server must send appropriate CORS headers on full and range responses. This is opt-in: servers without CORS may refuse playback if enabled. The host's `data-visualizer-state` and `data-visualizer-reason` report capture readiness. Browser capture support, user activation and reduced motion still apply. No playback graph is rerouted.
