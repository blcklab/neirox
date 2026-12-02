export function run({ module, inputs }) {
  const tracks = ['Dawn', 'Orbit', 'Stillness', 'Afterglow'].map((title, index) => ({ id: `track-${index + 1}`, title, src: `https://example.invalid/track-${index + 1}.mp3` }));
  const queue = new module.PlayerQueue(); queue.setTracks(tracks); queue.setCurrentById(inputs.current); queue.setShuffle(inputs.shuffle);
  const sequence = [queue.current()?.title];
  for (let i = 0; i < tracks.length - 1; i++) {
    const next = queue.nextIndex(inputs.loop); if (next === null) break;
    sequence.push(queue.setCurrentIndex(next)?.title);
  }
  return { shuffled: queue.isShuffleEnabled(), sequence, distinctTracks: new Set(sequence).size };
}
