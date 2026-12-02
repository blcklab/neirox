// The published standalone bundle is imported for its side effects by Principia.
// It registers <neirox-player> and injects the library's own CSS.
async function mountPlayer(host, ui, extra = {}) {
  if (!host) throw new Error('Missing neiroX example host.');
  let timer;
  try {
    await Promise.race([
      customElements.whenDefined('neirox-player'),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('The neirox@0.4.0 embed did not register its custom element.')), 4000);
      })
    ]);
  } finally { clearTimeout(timer); }
  const element = document.createElement('neirox-player');
  element.textContent = JSON.stringify({
    lazy: true, autoplay: false, persistence: false, mediaSession: false,
    keyboard: false, sources: false, preload: 'none',
    ...extra, ui: { position: 'inline', theme: 'auto', titleStyle: 'plain', ...ui }
  });
  host.append(element);
  try {
    element.reload();
    if (!element.player?.ui) throw new Error('The published player UI did not mount.');
    return { player: element.player, ui: element.player.ui,
      dispose() { element.destroy(); element.remove(); } };
  } catch (error) { element.destroy(); element.remove(); throw error; }
}

export async function run({ inputs }) {
  const instance = await mountPlayer(document.querySelector('#nx-demo-host'), { mode: 'card', theme: inputs.theme });
  const { ui } = instance;
  const output = document.querySelector('#nx-demo-result');
  function apply(type) {
    ui.setVisualizer(type === 'off' ? false : { enabled: true, type, intensity: inputs.intensity, smoothing: inputs.smoothing, youtubeFallback: 'none' });
    output.textContent = JSON.stringify({ enabled: ui.isVisualizerEnabled(), type: ui.getVisualizerType(), audio: 'not loaded' }, null, 2);
  }
  const listeners = new AbortController();
  for (const button of document.querySelectorAll('[data-nx-action]')) button.addEventListener('click', () => apply(button.dataset.nxAction), { signal: listeners.signal });
  apply(inputs.visualizer);
  return () => { listeners.abort(); instance.dispose(); };
}
