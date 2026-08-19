import { autoMountEmbeds, defineNeiroXPlayer, destroyAutoMounted } from '../src/embed';

const playlistJson = JSON.stringify({
  playlist: {
    tracks: [
      { id: '1', src: '/one.mp3', title: 'One', artist: 'Artist' },
      { id: '2', src: '/two.mp3', title: 'Two', artist: 'Artist' }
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

  it('supports the compact src attribute custom-element syntax', async () => {
    defineNeiroXPlayer();
    const element = document.createElement('neirox-player') as HTMLElement & { player?: { getPlaylist(): unknown } };
    element.setAttribute('src', '/playlist.json');
    element.setAttribute('mode', 'bar');
    document.body.appendChild(element);

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(element.querySelector('.nx-player')?.getAttribute('data-mode')).toBe('bar');
    expect(element.player).toBeTruthy();

    element.remove();
  });
});
