import { Player } from '../src/core/player';
import type { PlaylistData } from '../src/types';

const playlist: PlaylistData = {
  id: 'demo',
  tracks: [
    { id: 'a', src: 'data:audio/mpeg;base64,SUQz', title: 'A', duration: 100, custom: 'preserved' },
    { id: 'b', src: 'data:audio/mpeg;base64,SUQz', title: 'B', duration: 120 },
    { id: 'c', src: 'data:audio/mpeg;base64,SUQz', title: 'C', duration: 90 }
  ]
};

describe('Player', () => {
  it('loads a playlist and preserves arbitrary metadata', async () => {
    const player = new Player({ lazy: true });
    await player.loadPlaylist(playlist);
    expect(player.getCurrentTrack()?.id).toBe('a');
    expect(player.getCurrentTrack()?.custom).toBe('preserved');
    expect(player.getQueue()).toHaveLength(3);
    player.destroy();
  });

  it('plays, pauses, seeks, changes volume and mute', async () => {
    const player = new Player({ lazy: true });
    await player.loadPlaylist(playlist);
    await player.play();
    expect(player.getState().status).toBe('playing');
    player.seek(25);
    expect(player.getState().currentTime).toBe(25);
    player.setVolume(.4);
    expect(player.getState().volume).toBe(.4);
    player.mute();
    expect(player.getState().muted).toBe(true);
    player.pause();
    expect(player.getState().status).toBe('paused');
    player.destroy();
  });

  it('queues an exact seek until media metadata is available', async () => {
    const player = new Player({ lazy: true });
    await player.loadPlaylist(playlist);

    const audio = (player as unknown as { audio: HTMLAudioElement }).audio;
    expect(audio).toBeTruthy();

    let metadataReady = false;
    let mediaTime = 0;
    Object.defineProperty(audio, 'readyState', { configurable: true, get: () => metadataReady ? 1 : 0 });
    Object.defineProperty(audio, 'duration', { configurable: true, get: () => metadataReady ? 100 : Number.NaN });
    Object.defineProperty(audio, 'currentTime', {
      configurable: true,
      get: () => mediaTime,
      set: (value: number) => {
        if (!metadataReady) throw new DOMException('Metadata not loaded', 'InvalidStateError');
        mediaTime = value;
      }
    });

    player.seek(60);
    expect(player.getState().currentTime).toBe(60);
    expect(mediaTime).toBe(0);

    metadataReady = true;
    audio.dispatchEvent(new Event('loadedmetadata'));

    expect(mediaTime).toBe(60);
    expect(player.getState().currentTime).toBe(60);
    player.destroy();
  });

  it('retries a seek that the media element silently ignores until the source becomes seekable', async () => {
    const player = new Player({ lazy: true });
    await player.loadPlaylist(playlist);

    const audio = (player as unknown as { audio: HTMLAudioElement }).audio;
    let mediaTime = 0;
    let allowSeek = false;
    Object.defineProperty(audio, 'readyState', { configurable: true, get: () => 1 });
    Object.defineProperty(audio, 'duration', { configurable: true, get: () => 100 });
    Object.defineProperty(audio, 'currentTime', {
      configurable: true,
      get: () => mediaTime,
      set: (value: number) => {
        // Simulate a browser/CDN combination that accepts the assignment but
        // cannot actually move until a seekable byte range is available.
        if (allowSeek) mediaTime = value;
      }
    });

    player.seek(60);
    expect(player.getState().currentTime).toBe(60);
    expect(mediaTime).toBe(0);

    allowSeek = true;
    audio.dispatchEvent(new Event('progress'));

    expect(mediaTime).toBe(60);
    expect(player.getState().currentTime).toBe(60);
    player.destroy();
  });

  it('navigates next/previous and loops the playlist', async () => {
    const player = new Player({ lazy: true, loop: 'playlist', previousBehavior: 'track' });
    await player.loadPlaylist(playlist);
    await player.next();
    expect(player.getCurrentTrack()?.id).toBe('b');
    await player.next();
    await player.next();
    expect(player.getCurrentTrack()?.id).toBe('a');
    await player.previous();
    expect(player.getCurrentTrack()?.id).toBe('c');
    player.destroy();
  });

  it('supports queue mutation without replacing track objects', async () => {
    const player = new Player({ lazy: true });
    await player.loadPlaylist(playlist);
    player.queue.playNext({ id: 'x', src: 'data:audio/mpeg;base64,SUQz', title: 'X' });
    expect(player.getQueue().map((track) => track.id)).toEqual(['a', 'x', 'b', 'c']);
    player.queue.move('c', 1);
    expect(player.getQueue().map((track) => track.id)).toEqual(['a', 'c', 'x', 'b']);
    player.queue.remove('x');
    expect(player.getQueue().map((track) => track.id)).toEqual(['a', 'c', 'b']);
    player.destroy();
  });

  it('emits typed trackchange events', async () => {
    const player = new Player({ lazy: true });
    const ids: string[] = [];
    player.on('trackchange', ({ track }) => ids.push(track.id));
    await player.loadPlaylist(playlist);
    await player.selectTrack('c');
    expect(ids).toEqual(['a', 'c']);
    player.destroy();
  });

  it('restores persisted player preferences and track', async () => {
    localStorage.setItem('restore-test', JSON.stringify({ trackId: 'b', currentTime: 12, volume: .3, muted: true, loop: 'playlist' }));
    const player = new Player({ lazy: true, persistence: { enabled: true, key: 'restore-test' } });
    await player.loadPlaylist(playlist);
    expect(player.getCurrentTrack()?.id).toBe('b');
    expect(player.getState().currentTime).toBe(12);
    expect(player.getState().volume).toBe(.3);
    expect(player.getState().muted).toBe(true);
    expect(player.getState().loop).toBe('playlist');
    player.destroy();
  });

  it('rejects invalid tracks', async () => {
    const player = new Player({ lazy: true });
    await expect(player.load({ id: '', src: '', title: '' })).rejects.toThrow(/requires/);
    expect(player.getState().status).toBe('error');
    player.destroy();
  });

  it('loads and switches multiple playlists while preserving playlist sessions', async () => {
    const player = new Player({ lazy: true });
    await player.loadPlaylists({
      activePlaylistId: 'night',
      playlists: [
        { id: 'night', title: 'Night', tracks: playlist.tracks },
        { id: 'day', title: 'Day', tracks: [
          { id: 'd1', src: 'data:audio/mpeg;base64,SUQz', title: 'Day One', duration: 80 },
          { id: 'd2', src: 'data:audio/mpeg;base64,SUQz', title: 'Day Two', duration: 95 }
        ] }
      ]
    });

    expect(player.getPlaylists()).toHaveLength(2);
    expect(player.getActivePlaylistId()).toBe('night');
    await player.selectTrack('b');
    player.seek(22);

    expect(await player.selectPlaylist('day')).toBe(true);
    expect(player.getPlaylist()?.title).toBe('Day');
    expect(player.getCurrentTrack()?.id).toBe('d1');

    await player.selectPlaylist('night');
    expect(player.getCurrentTrack()?.id).toBe('b');
    expect(player.getState().currentTime).toBe(22);
    player.destroy();
  });

  it('creates id-safe playlists and can remove the active playlist', async () => {
    const player = new Player({ lazy: true });
    await player.loadPlaylist({ id: 'base', title: 'Base', tracks: playlist.tracks });

    const created = await player.createPlaylist({ title: 'Road Trip', tracks: [] });
    expect(created.id).toBe('road-trip');
    expect(player.getActivePlaylistId()).toBe('road-trip');
    expect(player.getCurrentTrack()).toBeNull();

    const second = await player.createPlaylist({ title: 'Road Trip', tracks: [] }, { select: false });
    expect(second.id).toBe('road-trip-2');
    expect(player.getPlaylists()).toHaveLength(3);

    expect(await player.removePlaylist('road-trip')).toBe(true);
    expect(player.getActivePlaylistId()).toBe('road-trip-2');
    expect(player.getPlaylists().map((item) => item.id)).toEqual(['base', 'road-trip-2']);
    player.destroy();
  });

  it('emits collection events for playlist creation and switching', async () => {
    const player = new Player({ lazy: true });
    const events: string[] = [];
    player.on('playlistcreated', ({ playlist }) => events.push(`created:${playlist.id}`));
    player.on('activeplaylistchange', ({ playlist }) => events.push(`active:${playlist.id}`));
    await player.loadPlaylist({ id: 'base', tracks: playlist.tracks });
    const created = await player.createPlaylist({ id: 'fresh', title: 'Fresh', tracks: [] });
    expect(created.id).toBe('fresh');
    expect(events).toEqual(['created:fresh', 'active:fresh']);
    player.destroy();
  });

});
