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

export async function run() {
  const instance = await mountPlayer(document.querySelector('#nx-demo-host'), {
    mode: 'playlist', theme: 'auto', visualizer: { enabled: true, type: 'spectrum', youtubeFallback: 'none' },
    playlist: { enabled: true, display: 'inline', initiallyOpen: true }
  }, { preload: 'metadata' });
  const { player } = instance;
  const picker = document.querySelector('#nx-demo-files');
  const output = document.querySelector('#nx-demo-result');
  const clear = document.querySelector('#nx-demo-clear');
  const listeners = new AbortController();
  const limit = 100 * 1024 * 1024;
  let urls = [];
  let stopped = false;
  const release = () => { for (const url of urls) URL.revokeObjectURL(url); urls = []; };
  const unload = async () => {
    player.pause();
    const audio = player.getAudioElement();
    if (audio) { audio.removeAttribute('src'); audio.load(); }
    release();
    await player.loadPlaylist({ id: 'local-music', title: 'Local music', tracks: [] });
  };
  const busy = (value) => { picker.disabled = value; clear.disabled = value; };
  picker.addEventListener('change', async () => {
    const files = Array.from(picker.files || []);
    picker.value = '';
    if (!files.length) return;
    if (files.length > 20 || files.reduce((size, file) => size + file.size, 0) > limit) {
      output.textContent = 'Choose up to 20 audio files, at most 100 MiB total.'; return;
    }
    if (files.some(file => !file.size || !(file.type.startsWith('audio/') || (!file.type && /\.(mp3|wav|ogg|oga|opus|m4a|aac|flac|aif|aiff|webm)$/i.test(file.name))))) {
      output.textContent = 'Choose non-empty audio files supported by your browser.'; return;
    }
    busy(true);
    try {
      await unload();
      if (stopped) return;
      const tracks = files.map((file, index) => {
        const src = URL.createObjectURL(file);
        urls.push(src);
        return { id: 'local-' + index, title: file.name, src, source: { type: 'audio', url: src } };
      });
      await player.loadPlaylist({ id: 'local-music', title: 'Local music', tracks });
      if (!stopped) output.textContent = `${tracks.length} local track(s) loaded. Press Play in the player to listen.`;
    } catch (error) {
      if (!stopped) { await unload().catch(() => release()); output.textContent = String(error); }
    } finally { if (!stopped) busy(false); }
  }, { signal: listeners.signal });
  clear.addEventListener('click', async () => {
    busy(true);
    try { await unload(); if (!stopped) output.textContent = 'Local music cleared.'; }
    catch (error) { if (!stopped) output.textContent = String(error); }
    finally { if (!stopped) busy(false); }
  }, { signal: listeners.signal });
  picker.accept = 'audio/*,.mp3,.wav,.ogg,.oga,.opus,.m4a,.aac,.flac,.aif,.aiff';
  const off = player.on('error', ({ message }) => { if (!stopped) output.textContent = message || 'Audio playback failed. Check the file format.'; });
  return () => { stopped = true; listeners.abort(); off(); try { instance.dispose(); } finally { release(); } };
}
