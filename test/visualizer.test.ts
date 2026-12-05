import { Player } from '../src/core/player';
import { configFromElement } from '../src/embed/config';
import { defineNeiroXPlayer } from '../src/embed';
import { createPlayer } from '../src';
import {
  PlayerVisualizer,
  getLevelsGeometry,
  getSpectrumGeometry,
  getVisualizerModeResponse,
  shapeVisualizerEnergy,
  shapeVisualizerWaveSample,
  smoothSpectrumLevel
} from '../src/ui/visualizer';
import type { PlayerState } from '../src/types';

const playlist = {
  tracks: [
    { id: 'one', src: 'data:audio/mpeg;base64,SUQz', title: 'One' }
  ]
};

describe('minimal visualizer', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="mount"></div>';
  });

  it('keeps the spectrum as a centered sparse capsule field', () => {
    const wide = getSpectrumGeometry(740, 370);
    const compact = getSpectrumGeometry(240, 20);

    expect(wide.bars).toBeGreaterThanOrEqual(60);
    expect(wide.bars).toBeLessThanOrEqual(64);
    expect(wide.barWidth).toBeGreaterThanOrEqual(3.4);
    expect(wide.barWidth).toBeLessThanOrEqual(4.2);
    expect(wide.padding).toBeGreaterThan(60);
    expect(wide.step - wide.barWidth).toBeLessThan(6.5);
    expect(wide.maxHeight).toBeLessThanOrEqual(370 * 0.72 + 0.001);
    expect(wide.minHeight).toBeGreaterThanOrEqual(wide.barWidth);
    expect(wide.minHeight).toBeLessThan(6);

    expect(compact.bars).toBeGreaterThanOrEqual(18);
    expect(compact.barWidth).toBeLessThan(compact.step);
    expect(compact.padding).toBeGreaterThan(20);
  });

  it('keeps levels as a dense bottom-anchored bar field', () => {
    const wide = getLevelsGeometry(740, 370);
    const compact = getLevelsGeometry(240, 18);

    expect(wide.bars).toBeGreaterThanOrEqual(68);
    expect(wide.bars).toBeLessThanOrEqual(72);
    expect(wide.barWidth).toBeGreaterThanOrEqual(2.8);
    expect(wide.barWidth).toBeLessThanOrEqual(3.8);
    expect(wide.padding).toBeGreaterThan(30);
    expect(wide.baseline).toBeGreaterThan(360);
    expect(wide.maxHeight).toBeLessThanOrEqual(370 * 0.82 + 0.001);

    expect(compact.bars).toBeGreaterThanOrEqual(24);
    expect(compact.barWidth).toBeLessThan(compact.step);
    expect(compact.baseline).toBeGreaterThan(16);
    expect(compact.minHeight).toBeGreaterThanOrEqual(2);
  });

  it('gives spectrum bars a fast attack and slower release', () => {
    const rising = smoothSpectrumLevel(0.2, 0.8);
    const falling = smoothSpectrumLevel(0.8, 0.2);
    expect(rising - 0.2).toBeGreaterThan(0.8 - falling);
    expect(rising).toBeGreaterThan(0.5);
    expect(falling).toBeGreaterThan(0.68);
  });

  it('boosts normal music energy without clipping the visual response', () => {
    const mediumWave = shapeVisualizerWaveSample(0.12, 0.68);
    const quietWave = shapeVisualizerWaveSample(0.02, 0.68);
    const mediumEnergy = shapeVisualizerEnergy(0.18, 0.68);

    expect(Math.abs(mediumWave)).toBeGreaterThan(0.35);
    expect(Math.abs(quietWave)).toBeGreaterThan(0.05);
    expect(mediumEnergy).toBeGreaterThan(0.35);
    expect(shapeVisualizerWaveSample(1, 1)).toBeLessThanOrEqual(1);
    expect(shapeVisualizerEnergy(1, 1)).toBeLessThanOrEqual(1);
    expect(shapeVisualizerEnergy(0, 1)).toBe(0);
  });

  it('compensates perceptually for the smaller mini visualizer', () => {
    const mini = getVisualizerModeResponse('mini');
    const normal = getVisualizerModeResponse('card');

    expect(mini.waveGain).toBeGreaterThanOrEqual(1.3);
    expect(mini.spectrumGain).toBeGreaterThanOrEqual(1.2);
    expect(mini.spectrumAttack).toBeGreaterThan(normal.spectrumAttack);
    expect(mini.spectrumRelease).toBe(normal.spectrumRelease);
    expect(mini.levelsGain).toBeGreaterThan(normal.levelsGain);
    expect(mini.levelsAttack).toBeGreaterThan(normal.levelsAttack);
    expect(normal.waveGain).toBe(1);
  });

  it('is opt-in and switches renderer types without replacing the player', async () => {
    const player = createPlayer({
      playlist,
      target: '#mount',
      ui: { mode: 'bar', visualizer: true }
    });
    await Promise.resolve();

    expect(player.ui?.isVisualizerEnabled()).toBe(true);
    expect(player.ui?.getVisualizerType()).toBe('line');
    expect(document.querySelector('.nx-visualizer')?.getAttribute('data-visualizer')).toBe('line');

    player.ui?.setVisualizer('spectrum');
    expect(player.ui?.getVisualizerType()).toBe('spectrum');
    expect(document.querySelector('.nx-player')?.getAttribute('data-visualizer')).toBe('spectrum');

    player.ui?.setVisualizer('levels');
    expect(player.ui?.getVisualizerType()).toBe('levels');
    expect(document.querySelector('.nx-player')?.getAttribute('data-visualizer')).toBe('levels');

    player.ui?.setVisualizer(false);
    expect(player.ui?.isVisualizerEnabled()).toBe(false);
    expect((document.querySelector('.nx-visualizer') as HTMLElement | null)?.hidden).toBe(true);
    player.destroy();
  });

  it('rebuilds native analysis when the reused audio element changes source', () => {
    const originalAudioContext = window.AudioContext;
    const capturedTrack = { readyState: 'live', muted: false, stop: vi.fn() };
    const captureStream = vi.fn(() => ({
      getAudioTracks: () => [capturedTrack]
    } as unknown as MediaStream));
    const audio = document.createElement('audio') as HTMLAudioElement & { captureStream: () => MediaStream };
    Object.defineProperty(audio, 'captureStream', { configurable: true, value: captureStream });

    class FakeAudioContext {
      state: AudioContextState = 'running';
      destination = {} as AudioDestinationNode;
      createMediaStreamSource() { return { connect: vi.fn(), disconnect: vi.fn() } as unknown as MediaStreamAudioSourceNode; }
      createAnalyser() {
        return {
          fftSize: 1024, frequencyBinCount: 512, minDecibels: -92, maxDecibels: -18, smoothingTimeConstant: 0.72,
          connect: vi.fn(), disconnect: vi.fn(),
          getByteFrequencyData: vi.fn((data: Uint8Array) => data.fill(0)),
          getByteTimeDomainData: vi.fn((data: Uint8Array) => data.fill(128))
        } as unknown as AnalyserNode;
      }
      createGain() { return { gain: { value: 1 }, connect: vi.fn(), disconnect: vi.fn() } as unknown as GainNode; }
      resume() { return Promise.resolve(); }
      close() { return Promise.resolve(); }
    }
    Object.defineProperty(window, 'AudioContext', { configurable: true, value: FakeAudioContext });

    let state: PlayerState = {
      status: 'paused', track: { id: 'one', src: '/one.mp3', title: 'One' },
      currentTime: 0, duration: 0, buffered: 0, volume: 1, muted: false,
      playbackRate: 1, shuffle: false, loop: 'none', currentIndex: 0
    };
    const fakePlayer = {
      getState: () => state,
      getActiveSourceType: () => 'audio' as const,
      getAudioElement: () => audio
    } as unknown as Player;
    const host = document.createElement('div');
    document.body.appendChild(host);
    const visualizer = new PlayerVisualizer(fakePlayer, { enabled: true, type: 'line' });

    try {
      audio.src = 'https://example.com/one.mp3';
      visualizer.mount(host);
      state = { ...state, status: 'playing' };
      visualizer.update(state);
      expect(captureStream).toHaveBeenCalledTimes(1);
      expect(host.dataset.visualizerState).toBe('live');
      capturedTrack.muted = true;
      visualizer.update(state);
      expect(host.dataset.visualizerState).toBe('unavailable');
      expect(host.dataset.visualizerReason).toBe('capture-track-muted');
      capturedTrack.muted = false;
      visualizer.update(state);
      expect(host.dataset.visualizerState).toBe('live');
      expect(captureStream).toHaveBeenCalledTimes(1);

      audio.src = 'https://example.com/two.mp3';
      state = { ...state, track: { id: 'two', src: '/two.mp3', title: 'Two' }, currentIndex: 1 };
      visualizer.update(state);
      expect(captureStream).toHaveBeenCalledTimes(2);
      expect(host.dataset.visualizerState).toBe('live');
    } finally {
      visualizer.destroy();
      Object.defineProperty(window, 'AudioContext', { configurable: true, value: originalAudioContext });
    }
  });

  it('uses an explicitly non-reactive ambient state for YouTube', () => {
    let state: PlayerState = {
      status: 'playing', track: { id: 'yt', src: 'https://youtu.be/dQw4w9WgXcQ', title: 'YT' },
      currentTime: 0, duration: 0, buffered: 0, volume: 1, muted: false,
      playbackRate: 1, shuffle: false, loop: 'none', currentIndex: 0
    };
    const fakePlayer = {
      getState: () => state,
      getActiveSourceType: () => 'youtube' as const,
      getAudioElement: () => null
    } as unknown as Player;
    const host = document.createElement('div');
    document.body.appendChild(host);
    const visualizer = new PlayerVisualizer(fakePlayer, { enabled: true, type: 'pulse', youtubeFallback: 'ambient' });
    visualizer.mount(host);
    visualizer.update(state);
    expect(host.dataset.visualizerState).toBe('ambient');
    expect(host.dataset.visualizer).toBe('pulse');

    state = { ...state, status: 'paused' };
    visualizer.update(state);
    expect(host.dataset.visualizerState).toBe('idle');
    visualizer.destroy();
  });

  it('parses the compact visualizer attribute', () => {
    const element = document.createElement('div');
    element.setAttribute('visualizer', 'levels');
    const config = configFromElement(element);
    expect(config.ui && config.ui !== false ? config.ui.visualizer : false).toEqual({ enabled: true, type: 'levels' });
  });

  it('updates the visualizer on the custom element without remounting', async () => {
    defineNeiroXPlayer();
    const element = document.createElement('neirox-player') as HTMLElement & {
      player?: { ui?: { isVisualizerEnabled(): boolean; getVisualizerType(): string } }
    };
    element.setAttribute('visualizer', 'line');
    element.textContent = JSON.stringify({ playlist });
    document.body.appendChild(element);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(element.player?.ui?.isVisualizerEnabled()).toBe(true);
    expect(element.player?.ui?.getVisualizerType()).toBe('line');

    element.setAttribute('visualizer', 'levels');
    expect(element.player?.ui?.getVisualizerType()).toBe('levels');
    element.remove();
  });
});
