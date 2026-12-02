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
  const instance = await mountPlayer(document.querySelector('#nx-demo-host'), {
    mode: 'playlist', theme: inputs.theme,
    playlist: { enabled: true, display: inputs.display, switcher: true, creatable: true, removable: true }
  });
  const { player } = instance;
  const output = document.querySelector('#nx-demo-result');
  let sequence = 1;
  const show = () => { output.textContent = JSON.stringify({ active: player.getActivePlaylistId(), playlists: player.getPlaylists().map(({id,title,tracks}) => ({id,title,tracks:tracks.length})) }, null, 2); };
  const off = player.on('playlistschange', show);
  const listeners = new AbortController();
  try {
    await player.loadPlaylists([{ id: 'focus', title: 'Focus', tracks: [] }, { id: 'night', title: 'Night', tracks: [] }]);
    const buttons = [...document.querySelectorAll('[data-nx-action]')];
    for (const button of buttons) button.addEventListener('click', async () => {
      buttons.forEach(item => { item.disabled = true; });
      try {
        const action = button.dataset.nxAction;
        if (action === 'create') {
          let id; do { id = 'collection-' + sequence++; } while (player.getPlaylists().some(list => list.id === id));
          await player.createPlaylist({ id, title: 'Collection ' + id.split('-').pop(), tracks: [] });
        } else if (action === 'switch') {
          const lists = player.getPlaylists();
          if (lists.length) await player.selectPlaylist(lists[(lists.findIndex(list => list.id === player.getActivePlaylistId()) + 1) % lists.length].id);
        } else if (action === 'remove' && player.getActivePlaylistId()) await player.removePlaylist(player.getActivePlaylistId());
        show();
      } catch (error) { output.textContent = String(error); }
      finally { buttons.forEach(item => { item.disabled = false; }); }
    }, { signal: listeners.signal });
    show();
    return () => { listeners.abort(); off(); instance.dispose(); };
  } catch (error) { listeners.abort(); off(); instance.dispose(); throw error; }
}
