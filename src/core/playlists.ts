import type { CreatePlaylistInput, PlaylistData } from '../types/index.js';

export class PlaylistCollection {
  private playlists: PlaylistData[] = [];
  private activeId: string | null = null;
  private sequence = 1;
  private readonly onChange: ((playlists: readonly PlaylistData[], activePlaylistId: string | null) => void) | undefined;

  constructor(onChange?: (playlists: readonly PlaylistData[], activePlaylistId: string | null) => void) {
    this.onChange = onChange;
  }

  setPlaylists(playlists: readonly PlaylistData[], activePlaylistId?: string): PlaylistData | null {
    const seen = new Set<string>();
    this.playlists = playlists.map((playlist, index) => {
      const normalized = this.normalizePlaylist(playlist, index + 1);
      if (seen.has(normalized.id!)) throw new TypeError(`Duplicate playlist id: ${normalized.id}`);
      seen.add(normalized.id!);
      return normalized;
    });

    const requested = activePlaylistId && seen.has(activePlaylistId) ? activePlaylistId : null;
    this.activeId = requested ?? this.playlists[0]?.id ?? null;
    this.emitChange();
    return this.getActive();
  }

  create(input: CreatePlaylistInput): PlaylistData {
    const playlist = this.normalizePlaylist({ ...input, tracks: [...(input.tracks ?? [])] }, this.sequence++);
    if (this.playlists.some((item) => item.id === playlist.id)) {
      throw new TypeError(`Duplicate playlist id: ${playlist.id}`);
    }
    this.playlists.push(playlist);
    if (!this.activeId) this.activeId = playlist.id!;
    this.emitChange();
    return playlist;
  }

  add(playlist: PlaylistData): PlaylistData {
    return this.create({ ...playlist, title: playlist.title ?? playlist.id ?? 'Playlist', tracks: playlist.tracks });
  }

  remove(id: string): { removed: PlaylistData | null; activeChanged: boolean } {
    const index = this.playlists.findIndex((playlist) => playlist.id === id);
    if (index < 0) return { removed: null, activeChanged: false };
    const [removed] = this.playlists.splice(index, 1);
    const activeChanged = this.activeId === id;
    if (activeChanged) {
      this.activeId = this.playlists[index]?.id ?? this.playlists[index - 1]?.id ?? null;
    }
    this.emitChange();
    return { removed: removed ?? null, activeChanged };
  }

  select(id: string): PlaylistData | null {
    const playlist = this.get(id);
    if (!playlist) return null;
    if (this.activeId !== id) {
      this.activeId = id;
      this.emitChange();
    }
    return playlist;
  }

  get(id: string): PlaylistData | null {
    return this.playlists.find((playlist) => playlist.id === id) ?? null;
  }

  addTrack(playlistId: string, track: PlaylistData['tracks'][number]): boolean {
    const playlist = this.get(playlistId);
    if (!playlist) return false;
    playlist.tracks.push(track);
    this.emitChange();
    return true;
  }

  getAll(): readonly PlaylistData[] {
    return this.playlists;
  }

  getActive(): PlaylistData | null {
    return this.activeId ? this.get(this.activeId) : null;
  }

  getActiveId(): string | null {
    return this.activeId;
  }

  clear(): void {
    this.playlists = [];
    this.activeId = null;
    this.emitChange();
  }

  private normalizePlaylist(playlist: PlaylistData, fallbackSequence: number): PlaylistData & { id: string } {
    const id = this.uniqueId(playlist.id, playlist.title, fallbackSequence);
    return {
      ...playlist,
      id,
      tracks: [...playlist.tracks]
    };
  }

  private uniqueId(requested: string | undefined, title: string | undefined, fallbackSequence: number): string {
    const explicit = requested?.trim();
    if (explicit) return explicit;

    const slug = title
      ?.trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const base = slug || `playlist-${fallbackSequence}`;
    if (!this.playlists.some((playlist) => playlist.id === base)) return base;

    let suffix = 2;
    while (this.playlists.some((playlist) => playlist.id === `${base}-${suffix}`)) suffix += 1;
    return `${base}-${suffix}`;
  }

  private emitChange(): void {
    this.onChange?.(this.playlists, this.activeId);
  }
}
