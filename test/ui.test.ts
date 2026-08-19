import { createPlayer } from '../src';

const playlist = {
  tracks: [
    { id: '1', src: '/one.mp3', title: 'One', artist: 'Artist', duration: 60 },
    { id: '2', src: '/two.mp3', title: 'Two', artist: 'Artist', duration: 75 }
  ]
};

describe('PlayerUI', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="mount"></div>';
  });

  it('mounts, changes mode and position without replacing the player', async () => {
    const player = createPlayer({ playlist, target: '#mount', ui: { mode: 'bar', position: 'inline', expandable: true } });
    await Promise.resolve();
    const ui = player.ui!;
    expect(document.querySelector('.nx-player')?.getAttribute('data-mode')).toBe('bar');
    ui.setMode('mini');
    ui.setPosition('bottom-right');
    expect(player.ui).toBe(ui);
    expect(document.querySelector('.nx-player')?.getAttribute('data-mode')).toBe('mini');
    expect(document.querySelector('.nx-player')?.getAttribute('data-position')).toBe('bottom-right');
    player.destroy();
    expect(document.querySelector('.nx-player')).toBeNull();
  });

  it('renders playlist mode and selects a track', async () => {
    const player = createPlayer({ playlist, target: '#mount', ui: { mode: 'playlist' } });
    await Promise.resolve();
    const rows = [...document.querySelectorAll<HTMLButtonElement>('.nx-playlist-item')];
    expect(rows).toHaveLength(2);
    rows[1]!.click();
    await Promise.resolve();
    await Promise.resolve();
    expect(player.getCurrentTrack()?.id).toBe('2');
    player.destroy();
  });

  it('expands and collapses using the same playback instance', async () => {
    const player = createPlayer({ playlist, target: '#mount', ui: { mode: 'mini', expandable: true, collapsedMode: 'mini', expandedMode: 'full' } });
    await Promise.resolve();
    const ui = player.ui!;
    ui.expand();
    expect(ui.getMode()).toBe('full');
    ui.collapse();
    expect(ui.getMode()).toBe('mini');
    player.destroy();
  });
});
