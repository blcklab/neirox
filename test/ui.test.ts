import { createPlayer } from '../src';

const playlist = {
  tracks: [
    { id: '1', src: 'data:audio/mpeg;base64,SUQz', title: 'One', artist: 'Artist', duration: 60 },
    { id: '2', src: 'data:audio/mpeg;base64,SUQz', title: 'Two', artist: 'Artist', duration: 75 }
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


  it('reveals the volume panel on pointer hover without changing playback state', async () => {
    const player = createPlayer({ playlist, target: '#mount', volume: .6, ui: { mode: 'bar' } });
    await Promise.resolve();
    const root = player.ui!.getElement()!;
    const group = root.querySelector<HTMLElement>('.nx-volume-control')!;
    const panel = group.querySelector<HTMLElement>('.nx-volume-panel')!;
    const trigger = group.querySelector<HTMLButtonElement>('.nx-volume-trigger')!;
    expect(panel.hidden).toBe(true);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    group.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
    expect(panel.hidden).toBe(false);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    group.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
    expect(panel.hidden).toBe(true);
    group.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'touch' }));
    expect(panel.hidden).toBe(true);
    expect(player.getState().muted).toBe(false);
    expect(player.getState().volume).toBe(.6);
    player.destroy();
  });

  it('supports tap-to-open, slider adjustment, mute, and outside dismissal', async () => {
    const player = createPlayer({ playlist, target: '#mount', volume: .6, ui: { mode: 'card' } });
    await Promise.resolve();
    const root = player.ui!.getElement()!;
    const group = root.querySelector<HTMLElement>('.nx-volume-control')!;
    const panel = group.querySelector<HTMLElement>('.nx-volume-panel')!;
    const trigger = group.querySelector<HTMLButtonElement>('.nx-volume-trigger')!;
    const volume = group.querySelector<HTMLInputElement>('.nx-volume')!;
    trigger.click();
    expect(panel.hidden).toBe(false);
    expect(player.getState().muted).toBe(false);
    volume.value = '.35';
    volume.dispatchEvent(new Event('input', { bubbles: true }));
    expect(player.getState().volume).toBe(.35);
    group.querySelector<HTMLButtonElement>('button[aria-label="Mute"]')!.click();
    expect(player.getState().muted).toBe(true);
    expect(trigger.getAttribute('aria-label')).toBe('Volume controls (muted)');
    group.querySelector<HTMLButtonElement>('button[aria-label="Unmute"]')!.click();
    expect(player.getState().muted).toBe(false);
    expect(player.getState().volume).toBe(.35);
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }));
    expect(panel.hidden).toBe(true);
    trigger.click();
    trigger.click();
    expect(panel.hidden).toBe(true);
    player.destroy();
  });

  it('reveals volume on keyboard focus, closes on Escape and resets on mode changes', async () => {
    const player = createPlayer({ playlist, target: '#mount', ui: { mode: 'bar' } });
    await Promise.resolve();
    const ui = player.ui!;
    const root = ui.getElement()!;
    const trigger = root.querySelector<HTMLButtonElement>('.nx-volume-trigger')!;
    const panel = root.querySelector<HTMLElement>('.nx-volume-panel')!;
    trigger.focus();
    expect(panel.hidden).toBe(false);
    panel.querySelector<HTMLInputElement>('.nx-volume')!.focus();
    panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(panel.hidden).toBe(true);
    expect(document.activeElement).toBe(trigger);
    trigger.click();
    expect(panel.hidden).toBe(false);
    ui.setMode('mini');
    expect(root.querySelector('.nx-volume-control')).toBeNull();
    ui.setMode('bar');
    expect(root.querySelector<HTMLElement>('.nx-volume-panel')?.hidden).toBe(true);
    player.destroy();
  });

  it('uses SumiJS ASCII titles by default and can switch to plain text', async () => {
    const player = createPlayer({ playlist, target: '#mount', ui: { mode: 'bar', position: 'inline' } });
    await Promise.resolve();

    const ui = player.ui!;
    const root = ui.getElement()!;
    expect(ui.getTitleStyle()).toBe('sumi');
    expect(root.dataset.titleStyle).toBe('sumi');
    expect(root.querySelector('.nx-title--sumi')).not.toBeNull();
    expect(root.querySelector('.nx-title-accessible')?.textContent).toBe('One');

    ui.setTitleStyle('plain');
    expect(ui.getTitleStyle()).toBe('plain');
    expect(root.dataset.titleStyle).toBe('plain');
    expect(root.querySelector('.nx-title--plain')?.textContent).toBe('One');

    player.destroy();
  });

  it('supports Sumi title effects, layouts, and gradient configuration', async () => {
    const player = createPlayer({
      playlist,
      target: '#mount',
      ui: {
        mode: 'bar',
        titleStyle: 'sumi',
        sumi: {
          layout: 'full',
          effect: 'gradient',
          gradient: { from: '#8b5cf6', to: '#22d3ee', angle: 120 }
        }
      }
    });
    await Promise.resolve();

    const ui = player.ui!;
    const root = ui.getElement()!;
    expect(ui.getSumiEffect()).toBe('gradient');
    expect(ui.getSumiLayout()).toBe('full');
    expect(root.dataset.sumiEffect).toBe('gradient');
    expect(root.dataset.sumiLayout).toBe('full');
    expect(root.style.getPropertyValue('--player-sumi-gradient-from')).toBe('#8b5cf6');
    expect(root.style.getPropertyValue('--player-sumi-gradient-to')).toBe('#22d3ee');
    expect(root.style.getPropertyValue('--player-sumi-gradient-angle')).toBe('120deg');

    ui.setSumiEffect('glow');
    ui.setSumiLayout('smushed');
    expect(root.dataset.sumiEffect).toBe('glow');
    expect(root.dataset.sumiLayout).toBe('smushed');

    player.destroy();
  });

  it('keeps dragging and resizing opt-in by default', async () => {
    const player = createPlayer({ playlist, target: '#mount', ui: { mode: 'mini', position: 'top' } });
    await Promise.resolve();
    const ui = player.ui!;
    expect(ui.isDraggable()).toBe(false);
    expect(ui.isResizable()).toBe(false);
    expect(ui.getElement()?.dataset.draggable).toBe('false');
    expect(ui.getElement()?.dataset.resizable).toBe('false');
    player.destroy();
  });

  it('does not disturb anchored positioning when drag or resize is only enabled', async () => {
    const player = createPlayer({ playlist, target: '#mount', ui: { mode: 'mini', position: 'top' } });
    await Promise.resolve();

    const ui = player.ui!;
    const root = ui.getElement()!;
    ui.setDraggable(true);
    ui.setResizable(true);

    expect(ui.getPosition()).toBe('top');
    expect(root.dataset.position).toBe('top');
    expect(root.style.position).toBe('');
    expect(root.style.left).toBe('');
    expect(root.style.top).toBe('');
    expect(root.querySelectorAll('.nx-resize-handle[data-enabled="true"]')).toHaveLength(8);

    player.destroy();
  });

  it('keeps anchored offsets separate from free drag coordinates', async () => {
    const player = createPlayer({
      playlist,
      target: '#mount',
      ui: { mode: 'mini', position: 'top', offset: { x: 12, y: 24 } }
    });
    await Promise.resolve();

    const ui = player.ui!;
    expect(ui.getOffset()).toEqual({ x: 12, y: 24 });

    ui.setPosition('free');
    ui.setOffset({ x: 320, y: 180 });
    expect(ui.getOffset()).toEqual({ x: 320, y: 180 });

    ui.setPosition('bottom');
    expect(ui.getOffset()).toEqual({ x: 12, y: 24 });
    expect(ui.getElement()?.style.getPropertyValue('--nx-offset-x')).toBe('12px');
    expect(ui.getElement()?.style.getPropertyValue('--nx-offset-y')).toBe('24px');

    player.destroy();
  });

  it('exposes free-position hooks for external drag integrations', async () => {
    const player = createPlayer({ playlist, target: '#mount', ui: { mode: 'mini', position: 'free' } });
    await Promise.resolve();

    const ui = player.ui!;
    expect(ui.getElement()).toBe(document.querySelector('.nx-player'));
    expect(ui.getDragHandle()?.matches('[data-neirox-drag-handle]')).toBe(true);
    expect(ui.getPosition()).toBe('free');

    ui.setOffset({ x: 120, y: 80 });
    expect(ui.getOffset()).toEqual({ x: 120, y: 80 });
    expect(ui.getElement()?.style.getPropertyValue('--nx-offset-x')).toBe('120px');
    expect(ui.getElement()?.style.getPropertyValue('--nx-offset-y')).toBe('80px');

    ui.setMode('full');
    expect(ui.getDragHandle()?.matches('[data-neirox-drag-handle]')).toBe(true);

    player.destroy();
  });


  it('preserves bar mode and its measured width when detaching into free position', async () => {
    const player = createPlayer({
      playlist,
      target: '#mount',
      ui: { mode: 'bar', position: 'top', draggable: true }
    });
    await Promise.resolve();

    const ui = player.ui!;
    const root = ui.getElement()!;
    root.getBoundingClientRect = () => new DOMRect(80, 20, 760, 84);

    ui.setPosition('free');

    expect(ui.getMode()).toBe('bar');
    expect(root.dataset.mode).toBe('bar');
    expect(root.dataset.position).toBe('free');
    expect(root.style.width).toBe('760px');

    player.destroy();
  });

  it('fully resets free geometry when returning to inline or anchored positions', async () => {
    const player = createPlayer({
      playlist,
      target: '#mount',
      ui: { mode: 'mini', position: 'inline', offset: { x: 18, y: 26 } }
    });
    await Promise.resolve();

    const ui = player.ui!;
    const root = ui.getElement()!;

    ui.setPosition('free');
    ui.setOffset({ x: 240, y: 130 });
    expect(root.style.position).toBe('fixed');
    expect(root.style.left).toBe('240px');
    expect(root.style.top).toBe('130px');

    ui.setPosition('inline');
    expect(root.dataset.position).toBe('inline');
    expect(root.classList.contains('nx-fixed')).toBe(false);
    expect(root.style.position).toBe('');
    expect(root.style.left).toBe('');
    expect(root.style.right).toBe('');
    expect(root.style.top).toBe('');
    expect(root.style.bottom).toBe('');
    expect(root.style.transform).toBe('');
    expect(root.style.width).toBe('');
    expect(root.style.height).toBe('');

    ui.setPosition('bottom-right');
    expect(root.dataset.position).toBe('bottom-right');
    expect(root.classList.contains('nx-fixed')).toBe(true);
    expect(root.style.left).toBe('');
    expect(root.style.right).toBe('');
    expect(root.style.top).toBe('');
    expect(root.style.bottom).toBe('');
    expect(ui.getOffset()).toEqual({ x: 18, y: 26 });

    player.destroy();
  });

  it('supports every anchored corner without leaving stale inline geometry', async () => {
    const player = createPlayer({ playlist, target: '#mount', ui: { mode: 'bar', position: 'inline' } });
    await Promise.resolve();
    const ui = player.ui!;
    const root = ui.getElement()!;

    for (const position of ['top-left', 'top-right', 'bottom-left', 'bottom-right', 'top', 'bottom'] as const) {
      root.style.left = '999px';
      root.style.top = '999px';
      root.style.transform = 'translate3d(1px, 1px, 0)';
      ui.setPosition(position);
      expect(root.dataset.position).toBe(position);
      expect(root.classList.contains('nx-fixed')).toBe(true);
      expect(root.style.left).toBe('');
      expect(root.style.top).toBe('');
      expect(root.style.transform).toBe('');
    }

    player.destroy();
  });


  it('keeps mini layout horizontal at every corner position', async () => {
    const player = createPlayer({ playlist, target: '#mount', ui: { mode: 'mini', position: 'top-left' } });
    await Promise.resolve();
    const ui = player.ui!;
    const root = ui.getElement()!;

    for (const position of ['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const) {
      ui.setPosition(position);
      expect(root.dataset.mode).toBe('mini');
      expect(root.dataset.position).toBe(position);
    }

    player.destroy();
  });

  it('restores every origin mode after expand/collapse', async () => {
    const modes = ['minimal', 'mini', 'bar', 'compact', 'card', 'playlist'] as const;

    for (const mode of modes) {
      const player = createPlayer({
        playlist,
        target: '#mount',
        ui: { mode, expandable: true, expandedMode: 'full' }
      });
      await Promise.resolve();

      const ui = player.ui!;
      ui.expand();
      expect(ui.getMode()).toBe('full');
      ui.collapse();
      expect(ui.getMode()).toBe(mode);
      expect(document.querySelector('.nx-player')?.getAttribute('data-mode')).toBe(mode);

      player.destroy();
      document.querySelector('#mount')!.replaceChildren();
    }
  });

  it('restores the exact pre-expand mode when the expand button is toggled twice', async () => {
    const player = createPlayer({
      playlist,
      target: '#mount',
      ui: { mode: 'mini', expandable: true, expandedMode: 'full' }
    });
    await Promise.resolve();

    const ui = player.ui!;
    document.querySelector<HTMLButtonElement>('[aria-label="Expand player"]')!.click();
    expect(ui.getMode()).toBe('full');
    expect(document.querySelector<HTMLButtonElement>('[aria-label="Collapse player"]')).not.toBeNull();

    document.querySelector<HTMLButtonElement>('[aria-label="Collapse player"]')!.click();
    expect(ui.getMode()).toBe('mini');
    expect(document.querySelector('.nx-player')?.getAttribute('data-mode')).toBe('mini');

    player.destroy();
  });


  it('fullscreen-off is mode-driven even if expansion session state is lost', async () => {
    const modes = ['minimal', 'mini', 'bar', 'compact', 'card', 'playlist'] as const;

    for (const mode of modes) {
      const player = createPlayer({
        playlist,
        target: '#mount',
        ui: { mode, expandable: true, expandedMode: 'full' }
      });
      await Promise.resolve();

      const ui = player.ui!;
      document.querySelector<HTMLButtonElement>('[aria-label="Expand player"]')!.click();
      expect(ui.getMode()).toBe('full');

      // Reproduce the class of browser/runtime bug that used to make Fullscreen
      // Off inert: hidden session state gets disturbed while the visual mode is
      // still full. The current mode must remain the source of truth.
      (ui as unknown as { expansionOriginMode: null }).expansionOriginMode = null;

      const collapse = document.querySelector<HTMLButtonElement>('[aria-label="Collapse player"]');
      expect(collapse).not.toBeNull();
      collapse!.click();
      expect(ui.getMode()).toBe(mode);
      expect(document.querySelector('.nx-player')?.getAttribute('data-mode')).toBe(mode);

      player.destroy();
      document.querySelector('#mount')!.replaceChildren();
    }
  });

  it('renders playlist mode and selects a track', async () => {
    const titledPlaylist = { ...playlist, title: 'Night Shift' };
    const player = createPlayer({ playlist: titledPlaylist, target: '#mount', ui: { mode: 'playlist' } });
    await Promise.resolve();
    expect(document.querySelector('.nx-playlist-heading strong')?.textContent).toBe('Night Shift');
    const rows = [...document.querySelectorAll<HTMLButtonElement>('.nx-playlist-item')];
    expect(rows).toHaveLength(2);
    rows[1]!.click();
    await Promise.resolve();
    await Promise.resolve();
    expect(player.getCurrentTrack()?.id).toBe('2');
    player.destroy();
  });

  it('keeps the restored mini mode when ResizeObserver fires after collapse', async () => {
    const callbacks: ResizeObserverCallback[] = [];
    const OriginalResizeObserver = globalThis.ResizeObserver;

    class TestResizeObserver {
      constructor(callback: ResizeObserverCallback) { callbacks.push(callback); }
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    }

    Object.defineProperty(globalThis, 'ResizeObserver', { configurable: true, writable: true, value: TestResizeObserver });

    try {
      const player = createPlayer({
        playlist,
        target: '#mount',
        ui: {
          mode: 'bar',
          expandable: true,
          collapsedMode: 'mini',
          expandedMode: 'full',
          responsive: { mobile: 'mini', tablet: 'compact', desktop: 'bar' }
        }
      });
      await Promise.resolve();

      const ui = player.ui!;
      ui.setMode('mini');
      ui.expand();
      expect(ui.getMode()).toBe('full');

      const callback = callbacks.at(-1);
      // Browsers commonly deliver a ResizeObserver notification while the
      // expanded layout is settling. It must not corrupt the expansion state.
      callback?.([{ contentRect: { width: 1280 } } as ResizeObserverEntry], {} as ResizeObserver);
      expect(ui.getMode()).toBe('full');

      document.querySelector<HTMLButtonElement>('[aria-label="Collapse player"]')!.click();
      expect(ui.getMode()).toBe('mini');

      // A second same-breakpoint notification after collapse must not restore
      // the responsive desktop preset (bar) over the user's explicit mini.
      callback?.([{ contentRect: { width: 1280 } } as ResizeObserverEntry], {} as ResizeObserver);
      expect(ui.getMode()).toBe('mini');
      expect(document.querySelector('.nx-player')?.getAttribute('data-mode')).toBe('mini');

      player.destroy();
    } finally {
      Object.defineProperty(globalThis, 'ResizeObserver', { configurable: true, writable: true, value: OriginalResizeObserver });
    }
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

  it('allows mini mode to expose a playlist popover', async () => {
    const player = createPlayer({
      playlist,
      target: '#mount',
      ui: {
        mode: 'mini',
        features: { playlist: true },
        playlist: { enabled: true, display: 'popover' }
      }
    });
    await Promise.resolve();

    const playlistButton = document.querySelector<HTMLButtonElement>('[aria-label="Playlist"]');
    expect(playlistButton).not.toBeNull();
    expect(document.querySelector('.nx-playlist')).toBeNull();

    playlistButton!.click();
    expect(document.querySelector('.nx-player')?.getAttribute('data-playlist-open')).toBe('true');
    expect(document.querySelector('.nx-player')?.getAttribute('data-playlist-display')).toBe('popover');
    expect(document.querySelectorAll('.nx-playlist-item')).toHaveLength(2);

    player.destroy();
  });

  it('allows mini mode to expose a seek control and jump to an exact time', async () => {
    const player = createPlayer({
      playlist,
      target: '#mount',
      ui: {
        mode: 'mini',
        features: { progress: true, time: true }
      }
    });
    await Promise.resolve();

    const progress = document.querySelector<HTMLInputElement>('.nx-progress');
    expect(progress).not.toBeNull();
    progress!.value = '30';
    progress!.dispatchEvent(new Event('input', { bubbles: true }));
    expect(player.getState().currentTime).toBe(30);
    expect(progress!.getAttribute('aria-valuetext')).toContain('0:30');

    player.destroy();
  });

  it('keeps minimizing opt-in and does nothing when minimizable is disabled', async () => {
    const player = createPlayer({ playlist, target: '#mount', ui: { mode: 'mini', position: 'bottom-right' } });
    await Promise.resolve();

    const ui = player.ui!;
    ui.minimize();
    expect(ui.isMinimizable()).toBe(false);
    expect(ui.isMinimized()).toBe(false);
    expect(ui.getElement()?.dataset.minimized).toBe('false');

    player.destroy();
  });

  it('minimizes to exactly previous, play-pause, and next without changing mode or position', async () => {
    const player = createPlayer({
      playlist,
      target: '#mount',
      ui: { mode: 'mini', position: 'bottom-right', minimizable: true, draggable: true, resizable: true }
    });
    await Promise.resolve();

    const ui = player.ui!;
    const root = ui.getElement()!;
    const beforeMode = ui.getMode();
    const beforePosition = ui.getPosition();

    ui.minimize();

    expect(ui.isMinimized()).toBe(true);
    expect(ui.getMode()).toBe(beforeMode);
    expect(ui.getPosition()).toBe(beforePosition);
    expect(root.dataset.minimized).toBe('true');
    expect(root.querySelector('.nx-track')).toBeNull();
    expect(root.querySelector('.nx-playlist')).toBeNull();
    expect([...root.querySelectorAll<HTMLButtonElement>('.nx-control')].map((button) => button.getAttribute('aria-label')))
      .toEqual(['Previous track', 'Play', 'Next track']);
    expect(root.dataset.resizable).toBe('false');
    expect(root.dataset.draggable).toBe('true');

    ui.restore();
    expect(ui.isMinimized()).toBe(false);
    expect(ui.getMode()).toBe(beforeMode);
    expect(ui.getPosition()).toBe(beforePosition);
    expect(root.dataset.resizable).toBe('true');
    expect(root.querySelector('.nx-track')).not.toBeNull();

    player.destroy();
  });

  it('preserves playback state and exact pre-minimize mode through minimize and restore', async () => {
    const player = createPlayer({
      playlist,
      target: '#mount',
      ui: { mode: 'compact', position: 'free', minimizable: true }
    });
    await Promise.resolve();

    player.seek(24);
    const ui = player.ui!;
    const beforeTrack = player.getCurrentTrack();
    const beforeTime = player.getState().currentTime;

    ui.minimize();
    ui.restore();

    expect(ui.getMode()).toBe('compact');
    expect(ui.getPosition()).toBe('free');
    expect(player.getCurrentTrack()).toBe(beforeTrack);
    expect(player.getState().currentTime).toBe(beforeTime);

    player.destroy();
  });

  it('keeps the pre-minimize mode stable against responsive observer callbacks', async () => {
    const callbacks: ResizeObserverCallback[] = [];
    const OriginalResizeObserver = globalThis.ResizeObserver;

    class TestResizeObserver {
      constructor(callback: ResizeObserverCallback) { callbacks.push(callback); }
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    }

    Object.defineProperty(globalThis, 'ResizeObserver', { configurable: true, writable: true, value: TestResizeObserver });

    try {
      const player = createPlayer({
        playlist,
        target: '#mount',
        ui: {
          mode: 'mini',
          minimizable: true,
          responsive: { mobile: 'mini', tablet: 'compact', desktop: 'bar' }
        }
      });
      await Promise.resolve();

      const ui = player.ui!;
      ui.minimize();
      const callback = callbacks.at(-1);
      callback?.([{ contentRect: { width: 1280 } } as ResizeObserverEntry], {} as ResizeObserver);
      expect(ui.getMode()).toBe('mini');

      ui.restore();
      expect(ui.getMode()).toBe('mini');
      expect(ui.getElement()?.dataset.mode).toBe('mini');

      player.destroy();
    } finally {
      Object.defineProperty(globalThis, 'ResizeObserver', { configurable: true, writable: true, value: OriginalResizeObserver });
    }
  });


  it('keeps free-position dimensions intact underneath the minimized visual state', async () => {
    const player = createPlayer({
      playlist,
      target: '#mount',
      ui: { mode: 'bar', position: 'top', minimizable: true, draggable: true }
    });
    await Promise.resolve();

    const ui = player.ui!;
    const root = ui.getElement()!;
    root.getBoundingClientRect = () => new DOMRect(100, 40, 640, 84);
    ui.setPosition('free');
    expect(root.style.width).toBe('640px');

    ui.minimize();
    expect(root.style.width).toBe('640px');
    expect(root.dataset.minimized).toBe('true');

    ui.restore();
    expect(root.style.width).toBe('640px');
    expect(root.dataset.minimized).toBe('false');

    player.destroy();
  });


  it('renders a multi-playlist switcher and changes the active playlist', async () => {
    const player = createPlayer({
      playlists: {
        activePlaylistId: 'night',
        playlists: [
          { id: 'night', title: 'Night Shift', tracks: playlist.tracks },
          { id: 'focus', title: 'Focus', tracks: [{ id: 'f1', src: 'data:audio/mpeg;base64,SUQz', title: 'Focus One' }] }
        ]
      },
      target: '#mount',
      ui: { mode: 'playlist', playlist: { switcher: true } }
    });
    await Promise.resolve();
    await Promise.resolve();

    expect(document.querySelectorAll('.nx-playlist-switcher-button')).toHaveLength(2);
    const buttons = [...document.querySelectorAll<HTMLButtonElement>('.nx-playlist-switcher-button')];
    expect(buttons[0]?.dataset.active).toBe('true');
    buttons[1]!.click();
    await Promise.resolve();
    await Promise.resolve();
    expect(player.getActivePlaylistId()).toBe('focus');
    expect(document.querySelector('.nx-playlist-heading strong')?.textContent).toBe('Focus');
    expect(document.querySelectorAll('.nx-playlist-item')).toHaveLength(1);
    player.destroy();
  });

  it('creates a playlist through the opt-in three-step playlist wizard', async () => {
    const player = createPlayer({
      playlist: { id: 'base', title: 'Base', tracks: playlist.tracks },
      target: '#mount',
      ui: { mode: 'playlist', playlist: { creatable: true, switcher: true } }
    });
    await Promise.resolve();

    document.querySelector<HTMLButtonElement>('.nx-playlist-text-action')!.click();
    expect(player.ui?.isPlaylistWizardOpen()).toBe(true);
    expect(document.querySelector('.nx-playlist-wizard')?.getAttribute('data-step')).toBe('1');

    const title = document.querySelector<HTMLInputElement>('.nx-playlist-wizard-field input')!;
    title.value = 'My Mix';
    title.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector<HTMLButtonElement>('.nx-playlist-wizard-button--primary')!.click();
    expect(document.querySelector('.nx-playlist-wizard')?.getAttribute('data-step')).toBe('2');

    const fields = [...document.querySelectorAll<HTMLInputElement>('.nx-playlist-wizard-field input')];
    fields[0]!.value = 'New Song';
    fields[1]!.value = 'data:audio/mpeg;base64,SUQz';
    fields[2]!.value = 'Artist';
    document.querySelector<HTMLButtonElement>('.nx-playlist-wizard-button--secondary')!.click();
    expect(document.querySelectorAll('.nx-playlist-wizard-track')).toHaveLength(1);

    const review = [...document.querySelectorAll<HTMLButtonElement>('.nx-playlist-wizard-button')]
      .find((button) => button.textContent === 'Review')!;
    review.click();
    expect(document.querySelector('.nx-playlist-wizard')?.getAttribute('data-step')).toBe('3');

    const create = [...document.querySelectorAll<HTMLButtonElement>('.nx-playlist-wizard-button')]
      .find((button) => button.textContent === 'Create playlist')!;
    create.click();
    expect(player.ui?.isPlaylistWizardOpen()).toBe(false);
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();

    expect(player.getPlaylist()?.title).toBe('My Mix');
    expect(player.getQueue()).toHaveLength(1);
    expect(player.getCurrentTrack()?.title).toBe('New Song');
    expect(player.ui?.isPlaylistWizardOpen()).toBe(false);
    player.destroy();
  });

});

describe('YouTube source surface', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="mount"></div>';
    class FakeYouTubePlayer {
      private time = 0;
      private duration = 120;
      private state = 5;
      constructor(private readonly element: HTMLElement, private readonly options: any) {
        const iframe = document.createElement('iframe');
        element.replaceChildren(iframe);
        queueMicrotask(() => options.events?.onReady?.({ target: this }));
      }
      cueVideoById(): void { this.state = 5; this.options.events?.onStateChange?.({ target: this, data: 5 }); }
      playVideo(): void { this.state = 1; this.options.events?.onStateChange?.({ target: this, data: 1 }); }
      pauseVideo(): void { this.state = 2; this.options.events?.onStateChange?.({ target: this, data: 2 }); }
      stopVideo(): void { this.state = 2; }
      seekTo(value: number): void { this.time = value; }
      setVolume(): void {}
      getVolume(): number { return 100; }
      mute(): void {}
      unMute(): void {}
      isMuted(): boolean { return false; }
      setPlaybackRate(): void {}
      getPlaybackRate(): number { return 1; }
      getCurrentTime(): number { return this.time; }
      getDuration(): number { return this.duration; }
      getVideoLoadedFraction(): number { return .5; }
      getPlayerState(): number { return this.state; }
      getIframe(): HTMLIFrameElement { return this.element.querySelector('iframe')!; }
      destroy(): void { this.element.replaceChildren(); }
    }
    (window as any).YT = { Player: FakeYouTubePlayer };
  });

  afterEach(() => {
    delete (window as any).YT;
    delete (window as any).__neiroxYouTubeApiPromise;
  });

  it('shows the required visible source surface for YouTube and hides it for direct audio', async () => {
    const player = createPlayer({
      playlist: {
        tracks: [
          { id: 'yt', src: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', title: 'YouTube' },
          { id: 'audio', src: 'data:audio/mpeg;base64,SUQz', title: 'Audio' }
        ]
      },
      target: '#mount',
      ui: { mode: 'card', minimizable: true }
    });

    await new Promise((resolve) => setTimeout(resolve, 0));
    const root = player.ui!.getElement()!;
    const surface = root.querySelector<HTMLElement>('.nx-source-surface')!;
    expect(root.dataset.youtube).toBe('true');
    expect(surface.hidden).toBe(false);
    expect(surface.querySelector('iframe')).not.toBeNull();

    await player.play();
    expect(player.getState().status).toBe('playing');

    await player.selectTrack('audio');
    expect(root.dataset.youtube).toBe('false');
    expect(surface.hidden).toBe(true);
    player.destroy();
  });
});
