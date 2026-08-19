import { createPlayer } from '../src/index';

const playlist = {
  title: 'Night Shift',
  tracks: [
    { id: '1', src: 'https://cdn.pixabay.com/download/audio/2022/03/15/audio_115b9b98cb.mp3?filename=ambient-piano-amp-strings-10711.mp3', title: 'Night Drive', artist: 'Demo Artist', album: 'After Hours', artwork: 'https://picsum.photos/seed/night-drive/600/600', duration: 131, accentColor: '#8b7cff', mood: 'night' },
    { id: '2', src: 'https://cdn.pixabay.com/download/audio/2022/01/18/audio_d0c6ff1bab.mp3?filename=relaxing-145038.mp3', title: 'Last Horizon', artist: 'Demo Artist', album: 'After Hours', artwork: 'https://picsum.photos/seed/horizon/600/600', duration: 154, accentColor: '#53b7ff' },
    { id: '3', src: 'https://cdn.pixabay.com/download/audio/2021/11/25/audio_91b32e02f9.mp3?filename=beautiful-piano-115478.mp3', title: 'Blue Moon', artist: 'Demo Artist', artwork: 'https://picsum.photos/seed/blue-moon/600/600', duration: 143, accentColor: '#b166ff' }
  ]
};

const player = createPlayer({
  playlist,
  target: '#music-player',
  preload: 'metadata',
  persistence: { enabled: true, key: 'neirox-demo' },
  mediaSession: true,
  keyboard: true,
  ui: {
    mode: 'bar',
    position: 'inline',
    expandable: true,
    collapsedMode: 'mini',
    expandedMode: 'full',
    theme: 'auto',
    responsive: { mobile: 'mini', tablet: 'compact', desktop: 'bar' }
  }
});

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-mode]')) {
  button.addEventListener('click', () => player.ui?.setMode(button.dataset.mode as never));
}
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-position]')) {
  button.addEventListener('click', () => player.ui?.setPosition(button.dataset.position as never));
}

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-theme]')) {
  button.addEventListener('click', () => player.ui?.setTheme(button.dataset.theme as 'auto' | 'light' | 'dark'));
}
