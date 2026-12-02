export function run({ module, inputs }) {
  const tracks = ['Dawn', 'Orbit', 'Stillness', 'Afterglow'].map((title, index) => ({ id: `track-${index + 1}`, title, src: `https://example.invalid/track-${index + 1}.mp3` }));
  const queue = new module.PlayerQueue();
  queue.setTracks(tracks); queue.setCurrentById(inputs.current);
  queue.move('track-4', Math.max(0, Math.min(3, Math.floor(inputs['move-to']))));
  queue.playNext({ id: 'next', title: 'Interlude', src: 'https://example.invalid/interlude.mp3' });
  if (inputs['remove-first']) queue.remove('track-1');
  return { order: queue.getTracks().map(track => track.title), current: queue.current()?.title, currentIndex: queue.getCurrentIndex(), nextIndex: queue.nextIndex(inputs.loop), previousIndex: queue.previousIndex(inputs.loop) };
}
