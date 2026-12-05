import { Player } from '../src/core/player';

it('sets opt-in anonymous CORS before the first media load and preserves defaults', async () => {
  for (const optIn of [false, true]) {
    const player = new Player({ lazy: true, ...(optIn ? { audioCrossOrigin: 'anonymous' as const } : {}) });
    try {
      await player.load({ id: 'tone', title: 'Tone', src: 'https://example.test/tone.mp3' });
      const audio = player.getAudioElement()!;
      expect(audio.getAttribute('crossorigin')).toBe(optIn ? 'anonymous' : null);
      expect(audio.src).toBe('https://example.test/tone.mp3');
    } finally { player.destroy(); }
  }
});
