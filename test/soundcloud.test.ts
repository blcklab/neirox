import { Player } from '../src/core/player';
import { createPlayer } from '../src/create-player';
import { getSoundCloudTrackUrl, getTrackSourceType, isSoundCloudUrl } from '../src/sources';
import { vi } from 'vitest';

const sc = (id: string) => ({ id, title: id, src: `https://soundcloud.com/artist/${id}` });
const audio = { id: 'audio', title: 'Audio', src: 'data:audio/mpeg;base64,SUQz' };
const events = Object.fromEntries(['READY', 'PLAY', 'PAUSE', 'FINISH', 'ERROR', 'PLAY_PROGRESS', 'LOAD_PROGRESS', 'SEEK'].map(name => [name, name]));
class FakeWidget {
  listeners = new Map<string, (data?: any) => void>();
  volume = -1;
  position = 0;
  playCalls = 0;
  constructor(readonly frame: HTMLIFrameElement) {}
  bind(name: string, callback: (data?: any) => void) { this.listeners.set(name, callback); }
  unbind(name: string) { this.listeners.delete(name); }
  emit(name: string, data?: any) { this.listeners.get(name)?.(data); }
  getSounds(callback: (sounds: unknown[]) => void) { callback([{}]); }
  getDuration(callback: (duration: number) => void) { callback(123000); }
  setVolume(volume: number) { this.volume = volume; }
  play() { this.playCalls++; if (autoPlay) this.emit('PLAY'); }
  pause() { this.emit('PAUSE'); }
  seekTo(position: number) { this.position = position; this.emit('SEEK', { currentPosition: position }); }
}

let widgets: FakeWidget[];
let autoReady: boolean;
let autoPlay: boolean;
let player: Player | undefined;
const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };

beforeEach(() => {
  document.body.innerHTML = '<div id="mount"></div>';
  widgets = [];
  autoReady = true;
  autoPlay = true;
  const Widget = Object.assign((frame: HTMLIFrameElement) => {
    const widget = new FakeWidget(frame);
    widgets.push(widget);
    if (autoReady) queueMicrotask(() => widget.emit('READY'));
    return widget;
  }, { Events: events });
  (window as any).SC = { Widget };
});
afterEach(() => {
  player?.destroy(); player = undefined;
  delete (window as any).SC;
  delete (window as any).YT;
  delete (window as any).__neiroxYouTubeApiPromise;
  delete (window as any).__neiroxSoundCloudApiPromise;
  vi.useRealTimers();
});

function headless(config = {}) {
  player = new Player({ lazy: true, sources: { soundcloud: { target: '#mount' } }, ...config });
  return player;
}

describe('SoundCloud sources', () => {
  it('detects canonical track URLs and honors explicit audio overrides', () => {
    expect(getTrackSourceType(sc('one'))).toBe('soundcloud');
    expect(getTrackSourceType({ ...sc('one'), source: { type: 'audio' } })).toBe('audio');
    expect(getTrackSourceType({ ...audio, source: { type: 'soundcloud', url: sc('one').src } })).toBe('soundcloud');
    expect(getSoundCloudTrackUrl({ ...sc('one'), src: 'https://m.soundcloud.com/artist/one?utm_source=share' })).toBe(sc('one').src);
    expect(isSoundCloudUrl('https://soundcloud.com.evil.example/a/b')).toBe(false);
    expect(getSoundCloudTrackUrl({ ...sc('one'), src: 'https://soundcloud.com/artist/sets/collection' })).toBeNull();
    expect(getSoundCloudTrackUrl({ ...sc('one'), src: 'https://on.soundcloud.com/abc' })).toBeNull();
  });

  it('uses seconds, normalized volume, mute and normal playback rate', async () => {
    const p = headless({ volume: .6, muted: true, playbackRate: 1.5 });
    await p.load(sc('one'));
    const w = widgets[0]!;
    expect(p.getState()).toMatchObject({ status: 'ready', duration: 123, playbackRate: 1 });
    expect(w.volume).toBe(0);
    p.setVolume(.3); expect(w.volume).toBe(0);
    p.unmute(); expect(w.volume).toBe(30);
    p.setPlaybackRate(2); expect(p.getState().playbackRate).toBe(1);
    await p.play(); expect(p.getState().status).toBe('playing');
    w.emit('PLAY_PROGRESS', { currentPosition: 2500, loadProgress: .5 });
    expect(p.getState()).toMatchObject({ currentTime: 2.5, buffered: 61.5 });
    p.seek(5); expect(w.position).toBe(5000);
    p.pause(); expect(p.getState().status).toBe('paused');
    p.stop(); expect(w.position).toBe(0);
    await p.load(audio); expect(p.getState().playbackRate).toBe(1.5);
    expect(w.frame.isConnected).toBe(false);
  });

  it('advances the neiroX queue on FINISH and ignores stale widget events', async () => {
    const p = headless({ loop: 'playlist' });
    await p.loadPlaylist({ tracks: [sc('one'), sc('two'), audio] });
    const old = widgets[0]!;
    const stale = old.listeners.get('PLAY_PROGRESS')!;
    await p.play(); old.emit('FINISH'); await flush();
    expect(p.getCurrentTrack()?.id).toBe('two');
    expect(p.getState().status).toBe('playing');
    expect(widgets).toHaveLength(2);
    expect(old.listeners.size).toBe(0);
    stale({ currentPosition: 99000 });
    expect(p.getState().currentTime).not.toBe(99);
    await p.next(); expect(p.getActiveSourceType()).toBe('audio');
    await p.next(); expect(p.getActiveSourceType()).toBe('soundcloud');
  });

  it('cancels a pending SoundCloud load when switching tracks', async () => {
    const p = headless(); autoReady = false;
    const pending = p.load(sc('one')); await flush();
    const old = widgets[0]!;
    await p.load(audio); await pending;
    expect(old.frame.isConnected).toBe(false);
    old.emit('READY'); expect(p.getActiveSourceType()).toBe('audio');
    expect(p.getState().status).not.toBe('error');
  });

  it('rejects disabled providers and unsupported links without a widget', async () => {
    const p = headless({ sources: { soundcloud: false } });
    await p.load(sc('one'));
    expect(p.getState().error?.code).toBe('SOURCE_ERROR');
    expect(widgets).toHaveLength(0);
  });

  it('handles widget errors and permits retry after an unsuccessful load', async () => {
    const p = headless(); autoReady = false;
    const pending = p.load(sc('one')); await flush();
    widgets[0]!.emit('ERROR'); await pending;
    expect(p.getState().error?.code).toBe('SOURCE_ERROR');
    expect(widgets[0]!.frame.isConnected).toBe(false);
    autoReady = true; await p.play();
    expect(p.getState().status).toBe('playing');
    expect(p.getState().error).toBeUndefined();
  });

  it('loops the same track and cancels a pending play on pause', async () => {
    const p = headless({ loop: 'track' });
    await p.load(sc('one')); await p.play();
    const w = widgets[0]!;
    w.emit('FINISH'); await flush();
    expect(w.position).toBe(0);
    expect(p.getState().status).toBe('playing');
    p.pause(); const pending = p.play(); p.pause(); await pending;
    expect(p.getState().status).toBe('paused');
  });

  it('reports a missing PLAY acknowledgement and clears the error on retry', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const p = headless(); await p.load(sc('one'));
    autoPlay = false; await p.play();
    await vi.advanceTimersByTimeAsync(8000);
    expect(p.getState().error?.code).toBe('PLAYBACK_BLOCKED');
    autoPlay = true; await p.play();
    expect(p.getState().status).toBe('playing');
    expect(p.getState().error).toBeUndefined();
  });

  it('switches YouTube → SoundCloud → audio → YouTube', async () => {
    class FakeYouTube {
      constructor(private readonly host: HTMLElement, private readonly options: any) {
        queueMicrotask(() => options.events.onReady({ target: this }));
      }
      cueVideoById() { this.options.events.onStateChange({ data: 5 }); }
      playVideo() { this.options.events.onStateChange({ data: 1 }); }
      pauseVideo() { this.options.events.onStateChange({ data: 2 }); }
      getDuration() { return 100; }
      getCurrentTime() { return 0; }
      getVideoLoadedFraction() { return .5; }
      setVolume() {} mute() {} unMute() {} setPlaybackRate() {}
      destroy() { this.host.remove(); }
    }
    (window as any).YT = { Player: FakeYouTube };
    const p = headless({ sources: { youtube: { target: '#mount' }, soundcloud: { target: '#mount' } } });
    await p.loadPlaylist({ tracks: [{ id: 'yt', title: 'YT', src: 'https://www.youtube.com/watch?v=M7lc1UVf-VE' }, sc('one'), audio] });
    await p.play(); await p.next();
    expect(p.getActiveSourceType()).toBe('soundcloud');
    expect(p.getState().status).toBe('playing');
    await p.next(); expect(p.getActiveSourceType()).toBe('audio');
    await p.selectTrack('yt');
    expect(p.getActiveSourceType()).toBe('youtube');
    expect(p.getState().status).toBe('playing');
    expect(widgets[0]!.frame.isConnected).toBe(false);
  });

  it('preserves the visible widget across layout changes and uses ambient visualization', async () => {
    const p = createPlayer({ target: '#mount', ui: { mode: 'card', minimizable: true, visualizer: 'levels' } });
    player = p; await p.load(sc('one')); await p.play();
    const frame = widgets[0]!.frame;
    const root = p.ui!.getElement()!;
    const observer = new MutationObserver(() => {});
    observer.observe(root, { childList: true, subtree: true });
    p.ui!.minimize(); p.ui!.restore();
    const records = observer.takeRecords(); observer.disconnect();
    expect(root.dataset.soundcloud).toBe('true');
    expect(frame.isConnected).toBe(true);
    expect(records.some(record => [...record.removedNodes].some(node => node === frame || (node instanceof Element && node.contains(frame))))).toBe(false);
    expect(root.querySelector('.nx-visualizer')?.getAttribute('data-visualizer-state')).toBe('ambient');
    await p.load(audio); expect(root.dataset.soundcloud).toBe('false');
  });
});
