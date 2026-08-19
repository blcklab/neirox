import type { Track } from '../types/index.js';

interface MediaSessionActions {
  play: () => void;
  pause: () => void;
  next: () => void;
  previous: () => void;
  seekBy: (seconds: number) => void;
  seekTo: (seconds: number) => void;
}

export class PlayerMediaSession {
  private enabled = false;

  constructor(private readonly actions: MediaSessionActions) {}

  enable(): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    this.enabled = true;
    const session = navigator.mediaSession;
    const safe = (name: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
      try { session.setActionHandler(name, handler); } catch { /* unsupported action */ }
    };
    safe('play', () => this.actions.play());
    safe('pause', () => this.actions.pause());
    safe('nexttrack', () => this.actions.next());
    safe('previoustrack', () => this.actions.previous());
    safe('seekbackward', (details) => this.actions.seekBy(-(details.seekOffset ?? 10)));
    safe('seekforward', (details) => this.actions.seekBy(details.seekOffset ?? 10));
    safe('seekto', (details) => {
      if (details.seekTime != null) this.actions.seekTo(details.seekTime);
    });
  }

  setTrack(track: Track): void {
    if (!this.enabled || typeof MediaMetadata === 'undefined') return;
    const init: MediaMetadataInit = {
      title: track.title,
      artist: track.artist ?? '',
      album: track.album ?? ''
    };
    if (track.artwork) init.artwork = [{ src: track.artwork }];
    navigator.mediaSession.metadata = new MediaMetadata(init);
  }

  setPlaybackState(state: MediaSessionPlaybackState): void {
    if (!this.enabled) return;
    try { navigator.mediaSession.playbackState = state; } catch { /* noop */ }
  }

  setPosition(currentTime: number, duration: number, playbackRate: number): void {
    if (!this.enabled || !Number.isFinite(duration) || duration <= 0 || !('setPositionState' in navigator.mediaSession)) return;
    try {
      navigator.mediaSession.setPositionState({
        duration,
        position: Math.min(Math.max(currentTime, 0), duration),
        playbackRate
      });
    } catch {
      // Some browsers reject incomplete/invalid position state.
    }
  }

  destroy(): void {
    if (!this.enabled || typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const actions: MediaSessionAction[] = ['play', 'pause', 'nexttrack', 'previoustrack', 'seekbackward', 'seekforward', 'seekto'];
    for (const action of actions) {
      try { navigator.mediaSession.setActionHandler(action, null); } catch { /* noop */ }
    }
    this.enabled = false;
  }
}
