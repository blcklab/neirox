export function run({ module, inputs }) {
  const collection = new module.PlaylistCollection();
  collection.setPlaylists([{ id: 'focus', title: 'Focus', tracks: [] }, { id: 'night', title: 'Night', tracks: [] }]);
  const created = collection.create({ id: 'new', title: String(inputs.title).trim() || 'New playlist', tracks: [] });
  collection.select(inputs.active);
  if (inputs['remove-night']) collection.remove('night');
  return { created: created.id, active: collection.getActiveId(), playlists: collection.getAll() };
}
