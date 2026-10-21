import { autoMountEmbeds, defineNeiroXPlayer, destroyAutoMounted } from '../src/embed';

const playlistJson = JSON.stringify({
  playlist: {
    tracks: [
      { id: '1', src: 'data:audio/mpeg;base64,SUQz', title: 'One', artist: 'Artist' },
      { id: '2', src: 'data:audio/mpeg;base64,SUQz', title: 'Two', artist: 'Artist' }
    ]
  },
  ui: { mode: 'mini', position: 'bottom-right', theme: 'dark' }
});

describe('neiroX embed', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('mounts JSON script configuration once and creates an internal host', async () => {
    document.body.innerHTML = `<script type="application/json" data-neirox>${playlistJson}</script>`;
    const players = autoMountEmbeds();
    await Promise.resolve();

    expect(players).toHaveLength(1);
    expect(document.querySelectorAll('.nx-player')).toHaveLength(1);
    expect(document.querySelector('.nx-player')?.getAttribute('data-mode')).toBe('mini');
    expect(document.querySelector('.nx-player')?.getAttribute('data-position')).toBe('bottom-right');
    expect(autoMountEmbeds()).toHaveLength(0);

    const script = document.querySelector('script[data-neirox]')!;
    destroyAutoMounted(script);
    expect(document.querySelector('.nx-player')).toBeNull();
    expect(document.querySelector('[data-neirox-host]')).toBeNull();
  });

  it('defines a custom element that owns and destroys its player lifecycle', async () => {
    defineNeiroXPlayer();
    const element = document.createElement('neirox-player') as HTMLElement & { player?: unknown };
    element.setAttribute('mode', 'card');
    element.textContent = playlistJson;
    document.body.appendChild(element);

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(element.querySelector('.nx-player')?.getAttribute('data-mode')).toBe('card');
    expect(element.player).toBeTruthy();

    element.remove();
    await Promise.resolve();
    expect(element.player).toBeNull();
  });

  it('supports title-style on the custom element', async () => {
    defineNeiroXPlayer();
    const element = document.createElement('neirox-player') as HTMLElement & { player?: unknown };
    element.setAttribute('title-style', 'plain');
    element.textContent = playlistJson;
    document.body.appendChild(element);

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(element.querySelector('.nx-player')?.getAttribute('data-title-style')).toBe('plain');
    expect(element.querySelector('.nx-title--plain')).not.toBeNull();

    element.remove();
  });

  it('supports the compact src attribute custom-element syntax', async () => {
    defineNeiroXPlayer();
    const element = document.createElement('neirox-player') as HTMLElement & { player?: { getPlaylist(): unknown } };
    element.setAttribute('src', `data:application/json,${encodeURIComponent(JSON.stringify({ tracks: [{ id: 'compact-1', src: 'data:audio/mpeg;base64,SUQz', title: 'Compact' }] }))}`);
    element.setAttribute('mode', 'bar');
    document.body.appendChild(element);

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(element.querySelector('.nx-player')?.getAttribute('data-mode')).toBe('bar');
    expect(element.player).toBeTruthy();

    element.remove();
  });

  it('supports the minimizable custom-element attribute', async () => {
    defineNeiroXPlayer();
    const element = document.createElement('neirox-player') as HTMLElement & { player?: { ui?: { isMinimizable(): boolean; minimize(): void; isMinimized(): boolean } } };
    element.setAttribute('minimizable', 'true');
    element.textContent = playlistJson;
    document.body.appendChild(element);

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(element.player?.ui?.isMinimizable()).toBe(true);
    element.player?.ui?.minimize();
    expect(element.player?.ui?.isMinimized()).toBe(true);
    expect(element.querySelectorAll('.nx-control')).toHaveLength(3);

    element.remove();
  });


  it('accepts multi-playlist JSON config in the custom element', async () => {
    defineNeiroXPlayer();
    const element = document.createElement('neirox-player') as HTMLElement & { player?: { getPlaylists(): readonly unknown[]; getActivePlaylistId(): string | null } };
    element.textContent = JSON.stringify({
      playlists: {
        activePlaylistId: 'two',
        playlists: [
          { id: 'one', tracks: [{ id: '1', src: 'data:audio/mpeg;base64,SUQz', title: 'One' }] },
          { id: 'two', tracks: [{ id: '2', src: 'data:audio/mpeg;base64,SUQz', title: 'Two' }] }
        ]
      },
      ui: { mode: 'playlist' }
    });
    document.body.appendChild(element);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(element.player?.getPlaylists()).toHaveLength(2);
    expect(element.player?.getActivePlaylistId()).toBe('two');
    element.remove();
  });

});
