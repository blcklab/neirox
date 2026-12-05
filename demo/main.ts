import '../src/styles/player.css';
import { createPlayer } from '../src/index';

const playlists = {
  activePlaylistId: 'night-shift',
  playlists: [
    {
      id: 'night-shift',
      title: 'Night Shift',
      description: 'After-hours driving tracks.',
      tracks: [
        {
          id: '1',
          src: '/audio/neirox-demo-1.mp3',
          title: 'Night Drive',
          artist: 'Demo Artist',
          album: 'After Hours',
          artwork: 'https://picsum.photos/seed/night-drive/600/600',
          accentColor: '#8b7cff',
          mood: 'night'
        },
        {
          id: '2',
          src: '/audio/neirox-demo-2.mp3',
          title: 'Last Horizon',
          artist: 'Demo Artist',
          album: 'After Hours',
          artwork: 'https://picsum.photos/seed/horizon/600/600',
          accentColor: '#53b7ff'
        },
        {
          id: '3',
          src: '/audio/neirox-demo-3.mp3',
          title: 'Blue Moon',
          artist: 'Demo Artist',
          artwork: 'https://picsum.photos/seed/blue-moon/600/600',
          accentColor: '#b166ff'
        }
      ]
    },
    {
      id: 'focus',
      title: 'Focus',
      description: 'A shorter focused queue.',
      tracks: [
        {
          id: 'focus-1',
          src: '/audio/neirox-demo-2.mp3',
          title: 'Deep Focus',
          artist: 'Demo Artist',
          artwork: 'https://picsum.photos/seed/deep-focus/600/600',
          accentColor: '#22c55e'
        },
        {
          id: 'focus-2',
          src: '/audio/neirox-demo-1.mp3',
          title: 'Low Light',
          artist: 'Demo Artist',
          artwork: 'https://picsum.photos/seed/low-light/600/600',
          accentColor: '#f59e0b'
        }
      ]
    },
    {
      id: 'external',
      title: 'External Sources',
      description: 'Official YouTube and SoundCloud widgets, plus native audio.',
      tracks: [
        {
          id: 'youtube-demo',
          src: 'https://www.youtube.com/watch?v=M7lc1UVf-VE',
          title: 'YouTube IFrame API Demo',
          artist: 'YouTube Developers'
        },
        {
          id: 'soundcloud-demo',
          src: 'https://soundcloud.com/go0501/flight-tristam-braken-remix',
          title: 'Flight - Tristam & Braken (Remix)',
          artist: 'go0501'
        },
        {
          id: 'external-audio-demo',
          src: '/audio/neirox-demo-1.mp3',
          title: 'Night Drive',
          artist: 'Demo Artist'
        }
      ]
    }
  ]
};

const player = createPlayer({
  playlists,
  target: '#music-player',
  preload: 'metadata',
  persistence: { enabled: true, key: 'neirox-demo' },
  mediaSession: true,
  keyboard: true,
  ui: {
    mode: 'bar',
    position: 'inline',
    expandable: true,
    minimizable: true,
    expandedMode: 'full',
    theme: 'auto',
    visualizer: { enabled: true, type: 'line', intensity: 0.78, smoothing: 0.72, youtubeFallback: 'ambient', soundcloudFallback: 'ambient' },
    titleStyle: 'sumi',
    sumi: {
      layout: 'full',
      effect: 'gradient',
      gradient: { from: 'var(--player-accent)', to: '#22d3ee', angle: 90 }
    },
    draggable: false,
    resizable: false,
    features: { playlist: true, progress: true, time: true },
    playlist: { enabled: true, switcher: true, creatable: true, removable: true },
    responsive: { mobile: 'mini', tablet: 'compact', desktop: 'bar' }
  }
});

const markActive = (selector: string, value: string): void => {
  for (const button of document.querySelectorAll<HTMLButtonElement>(selector)) {
    const active = button.dataset.mode === value || button.dataset.position === value || button.dataset.theme === value;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  }
};
markActive('[data-mode]', player.ui?.getMode() ?? 'bar');
markActive('[data-position]', player.ui?.getPosition() ?? 'inline');
markActive('[data-theme]', player.ui?.getTheme() ?? 'auto');
const markVisualizer = (): void => {
  const enabled = player.ui?.isVisualizerEnabled() ?? false;
  const type = player.ui?.getVisualizerType() ?? 'line';
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-visualizer]')) {
    const value = button.dataset.visualizer ?? '';
    const active = enabled ? value === type : value === 'off';
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  }
};
markVisualizer();

const visualizerStatus = document.querySelector<HTMLOutputElement>('#visualizer-status');
const visualizerSurface = document.querySelector<HTMLElement>('.nx-visualizer');
const syncVisualizerStatus = (): void => {
  if (!visualizerStatus) return;
  const state = visualizerSurface?.dataset.visualizerState ?? 'missing';
  visualizerStatus.textContent = `Analyzer: ${state}`;
  visualizerStatus.dataset.state = state;
};
syncVisualizerStatus();
if (visualizerSurface && typeof MutationObserver !== 'undefined') {
  new MutationObserver(syncVisualizerStatus).observe(visualizerSurface, {
    attributes: true,
    attributeFilter: ['data-visualizer-state', 'hidden']
  });
}

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-title-style]')) {
  button.classList.toggle('is-active', button.dataset.titleStyle === player.ui?.getTitleStyle());
  button.setAttribute('aria-pressed', String(button.classList.contains('is-active')));
}
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-sumi-effect]')) {
  const active = button.dataset.sumiEffect === player.ui?.getSumiEffect();
  button.classList.toggle('is-active', active);
  button.setAttribute('aria-pressed', String(active));
}
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-sumi-layout]')) {
  const active = button.dataset.sumiLayout === player.ui?.getSumiLayout();
  button.classList.toggle('is-active', active);
  button.setAttribute('aria-pressed', String(active));
}

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-mode]')) {
  button.addEventListener('click', () => {
    const value = button.dataset.mode as never;
    player.ui?.setMode(value);
    markActive('[data-mode]', button.dataset.mode ?? '');
  });
}
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-position]')) {
  button.addEventListener('click', () => {
    const value = button.dataset.position as never;
    player.ui?.setPosition(value);
    markActive('[data-position]', button.dataset.position ?? '');
  });
}

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-theme]')) {
  button.addEventListener('click', () => {
    const value = button.dataset.theme as 'auto' | 'light' | 'dark';
    player.ui?.setTheme(value);
    markActive('[data-theme]', value);
  });
}


for (const button of document.querySelectorAll<HTMLButtonElement>('[data-visualizer]')) {
  button.addEventListener('click', () => {
    const value = button.dataset.visualizer ?? 'line';
    if (value === 'off') player.ui?.setVisualizer(false);
    else player.ui?.setVisualizer(value as 'line' | 'spectrum' | 'levels' | 'pulse');
    markVisualizer();
  });
}

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-title-style]')) {
  button.addEventListener('click', () => {
    const value = button.dataset.titleStyle as 'sumi' | 'plain';
    player.ui?.setTitleStyle(value);
    for (const option of document.querySelectorAll<HTMLButtonElement>('[data-title-style]')) {
      const active = option.dataset.titleStyle === value;
      option.classList.toggle('is-active', active);
      option.setAttribute('aria-pressed', String(active));
    }
  });
}

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-sumi-effect]')) {
  button.addEventListener('click', () => {
    const value = button.dataset.sumiEffect as 'none' | 'accent' | 'gradient' | 'glow';
    player.ui?.setSumiEffect(value);
    for (const option of document.querySelectorAll<HTMLButtonElement>('[data-sumi-effect]')) {
      const active = option.dataset.sumiEffect === value;
      option.classList.toggle('is-active', active);
      option.setAttribute('aria-pressed', String(active));
    }
  });
}

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-sumi-layout]')) {
  button.addEventListener('click', () => {
    const value = button.dataset.sumiLayout as 'full' | 'fitted' | 'smushed';
    player.ui?.setSumiLayout(value);
    for (const option of document.querySelectorAll<HTMLButtonElement>('[data-sumi-layout]')) {
      const active = option.dataset.sumiLayout === value;
      option.classList.toggle('is-active', active);
      option.setAttribute('aria-pressed', String(active));
    }
  });
}


for (const button of document.querySelectorAll<HTMLButtonElement>('[data-action]')) {
  button.addEventListener('click', () => {
    if (button.dataset.action === 'playlist') player.ui?.togglePlaylist();
    if (button.dataset.action === 'new-playlist') player.ui?.openPlaylistWizard();
    if (button.dataset.action === 'seek-60') player.seek(60);
    if (button.dataset.action === 'load-rss') {
      const input = document.querySelector<HTMLInputElement>('#rss-url');
      const url = input?.value.trim();
      if (url) void player.loadRss(url);
    }
    if (button.dataset.action === 'minimize') {
      player.ui?.toggleMinimized();
      const minimized = player.ui?.isMinimized() ?? false;
      button.textContent = minimized ? 'Restore' : 'Minimize';
      button.setAttribute('aria-pressed', String(minimized));
    }
    if (button.dataset.action === 'custom-theme') {
      const root = player.ui?.getElement();
      const enabled = root?.classList.toggle('custom-neirox-theme') ?? false;
      button.textContent = `Custom CSS: ${enabled ? 'on' : 'off'}`;
      button.setAttribute('aria-pressed', String(enabled));
    }
    if (button.dataset.action === 'draggable') {
      const next = !(player.ui?.isDraggable() ?? false);
      player.ui?.setDraggable(next);
      button.textContent = `Draggable: ${next ? 'on' : 'off'}`;
    }
    if (button.dataset.action === 'resizable') {
      const next = !(player.ui?.isResizable() ?? false);
      player.ui?.setResizable(next);
      button.textContent = `Resizable: ${next ? 'on' : 'off'}`;
    }
  });
}
