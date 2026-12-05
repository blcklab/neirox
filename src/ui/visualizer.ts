import type { Player } from '../core/player.js';
import type {
  PlayerState,
  PlayerVisualizerInput,
  PlayerVisualizerType
} from '../types/index.js';

type VisualizerState = 'disabled' | 'idle' | 'live' | 'ambient' | 'unavailable';

type CapturableAudioElement = HTMLAudioElement & {
  captureStream?: () => MediaStream;
  mozCaptureStream?: () => MediaStream;
};

interface ResolvedVisualizerConfig {
  enabled: boolean;
  type: PlayerVisualizerType;
  intensity: number;
  smoothing: number;
  youtubeFallback: 'ambient' | 'none';
  soundcloudFallback: 'ambient' | 'none';
}

const DEFAULT_CONFIG: ResolvedVisualizerConfig = {
  enabled: false,
  type: 'line',
  intensity: 0.68,
  smoothing: 0.72,
  youtubeFallback: 'ambient',
  soundcloudFallback: 'ambient'
};

const clamp01 = (value: number, fallback: number): number => {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(1, Math.max(0, value));
};

function resolveConfig(input: PlayerVisualizerInput | undefined): ResolvedVisualizerConfig {
  if (input === false || input == null) return { ...DEFAULT_CONFIG };
  if (input === true) return { ...DEFAULT_CONFIG, enabled: true };
  if (typeof input === 'string') return { ...DEFAULT_CONFIG, enabled: true, type: input };
  return {
    enabled: input.enabled ?? true,
    type: input.type ?? DEFAULT_CONFIG.type,
    intensity: clamp01(input.intensity ?? DEFAULT_CONFIG.intensity, DEFAULT_CONFIG.intensity),
    smoothing: clamp01(input.smoothing ?? DEFAULT_CONFIG.smoothing, DEFAULT_CONFIG.smoothing),
    youtubeFallback: input.youtubeFallback ?? DEFAULT_CONFIG.youtubeFallback,
    soundcloudFallback: input.soundcloudFallback ?? DEFAULT_CONFIG.soundcloudFallback
  };
}


export function shapeVisualizerWaveSample(sample: number, intensity = DEFAULT_CONFIG.intensity): number {
  if (!Number.isFinite(sample)) return 0;
  const normalizedIntensity = clamp01(intensity, DEFAULT_CONFIG.intensity);
  const clampedSample = Math.max(-1, Math.min(1, sample));
  const gain = 1.8 + normalizedIntensity * 3.2;
  const scale = Math.tanh(gain) || 1;
  return Math.tanh(clampedSample * gain) / scale;
}

export function shapeVisualizerEnergy(energy: number, intensity = DEFAULT_CONFIG.intensity): number {
  if (!Number.isFinite(energy)) return 0;
  const normalizedIntensity = clamp01(intensity, DEFAULT_CONFIG.intensity);
  const clampedEnergy = Math.max(0, Math.min(1, energy));
  if (clampedEnergy === 0) return 0;
  const exponent = 0.7 - normalizedIntensity * 0.2;
  const gain = 0.82 + normalizedIntensity * 0.34;
  return Math.min(1, Math.pow(clampedEnergy, exponent) * gain);
}

export interface SpectrumGeometry {
  bars: number;
  step: number;
  barWidth: number;
  minHeight: number;
  maxHeight: number;
  padding: number;
}

export interface LevelsGeometry {
  bars: number;
  step: number;
  barWidth: number;
  minHeight: number;
  maxHeight: number;
  padding: number;
  baseline: number;
}

export function getSpectrumGeometry(width: number, height: number): SpectrumGeometry {
  const safeWidth = Math.max(1, Number.isFinite(width) ? width : 1);
  const safeHeight = Math.max(1, Number.isFinite(height) ? height : 1);
  // Keep the capsule field composed in the middle instead of stretching it edge-to-edge.
  // Keep the field close and composed: a slightly wider ~80% footprint and ~9.4px
  // rhythm preserve negative space while tightening the capsule spacing toward the reference.
  const fieldWidth = Math.max(1, Math.min(640, safeWidth * 0.8));
  const bars = Math.max(20, Math.min(64, Math.round(fieldWidth / 9.4)));
  const padding = Math.max(0, (safeWidth - fieldWidth) / 2);
  const step = fieldWidth / bars;
  const barWidth = Math.max(2.2, Math.min(4.2, step * 0.38));
  const minHeight = Math.max(barWidth * 1.08, Math.min(5, safeHeight * 0.085));
  const maxHeight = Math.max(minHeight, safeHeight * 0.72);
  return { bars, step, barWidth, minHeight, maxHeight, padding };
}

export function getLevelsGeometry(width: number, height: number): LevelsGeometry {
  const safeWidth = Math.max(1, Number.isFinite(width) ? width : 1);
  const safeHeight = Math.max(1, Number.isFinite(height) ? height : 1);
  // Levels is intentionally denser than the mirrored spectrum. The field reaches
  // farther across the player and grows from a quiet bottom baseline, matching the
  // compact one-directional analyzer reference without becoming a full-width wall.
  const fieldWidth = Math.max(1, Math.min(700, safeWidth * 0.9));
  const bars = Math.max(24, Math.min(72, Math.round(fieldWidth / 8.6)));
  const padding = Math.max(0, (safeWidth - fieldWidth) / 2);
  const step = fieldWidth / bars;
  const barWidth = Math.max(1.8, Math.min(3.8, step * 0.38));
  const minHeight = Math.max(2, Math.min(3.5, safeHeight * 0.07));
  const bottomPadding = Math.max(1, Math.min(4, safeHeight * 0.08));
  const baseline = safeHeight - bottomPadding;
  const maxHeight = Math.max(minHeight, safeHeight * 0.82);
  return { bars, step, barWidth, minHeight, maxHeight, padding, baseline };
}

export interface VisualizerModeResponse {
  waveGain: number;
  spectrumGain: number;
  spectrumAttack: number;
  spectrumRelease: number;
  levelsGain: number;
  levelsAttack: number;
  levelsRelease: number;
}

const DEFAULT_MODE_RESPONSE: VisualizerModeResponse = {
  waveGain: 1,
  spectrumGain: 1,
  spectrumAttack: 0.58,
  spectrumRelease: 0.18,
  levelsGain: 1,
  levelsAttack: 0.64,
  levelsRelease: 0.15
};

export function getVisualizerModeResponse(mode: string | undefined): VisualizerModeResponse {
  if (mode === 'mini') {
    return {
      waveGain: 1.35,
      spectrumGain: 1.22,
      spectrumAttack: 0.66,
      spectrumRelease: 0.18,
      levelsGain: 1.12,
      levelsAttack: 0.7,
      levelsRelease: 0.15
    };
  }
  return { ...DEFAULT_MODE_RESPONSE };
}

export function smoothSpectrumLevel(
  previous: number,
  target: number,
  attack = DEFAULT_MODE_RESPONSE.spectrumAttack,
  release = DEFAULT_MODE_RESPONSE.spectrumRelease
): number {
  const safePrevious = Math.max(0, Math.min(1, Number.isFinite(previous) ? previous : 0));
  const safeTarget = Math.max(0, Math.min(1, Number.isFinite(target) ? target : 0));
  const safeAttack = clamp01(attack, DEFAULT_MODE_RESPONSE.spectrumAttack);
  const safeRelease = clamp01(release, DEFAULT_MODE_RESPONSE.spectrumRelease);
  const response = safeTarget >= safePrevious ? safeAttack : safeRelease;
  return safePrevious + (safeTarget - safePrevious) * response;
}

export class PlayerVisualizer {
  private config: ResolvedVisualizerConfig;
  private host: HTMLElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private context2d: CanvasRenderingContext2D | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private streamSource: MediaStreamAudioSourceNode | null = null;
  private silentGain: GainNode | null = null;
  private mediaStream: MediaStream | null = null;
  private media: HTMLAudioElement | null = null;
  private analysisSourceKey: string | null = null;
  private frequencyData: Uint8Array<ArrayBuffer> | null = null;
  private timeData: Uint8Array<ArrayBuffer> | null = null;
  private raf = 0;
  private state: PlayerState | null = null;
  private renderState: VisualizerState = 'disabled';
  private reducedMotion = false;
  private motionQuery: MediaQueryList | null = null;
  private motionChangeHandler: ((event: MediaQueryListEvent) => void) | null = null;
  private visibilityHandler: (() => void) | null = null;
  private activationHandler: (() => void) | null = null;
  private analysisReason = '';
  private resumePending = false;
  private spectrumLevels: number[] = [];
  private levelsLevels: number[] = [];

  constructor(private readonly player: Player, input?: PlayerVisualizerInput) {
    this.config = resolveConfig(input);
  }

  mount(host: HTMLElement): void {
    this.unmount();
    this.host = host;
    this.host.setAttribute('aria-hidden', 'true');
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'nx-visualizer-canvas';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.host.replaceChildren(this.canvas);
    try { this.context2d = this.canvas.getContext('2d'); } catch { this.context2d = null; }

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.resizeCanvas();
        this.drawCurrentFrame();
      });
      this.resizeObserver.observe(this.host);
    }

    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      this.motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.reducedMotion = this.motionQuery.matches;
      this.motionChangeHandler = (event: MediaQueryListEvent) => {
        this.reducedMotion = event.matches;
        this.refreshLoop();
      };
      this.motionQuery.addEventListener?.('change', this.motionChangeHandler);
      this.visibilityHandler = () => this.refreshLoop();
      document.addEventListener('visibilitychange', this.visibilityHandler);
    }

    this.activationHandler = () => {
      if (this.state?.status !== 'playing') return;
      // A previous resume promise can be pending until an actual user gesture.
      const context = this.audioContext;
      if (context?.state === 'suspended' && this.resumePending) {
        void context.resume().catch(() => undefined);
      }
      this.update(this.state);
    };
    document.addEventListener('pointerdown', this.activationHandler, true);
    document.addEventListener('keydown', this.activationHandler, true);
    this.resizeCanvas();
    this.syncHostState();
    this.update(this.player.getState());
  }

  unmount(): void {
    this.stopLoop();
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    if (this.motionQuery && this.motionChangeHandler) this.motionQuery.removeEventListener?.('change', this.motionChangeHandler);
    this.motionQuery = null;
    this.motionChangeHandler = null;
    if (this.visibilityHandler && typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.visibilityHandler);
    this.visibilityHandler = null;
    if (this.activationHandler) {
      document.removeEventListener('pointerdown', this.activationHandler, true);
      document.removeEventListener('keydown', this.activationHandler, true);
    }
    this.activationHandler = null;
    this.teardownAnalysis();
    this.canvas?.remove();
    this.canvas = null;
    this.context2d = null;
    this.host = null;
    this.state = null;
  }

  destroy(): void {
    this.unmount();
  }

  configure(input: PlayerVisualizerInput): void {
    const previousType = this.config.type;
    this.config = resolveConfig(input);
    if (previousType !== this.config.type) {
      this.spectrumLevels = [];
      this.levelsLevels = [];
    }
    if (this.analyser) this.analyser.smoothingTimeConstant = this.config.smoothing;
    if (!this.config.enabled) this.teardownAnalysis();
    this.syncHostState();
    this.update(this.player.getState());
  }

  isEnabled(): boolean { return this.config.enabled; }
  getType(): PlayerVisualizerType { return this.config.type; }

  update(state: PlayerState): void {
    this.state = state;
    if (!this.host || !this.canvas) return;

    if (!this.config.enabled) {
      this.setRenderState('disabled');
      this.stopLoop();
      this.clearCanvas();
      return;
    }

    const sourceType = this.player.getActiveSourceType();
    if (sourceType === 'youtube' || sourceType === 'soundcloud') {
      // Native analysis belongs to the audio backend only. Release it while the
      // iframe backend is active so returning to audio always starts fresh.
      if (this.analyser || this.mediaStream) this.teardownAnalysis();
      if ((sourceType === 'soundcloud' ? this.config.soundcloudFallback : this.config.youtubeFallback) === 'none') {
        this.setRenderState('disabled');
        this.stopLoop();
        this.clearCanvas();
        return;
      }
      this.setRenderState(state.status === 'playing' ? 'ambient' : 'idle');
      this.refreshLoop();
      this.drawCurrentFrame();
      return;
    }

    const audio = this.player.getAudioElement();
    if (this.analyser && audio && (this.media !== audio || this.analysisSourceKey !== this.getMediaSourceKey(audio))) {
      this.teardownAnalysis();
    }

    if (!state.track) {
      this.setRenderState('idle');
      this.stopLoop();
      this.drawRestingLine();
      return;
    }

    if (state.status === 'playing') {
      const live = this.ensureAnalysis();
      this.setRenderState(live ? 'live' : 'unavailable');
      this.refreshLoop();
      this.drawCurrentFrame();
      return;
    }

    this.setRenderState('idle');
    this.stopLoop();
    this.drawRestingLine();
  }

  private syncHostState(): void {
    if (!this.host) return;
    this.host.hidden = !this.config.enabled;
    this.host.dataset.visualizer = this.config.type;
    this.host.dataset.visualizerEnabled = String(this.config.enabled);
    this.host.dataset.visualizerState = this.renderState;
  }

  private setRenderState(state: VisualizerState): void {
    this.renderState = state;
    if (this.host) {
      this.host.hidden = state === 'disabled';
      this.host.dataset.visualizerState = state;
      this.host.dataset.visualizerReason = state === 'unavailable' ? this.analysisReason : '';
      this.host.dataset.visualizer = this.config.type;
    }
  }

  private refreshLoop(): void {
    if (!this.config.enabled || this.reducedMotion || typeof requestAnimationFrame === 'undefined' ||
        (typeof document !== 'undefined' && document.hidden) ||
        (this.renderState !== 'live' && this.renderState !== 'ambient')) { this.stopLoop(); return; }
    if (this.raf) return;
    const tick = () => {
      this.raf = 0;
      this.drawCurrentFrame();
      if (!this.host || !this.config.enabled || this.reducedMotion) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      if (this.renderState !== 'live' && this.renderState !== 'ambient') return;
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.raf && typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private ensureAnalysis(): boolean {
    const audio = this.player.getAudioElement();
    if (!audio || typeof window === 'undefined') { this.analysisReason = 'no-audio'; return false; }

    const sourceKey = this.getMediaSourceKey(audio);
    const streamIsLive = this.mediaStream?.getAudioTracks().some((track) => track.readyState !== 'ended') ?? false;
    if (this.analyser && this.media === audio && this.analysisSourceKey === sourceKey && streamIsLive) {
      return this.analysisReady();
    }

    // Player reuses one <audio> element across tracks. captureStream() can keep a
    // source-specific MediaStream whose audio track ends or goes stale when src
    // changes, so element identity alone is not enough to reuse the analyser.
    this.teardownAnalysis();
    const capturable = audio as CapturableAudioElement;
    const capture = capturable.captureStream ?? capturable.mozCaptureStream;
    const Context = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!capture || !Context) { this.analysisReason = 'capture-unsupported'; return false; }

    try {
      const stream = capture.call(capturable);
      if (stream.getAudioTracks().length === 0) { this.analysisReason = 'no-audio-track'; return false; }
      // Record ownership immediately so an exception while connecting nodes cannot leak a context.
      this.mediaStream = stream;
      const context = new Context();
      this.audioContext = context;
      const source = context.createMediaStreamSource(stream);
      const analyser = context.createAnalyser();
      const silentGain = context.createGain();
      analyser.fftSize = 1024;
      analyser.minDecibels = -92;
      analyser.maxDecibels = -18;
      analyser.smoothingTimeConstant = this.config.smoothing;
      silentGain.gain.value = 0;
      source.connect(analyser);
      analyser.connect(silentGain);
      silentGain.connect(context.destination);
      this.audioContext = context;
      this.streamSource = source;
      this.analyser = analyser;
      this.silentGain = silentGain;
      this.mediaStream = stream;
      this.media = audio;
      this.analysisSourceKey = sourceKey;
      this.frequencyData = new Uint8Array(analyser.frequencyBinCount);
      this.timeData = new Uint8Array(analyser.fftSize);
      return this.analysisReady();
    } catch {
      this.teardownAnalysis();
      this.analysisReason = 'capture-failed';
      return false;
    }
  }

  private analysisReady(): boolean {
    const context = this.audioContext;
    if (!context) { this.analysisReason = 'no-context'; return false; }
    if (context.state !== 'running') {
      this.analysisReason = 'context-suspended';
      if (!this.resumePending && context.state !== 'closed') {
        this.resumePending = true;
        void context.resume().catch(() => undefined).finally(() => {
          if (this.audioContext === context) {
            this.resumePending = false;
            // A successful resume may arrive before another media event.
            if (context.state === 'running' && this.state?.status === 'playing') this.update(this.state);
          }
        });
      }
      return false;
    }
    if (!this.mediaStream?.getAudioTracks().some(track => track.readyState !== 'ended' && !track.muted)) {
      this.analysisReason = 'capture-track-muted';
      return false;
    }
    this.analysisReason = '';
    return true;
  }

  private teardownAnalysis(): void {
    this.streamSource?.disconnect();
    this.analyser?.disconnect();
    this.silentGain?.disconnect();
    this.streamSource = null;
    this.analyser = null;
    this.silentGain = null;
    for (const track of this.mediaStream?.getAudioTracks() ?? []) track.stop?.();
    this.mediaStream = null;
    this.media = null;
    this.resumePending = false;
    this.analysisSourceKey = null;
    this.frequencyData = null;
    this.timeData = null;
    this.spectrumLevels = [];
    this.levelsLevels = [];
    if (this.audioContext) void this.audioContext.close().catch(() => undefined);
    this.audioContext = null;
  }

  private getMediaSourceKey(audio: HTMLAudioElement): string {
    // `src` updates synchronously when Player loads the next track, while
    // `currentSrc` may still point at the previous resource until selection.
    return audio.src || audio.currentSrc || '';
  }

  private resizeCanvas(): void {
    if (!this.canvas || !this.host) return;
    const width = Math.max(1, Math.round(this.host.clientWidth || this.host.getBoundingClientRect().width || 1));
    const height = Math.max(1, Math.round(this.host.clientHeight || this.host.getBoundingClientRect().height || 1));
    const dpr = typeof window === 'undefined' ? 1 : Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    const pixelWidth = Math.max(1, Math.round(width * dpr));
    const pixelHeight = Math.max(1, Math.round(height * dpr));
    if (this.canvas.width !== pixelWidth) this.canvas.width = pixelWidth;
    if (this.canvas.height !== pixelHeight) this.canvas.height = pixelHeight;
  }

  private drawCurrentFrame(): void {
    if (!this.context2d || !this.canvas || !this.host || !this.config.enabled) return;
    if (this.renderState === 'ambient') {
      this.drawAmbient();
      return;
    }
    if (this.renderState !== 'live' || !this.analyser) {
      this.drawRestingLine();
      return;
    }
    if (this.config.type === 'spectrum') this.drawSpectrum();
    else if (this.config.type === 'levels') this.drawLevels();
    else if (this.config.type === 'pulse') this.drawPulse();
    else this.drawLine();
  }

  private prepareCanvas(): { ctx: CanvasRenderingContext2D; width: number; height: number; dpr: number } | null {
    if (!this.context2d || !this.canvas || !this.host) return null;
    this.resizeCanvas();
    const dpr = typeof window === 'undefined' ? 1 : Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    const width = this.canvas.width / dpr;
    const height = this.canvas.height / dpr;
    const ctx = this.context2d;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.strokeStyle = this.resolveColor();
    ctx.fillStyle = this.resolveColor();
    ctx.lineWidth = this.resolveLineWidth();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    return { ctx, width, height, dpr };
  }

  private drawLine(): void {
    const prepared = this.prepareCanvas();
    if (!prepared || !this.analyser || !this.timeData) return;
    const { ctx, width, height } = prepared;
    this.analyser.getByteTimeDomainData(this.timeData);
    const data = this.timeData;
    const points = Math.min(84, data.length);
    const center = height / 2;
    const modeResponse = this.getModeResponse();
    const amplitude = height * (0.28 + this.config.intensity * 0.14);
    const coordinates: Array<[number, number]> = [];
    for (let index = 0; index < points; index += 1) {
      const sourceIndex = Math.floor(index / Math.max(1, points - 1) * (data.length - 1));
      const rawSample = ((data[sourceIndex] ?? 128) - 128) / 128;
      const sample = shapeVisualizerWaveSample(rawSample * modeResponse.waveGain, this.config.intensity);
      coordinates.push([index / Math.max(1, points - 1) * width, center + sample * amplitude]);
    }
    ctx.beginPath();
    const first = coordinates[0];
    if (!first) return;
    ctx.moveTo(first[0], first[1]);
    for (let index = 1; index < coordinates.length - 1; index += 1) {
      const current = coordinates[index]!;
      const next = coordinates[index + 1]!;
      ctx.quadraticCurveTo(current[0], current[1], (current[0] + next[0]) / 2, (current[1] + next[1]) / 2);
    }
    const last = coordinates[coordinates.length - 1];
    if (last) ctx.lineTo(last[0], last[1]);
    ctx.stroke();
  }

  private drawSpectrum(): void {
    const prepared = this.prepareCanvas();
    if (!prepared || !this.analyser || !this.frequencyData) return;
    const { ctx, width, height } = prepared;
    this.analyser.getByteFrequencyData(this.frequencyData);

    const geometry = getSpectrumGeometry(width, height);
    const { bars, step, barWidth, minHeight, maxHeight, padding } = geometry;
    const modeResponse = this.getModeResponse();
    const minBin = 1;
    const maxBin = Math.max(minBin + 1, Math.min(this.frequencyData.length - 1, Math.floor(this.frequencyData.length * 0.58)));
    const logRange = Math.log(maxBin / minBin);
    const rawLevels = new Array<number>(bars).fill(0);

    for (let index = 0; index < bars; index += 1) {
      const startProgress = index / bars;
      const endProgress = (index + 1) / bars;
      const startBin = Math.max(minBin, Math.min(maxBin - 1, Math.floor(minBin * Math.exp(logRange * startProgress))));
      const endBin = Math.max(startBin + 1, Math.min(maxBin, Math.ceil(minBin * Math.exp(logRange * endProgress))));
      let total = 0;
      let peak = 0;
      for (let bin = startBin; bin < endBin; bin += 1) {
        const value = this.frequencyData[bin] ?? 0;
        total += value;
        peak = Math.max(peak, value);
      }
      const average = total / Math.max(1, endBin - startBin);
      const blended = (average * 0.82 + peak * 0.18) / 255;
      rawLevels[index] = shapeVisualizerEnergy(blended, this.config.intensity);
    }

    if (this.spectrumLevels.length !== bars) this.spectrumLevels = new Array<number>(bars).fill(0);

    for (let index = 0; index < bars; index += 1) {
      const left = rawLevels[Math.max(0, index - 1)] ?? 0;
      const center = rawLevels[index] ?? 0;
      const right = rawLevels[Math.min(bars - 1, index + 1)] ?? 0;
      const spatiallySmoothed = left * 0.18 + center * 0.64 + right * 0.18;
      const progress = bars <= 1 ? 0.5 : index / (bars - 1);
      const edgeEnvelope = 0.86 + Math.pow(Math.sin(Math.PI * progress), 0.72) * 0.14;
      // Spectrum uses a slightly steeper display curve than line/pulse so the
      // capsules keep visible contrast instead of all climbing to the same height.
      const sculpted = Math.pow(spatiallySmoothed, 1.55) * 0.9;
      const target = Math.min(1, sculpted * edgeEnvelope * modeResponse.spectrumGain);
      const level = smoothSpectrumLevel(
        this.spectrumLevels[index] ?? 0,
        target,
        modeResponse.spectrumAttack,
        modeResponse.spectrumRelease
      );
      this.spectrumLevels[index] = level;

      const barHeight = minHeight + level * (maxHeight - minHeight);
      const x = padding + step * index + step / 2;
      this.drawCapsule(ctx, x, height / 2, barWidth, barHeight);
    }
  }

  private drawLevels(): void {
    const prepared = this.prepareCanvas();
    if (!prepared || !this.analyser || !this.frequencyData) return;
    const { ctx, width, height } = prepared;
    this.analyser.getByteFrequencyData(this.frequencyData);

    const geometry = getLevelsGeometry(width, height);
    const { bars, step, barWidth, minHeight, maxHeight, padding, baseline } = geometry;
    const modeResponse = this.getModeResponse();
    const minBin = 1;
    const maxBin = Math.max(minBin + 1, Math.min(this.frequencyData.length - 1, Math.floor(this.frequencyData.length * 0.68)));
    const logRange = Math.log(maxBin / minBin);
    const rawLevels = new Array<number>(bars).fill(0);

    for (let index = 0; index < bars; index += 1) {
      const startProgress = index / bars;
      const endProgress = (index + 1) / bars;
      const startBin = Math.max(minBin, Math.min(maxBin - 1, Math.floor(minBin * Math.exp(logRange * startProgress))));
      const endBin = Math.max(startBin + 1, Math.min(maxBin, Math.ceil(minBin * Math.exp(logRange * endProgress))));
      let total = 0;
      let peak = 0;
      for (let bin = startBin; bin < endBin; bin += 1) {
        const value = this.frequencyData[bin] ?? 0;
        total += value;
        peak = Math.max(peak, value);
      }
      const average = total / Math.max(1, endBin - startBin);
      const blended = (average * 0.74 + peak * 0.26) / 255;
      const highFrequencyLift = 0.94 + startProgress * 0.12;
      rawLevels[index] = Math.min(1, shapeVisualizerEnergy(blended, this.config.intensity) * highFrequencyLift);
    }

    if (this.levelsLevels.length !== bars) this.levelsLevels = new Array<number>(bars).fill(0);

    for (let index = 0; index < bars; index += 1) {
      const left = rawLevels[Math.max(0, index - 1)] ?? 0;
      const center = rawLevels[index] ?? 0;
      const right = rawLevels[Math.min(bars - 1, index + 1)] ?? 0;
      const spatiallySmoothed = left * 0.12 + center * 0.76 + right * 0.12;
      // Levels keeps more vertical contrast than spectrum: a steeper curve prevents
      // a loud mix from turning every bar into the same tall column.
      const sculpted = Math.pow(spatiallySmoothed, 2.05) * 0.72 * modeResponse.levelsGain;
      const target = Math.min(1, sculpted);
      const level = smoothSpectrumLevel(
        this.levelsLevels[index] ?? 0,
        target,
        modeResponse.levelsAttack,
        modeResponse.levelsRelease
      );
      this.levelsLevels[index] = level;

      const barHeight = minHeight + level * (maxHeight - minHeight);
      const x = padding + step * index + step / 2;
      this.drawLevelBar(ctx, x, baseline, barWidth, barHeight);
    }
  }

  private drawPulse(): void {
    const prepared = this.prepareCanvas();
    if (!prepared || !this.analyser || !this.frequencyData) return;
    const { ctx, width, height } = prepared;
    this.analyser.getByteFrequencyData(this.frequencyData);
    const lowBins = Math.max(4, Math.floor(this.frequencyData.length * 0.16));
    let total = 0;
    for (let index = 1; index < lowBins; index += 1) total += this.frequencyData[index] ?? 0;
    const average = total / Math.max(1, lowBins - 1) / 255;
    const energy = shapeVisualizerEnergy(average, this.config.intensity);
    this.drawPulseShape(ctx, width, height, energy);
  }

  private drawAmbient(): void {
    const prepared = this.prepareCanvas();
    if (!prepared) return;
    const { ctx, width, height } = prepared;
    const time = this.reducedMotion ? 0 : (typeof performance !== 'undefined' ? performance.now() / 1000 : Date.now() / 1000);
    const center = height / 2;
    const amplitude = height * 0.12 * this.config.intensity;
    const points = 42;
    ctx.beginPath();
    for (let index = 0; index < points; index += 1) {
      const progress = index / (points - 1);
      const envelope = Math.sin(Math.PI * progress);
      const wave = Math.sin(progress * Math.PI * 3 + time * 1.1) * 0.62 + Math.sin(progress * Math.PI * 7 - time * 0.63) * 0.38;
      const x = progress * width;
      const y = center + wave * envelope * amplitude;
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  private drawRestingLine(): void {
    const prepared = this.prepareCanvas();
    if (!prepared) return;
    const { ctx, width, height } = prepared;
    if (this.config.type === 'pulse') {
      this.drawPulseShape(ctx, width, height, 0.08 * this.config.intensity);
      return;
    }
    if (this.config.type === 'levels') {
      const { bars, step, barWidth, minHeight, padding, baseline } = getLevelsGeometry(width, height);
      for (let index = 0; index < bars; index += 1) {
        const x = padding + step * index + step / 2;
        this.drawLevelBar(ctx, x, baseline, barWidth, minHeight, 0.44);
      }
      return;
    }
    if (this.config.type === 'spectrum') {
      const { bars, step, barWidth, minHeight, padding } = getSpectrumGeometry(width, height);
      for (let index = 0; index < bars; index += 1) {
        const progress = bars <= 1 ? 0.5 : index / (bars - 1);
        const envelope = 0.84 + Math.sin(Math.PI * progress) * 0.16;
        const x = padding + step * index + step / 2;
        this.drawCapsule(ctx, x, height / 2, barWidth, minHeight * envelope, 0.52);
      }
      return;
    }
    ctx.beginPath();
    ctx.moveTo(0, height / 2);
    ctx.lineTo(width, height / 2);
    ctx.stroke();
  }

  private drawLevelBar(
    ctx: CanvasRenderingContext2D,
    centerX: number,
    baseline: number,
    width: number,
    height: number,
    alpha = 1
  ): void {
    const barHeight = Math.max(1, height);
    const left = centerX - width / 2;
    const right = centerX + width / 2;
    const top = baseline - barHeight;
    const radius = Math.min(width / 2, barHeight / 2);
    const previousAlpha = ctx.globalAlpha;
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.beginPath();
    ctx.moveTo(left, baseline);
    ctx.lineTo(left, top + radius);
    ctx.quadraticCurveTo(left, top, left + radius, top);
    ctx.lineTo(right - radius, top);
    ctx.quadraticCurveTo(right, top, right, top + radius);
    ctx.lineTo(right, baseline);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = previousAlpha;
  }

  private drawCapsule(
    ctx: CanvasRenderingContext2D,
    centerX: number,
    centerY: number,
    width: number,
    height: number,
    alpha = 1
  ): void {
    const capsuleHeight = Math.max(width, height);
    const radius = Math.min(width / 2, capsuleHeight / 2);
    const left = centerX - width / 2;
    const top = centerY - capsuleHeight / 2;
    const right = left + width;
    const bottom = top + capsuleHeight;
    const previousAlpha = ctx.globalAlpha;
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.beginPath();
    ctx.moveTo(left + radius, top);
    ctx.lineTo(right - radius, top);
    ctx.quadraticCurveTo(right, top, right, top + radius);
    ctx.lineTo(right, bottom - radius);
    ctx.quadraticCurveTo(right, bottom, right - radius, bottom);
    ctx.lineTo(left + radius, bottom);
    ctx.quadraticCurveTo(left, bottom, left, bottom - radius);
    ctx.lineTo(left, top + radius);
    ctx.quadraticCurveTo(left, top, left + radius, top);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = previousAlpha;
  }

  private drawPulseShape(ctx: CanvasRenderingContext2D, width: number, height: number, energy: number): void {
    const centerX = width / 2;
    const centerY = height / 2;
    const spread = Math.max(28, width * 0.2);
    const lift = Math.max(1.5, height * 0.42 * Math.min(1, energy));
    ctx.beginPath();
    ctx.moveTo(0, centerY);
    ctx.lineTo(centerX - spread, centerY);
    ctx.bezierCurveTo(centerX - spread * 0.56, centerY, centerX - spread * 0.44, centerY - lift, centerX, centerY - lift);
    ctx.bezierCurveTo(centerX + spread * 0.44, centerY - lift, centerX + spread * 0.56, centerY, centerX + spread, centerY);
    ctx.lineTo(width, centerY);
    ctx.stroke();
  }

  private clearCanvas(): void {
    if (!this.context2d || !this.canvas) return;
    this.context2d.setTransform(1, 0, 0, 1, 0, 0);
    this.context2d.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  private getModeResponse(): VisualizerModeResponse {
    const mode = this.host?.closest<HTMLElement>('.nx-player')?.dataset.mode;
    return getVisualizerModeResponse(mode);
  }

  private resolveColor(): string {
    if (!this.host || typeof getComputedStyle === 'undefined') return '#7c5cff';
    const style = getComputedStyle(this.host);
    return style.getPropertyValue('--player-visualizer-color').trim()
      || style.getPropertyValue('--player-accent').trim()
      || '#7c5cff';
  }

  private resolveLineWidth(): number {
    if (!this.host || typeof getComputedStyle === 'undefined') return 1.25;
    const raw = getComputedStyle(this.host).getPropertyValue('--player-visualizer-line-width').trim();
    const value = Number.parseFloat(raw);
    return Number.isFinite(value) && value > 0 ? value : 1.25;
  }
}
