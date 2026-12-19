import Hls from 'hls.js';
import { EqSettings, FxSettings, ReverbPreset } from '../types';
import { EQ_FREQUENCIES } from './eqPresets';

/**
 * Real Web Audio API DSP graph inspired by Mochy Music's Audio Lab:
 * Dual deck audio elements -> Gain (crossfade) -> Preamp -> 10-band Biquad EQ
 * -> Bass/Clarity shelves -> Stereo Spatial Haas Stage -> 8D Orbital Panner
 * -> Convolver Reverb (dry/wet) -> Dynamics Compressor/Limiter -> Analyser -> Destination
 */
class MochyAudioEngine {
  private ctx: AudioContext | null = null;
  private deckA: HTMLAudioElement;
  private deckB: HTMLAudioElement;
  private activeDeck: 'A' | 'B' = 'A';
  private gainA: GainNode | null = null;
  private gainB: GainNode | null = null;
  private preampNode: GainNode | null = null;
  private eqNodes: BiquadFilterNode[] = [];
  private bassNode: BiquadFilterNode | null = null;
  private clarityNode: BiquadFilterNode | null = null;
  private spatialSplitter: ChannelSplitterNode | null = null;
  private spatialMerger: ChannelMergerNode | null = null;
  private spatialDelayL: DelayNode | null = null;
  private spatialDelayR: DelayNode | null = null;
  private spatialGainWet: GainNode | null = null;
  private spatialGainDry: GainNode | null = null;
  private pannerNode: StereoPannerNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbDry: GainNode | null = null;
  private reverbWet: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  public analyser: AnalyserNode | null = null;

  private eightDRaf: number | null = null;
  private eightDPhase = 0;
  private eightDLast = 0;
  private lastReverbPreset: ReverbPreset = 'off';
  private graphReady = false;
  private usingCorsFallback = false;
  private volume = 0.85;
  private muted = false;
  private currentFx: FxSettings | null = null;
  private currentEq: EqSettings | null = null;
  private crossfadeTimer: number | null = null;
  private hlsInstance: Hls | null = null;

  // Event listeners
  private onTimeUpdateCb?: (time: number, duration: number) => void;
  private onEndedCb?: () => void;
  private onErrorCb?: (message: string) => void;
  private onPlayStateCb?: (playing: boolean) => void;

  constructor() {
    this.deckA = new Audio();
    this.deckB = new Audio();
    [this.deckA, this.deckB].forEach((el) => {
      el.preload = 'auto';
      el.crossOrigin = 'anonymous';
    });
    this.bindDeckEvents(this.deckA, 'A');
    this.bindDeckEvents(this.deckB, 'B');
  }

  public bindCallbacks(cbs: {
    onTimeUpdate: (time: number, duration: number) => void;
    onEnded: () => void;
    onError: (msg: string) => void;
    onPlayState: (playing: boolean) => void;
  }) {
    this.onTimeUpdateCb = cbs.onTimeUpdate;
    this.onEndedCb = cbs.onEnded;
    this.onErrorCb = cbs.onError;
    this.onPlayStateCb = cbs.onPlayState;
  }

  private bindDeckEvents(el: HTMLAudioElement, id: 'A' | 'B') {
    el.addEventListener('timeupdate', () => {
      if (this.activeDeck !== id) return;
      this.onTimeUpdateCb?.(el.currentTime, Number.isFinite(el.duration) ? el.duration : 0);
    });
    el.addEventListener('loadedmetadata', () => {
      if (this.activeDeck !== id) return;
      this.onTimeUpdateCb?.(el.currentTime, Number.isFinite(el.duration) ? el.duration : 0);
    });
    el.addEventListener('ended', () => {
      if (this.activeDeck !== id) return;
      this.onEndedCb?.();
    });
    el.addEventListener('play', () => {
      if (this.activeDeck !== id) return;
      this.onPlayStateCb?.(true);
    });
    el.addEventListener('pause', () => {
      if (this.activeDeck !== id) return;
      this.onPlayStateCb?.(false);
    });
    el.addEventListener('error', () => {
      if (this.activeDeck !== id) return;
      // Retry once without crossOrigin if a remote host rejects CORS headers
      if (el.crossOrigin && el.src && !el.src.startsWith('blob:') && !this.usingCorsFallback) {
        this.usingCorsFallback = true;
        const src = el.src;
        el.crossOrigin = null;
        el.src = src;
        el.load();
        el.play().catch(() => {});
        return;
      }
      this.onErrorCb?.('Could not play this audio stream. Try another track or import a local file.');
    });
  }

  private getEl(): HTMLAudioElement {
    return this.activeDeck === 'A' ? this.deckA : this.deckB;
  }

  private getInactiveEl(): HTMLAudioElement {
    return this.activeDeck === 'A' ? this.deckB : this.deckA;
  }

  public ensureGraph() {
    if (this.graphReady) {
      if (this.ctx?.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const srcA = ctx.createMediaElementSource(this.deckA);
      const srcB = ctx.createMediaElementSource(this.deckB);
      this.gainA = ctx.createGain();
      this.gainB = ctx.createGain();
      this.gainA.gain.value = 1;
      this.gainB.gain.value = 0;
      srcA.connect(this.gainA);
      srcB.connect(this.gainB);

      this.preampNode = ctx.createGain();
      this.gainA.connect(this.preampNode);
      this.gainB.connect(this.preampNode);

      // 10-band EQ
      this.eqNodes = EQ_FREQUENCIES.map((freq, idx) => {
        const f = ctx.createBiquadFilter();
        f.type = idx === 0 ? 'lowshelf' : idx === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
        f.frequency.value = freq;
        f.Q.value = 1.4;
        f.gain.value = 0;
        return f;
      });
      let cursor: AudioNode = this.preampNode;
      for (const band of this.eqNodes) {
        cursor.connect(band);
        cursor = band;
      }

      // Bass boost & clarity shelves
      this.bassNode = ctx.createBiquadFilter();
      this.bassNode.type = 'lowshelf';
      this.bassNode.frequency.value = 110;
      this.bassNode.gain.value = 0;

      this.clarityNode = ctx.createBiquadFilter();
      this.clarityNode.type = 'highshelf';
      this.clarityNode.frequency.value = 5500;
      this.clarityNode.gain.value = 0;

      cursor.connect(this.bassNode);
      this.bassNode.connect(this.clarityNode);

      // Spatial Haas widening stage
      const spatialSum = ctx.createGain();
      this.spatialGainDry = ctx.createGain();
      this.spatialGainWet = ctx.createGain();
      this.spatialGainDry.gain.value = 1;
      this.spatialGainWet.gain.value = 0;

      this.spatialSplitter = ctx.createChannelSplitter(2);
      this.spatialMerger = ctx.createChannelMerger(2);
      this.spatialDelayL = ctx.createDelay(0.05);
      this.spatialDelayR = ctx.createDelay(0.05);
      this.spatialDelayL.delayTime.value = 0.009;
      this.spatialDelayR.delayTime.value = 0.017;

      this.clarityNode.connect(this.spatialGainDry);
      this.spatialGainDry.connect(spatialSum);

      this.clarityNode.connect(this.spatialSplitter);
      this.spatialSplitter.connect(this.spatialDelayL, 0);
      this.spatialSplitter.connect(this.spatialDelayR, 1);
      this.spatialDelayL.connect(this.spatialMerger, 0, 1); // subtle crossfeed
      this.spatialDelayR.connect(this.spatialMerger, 0, 0);
      this.spatialMerger.connect(this.spatialGainWet);
      this.spatialGainWet.connect(spatialSum);

      // 8D Stereo Panner
      this.pannerNode = ctx.createStereoPanner();
      this.pannerNode.pan.value = 0;
      spatialSum.connect(this.pannerNode);

      // Reverb dry/wet
      this.reverbNode = ctx.createConvolver();
      this.reverbDry = ctx.createGain();
      this.reverbWet = ctx.createGain();
      this.reverbDry.gain.value = 1;
      this.reverbWet.gain.value = 0;

      const reverbSum = ctx.createGain();
      this.pannerNode.connect(this.reverbDry);
      this.reverbDry.connect(reverbSum);
      this.pannerNode.connect(this.reverbNode);
      this.reverbNode.connect(this.reverbWet);
      this.reverbWet.connect(reverbSum);

      // Soft limiter / normalize compressor
      this.compressor = ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -2;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 3;
      this.compressor.attack.value = 0.005;
      this.compressor.release.value = 0.12;
      reverbSum.connect(this.compressor);

      // Analyser & Master
      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.8;

      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;

      this.compressor.connect(this.analyser);
      this.analyser.connect(this.masterGain);
      this.masterGain.connect(ctx.destination);

      this.graphReady = true;

      if (this.currentEq) this.applyEq(this.currentEq);
      if (this.currentFx) this.applyFx(this.currentFx);
    } catch {
      // Fallback: audio still plays via native HTMLAudioElement
    }
  }

  private buildImpulseResponse(preset: ReverbPreset): AudioBuffer | null {
    if (!this.ctx || preset === 'off') return null;
    const specs: Record<Exclude<ReverbPreset, 'off'>, { duration: number; decay: number; damp: number }> = {
      studio: { duration: 0.55, decay: 3.4, damp: 0.6 },
      room: { duration: 1.1, decay: 2.8, damp: 0.5 },
      plate: { duration: 1.65, decay: 2.2, damp: 0.3 },
      hall: { duration: 2.6, decay: 2.1, damp: 0.45 },
      cathedral: { duration: 4.1, decay: 1.7, damp: 0.55 },
    };
    const { duration, decay, damp } = specs[preset];
    const rate = this.ctx.sampleRate;
    const length = Math.floor(rate * duration);
    const buffer = this.ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        const noise = Math.random() * 2 - 1;
        last = last * damp + noise * (1 - damp);
        data[i] = last * env * 0.65;
      }
    }
    return buffer;
  }

  public applyEq(eq: EqSettings) {
    this.currentEq = eq;
    if (!this.graphReady || !this.ctx || !this.preampNode) return;
    const now = this.ctx.currentTime;
    const preampGain = eq.enabled ? Math.pow(10, eq.preamp / 20) : 1;
    this.preampNode.gain.setTargetAtTime(preampGain, now, 0.04);
    this.eqNodes.forEach((node, idx) => {
      const db = eq.enabled ? eq.bands[idx] ?? 0 : 0;
      node.gain.setTargetAtTime(db, now, 0.04);
    });
  }

  public applyFx(fx: FxSettings) {
    this.currentFx = fx;
    [this.deckA, this.deckB].forEach((el) => {
      el.playbackRate = fx.playbackRate;
      const anyEl = el as HTMLAudioElement & { preservesPitch?: boolean; webkitPreservesPitch?: boolean };
      if ('preservesPitch' in anyEl) anyEl.preservesPitch = fx.preservePitch;
      if ('webkitPreservesPitch' in anyEl) anyEl.webkitPreservesPitch = fx.preservePitch;
    });

    if (!this.graphReady || !this.ctx) return;
    const now = this.ctx.currentTime;

    this.bassNode?.gain.setTargetAtTime(fx.bassBoost, now, 0.04);
    this.clarityNode?.gain.setTargetAtTime(fx.clarity, now, 0.04);

    if (this.spatialGainWet && this.spatialGainDry) {
      const w = fx.spatialEnabled ? fx.spatialWidth * 0.45 : 0;
      this.spatialGainWet.gain.setTargetAtTime(w, now, 0.06);
      this.spatialGainDry.gain.setTargetAtTime(1 - w * 0.3, now, 0.06);
    }

    if (this.reverbNode && this.reverbWet && this.reverbDry) {
      if (fx.reverbPreset === 'off') {
        this.reverbWet.gain.setTargetAtTime(0, now, 0.08);
        this.reverbDry.gain.setTargetAtTime(1, now, 0.08);
      } else {
        if (this.lastReverbPreset !== fx.reverbPreset) {
          this.reverbNode.buffer = this.buildImpulseResponse(fx.reverbPreset);
          this.lastReverbPreset = fx.reverbPreset;
        }
        const wet = fx.reverbMix;
        this.reverbWet.gain.setTargetAtTime(wet, now, 0.08);
        this.reverbDry.gain.setTargetAtTime(1 - wet * 0.38, now, 0.08);
      }
    }

    if (this.compressor) {
      this.compressor.threshold.setTargetAtTime(fx.normalize ? -14 : -2, now, 0.06);
      this.compressor.ratio.setTargetAtTime(fx.normalize ? 4.5 : 2.5, now, 0.06);
    }

    this.updateEightDLoop(fx.eightDEnabled);
  }

  private updateEightDLoop(enabled: boolean) {
    if (!enabled) {
      if (this.eightDRaf !== null) {
        cancelAnimationFrame(this.eightDRaf);
        this.eightDRaf = null;
      }
      if (this.pannerNode && this.ctx) {
        this.pannerNode.pan.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
      return;
    }
    if (this.eightDRaf !== null) return;
    this.eightDLast = performance.now();
    const tick = (now: number) => {
      const fx = this.currentFx;
      if (!fx?.eightDEnabled) {
        this.eightDRaf = null;
        return;
      }
      const dt = (now - this.eightDLast) / 1000;
      this.eightDLast = now;
      this.eightDPhase += dt * fx.eightDSpeed * Math.PI * 2;
      const pan = Math.sin(this.eightDPhase) * fx.eightDDepth;
      if (this.pannerNode && this.ctx) {
        this.pannerNode.pan.setValueAtTime(pan, this.ctx.currentTime);
      }
      this.eightDRaf = requestAnimationFrame(tick);
    };
    this.eightDRaf = requestAnimationFrame(tick);
  }

  public async loadAndPlay(url: string, autoPlay = true, crossfadeSec = 0, isHls = false) {
    this.ensureGraph();
    this.usingCorsFallback = false;

    if (this.hlsInstance) {
      this.hlsInstance.destroy();
      this.hlsInstance = null;
    }

    if (isHls) {
      const inactive = this.getInactiveEl();
      inactive.pause();
      if (this.ctx && this.gainA && this.gainB) {
        const now = this.ctx.currentTime;
        this.gainA.gain.setValueAtTime(this.activeDeck === 'A' ? 1 : 0, now);
        this.gainB.gain.setValueAtTime(this.activeDeck === 'B' ? 1 : 0, now);
      }
      const el = this.getEl();
      const isSameOrigin = url.startsWith('/api/') || url.startsWith('blob:');
      el.crossOrigin = isSameOrigin ? null : 'anonymous';
      if (Hls.isSupported()) {
        const hls = new Hls({ enableWorker: true });
        this.hlsInstance = hls;
        hls.loadSource(url);
        hls.attachMedia(el);
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          el.playbackRate = this.currentFx?.playbackRate ?? 1;
          if (autoPlay) el.play().catch(() => this.onPlayStateCb?.(false));
        });
        hls.on(Hls.Events.ERROR, (_, data) => {
          if (data.fatal) {
            if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
              hls.startLoad();
            } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
              hls.recoverMediaError();
            } else {
              this.onErrorCb?.('This track stream failed to load. Try another version.');
            }
          }
        });
      } else if (el.canPlayType('application/vnd.apple.mpegurl')) {
        el.src = url;
        if (autoPlay) await el.play().catch(() => this.onPlayStateCb?.(false));
      }
      return;
    }

    if (this.crossfadeTimer) {
      window.clearInterval(this.crossfadeTimer);
      this.crossfadeTimer = null;
    }

    const prevEl = this.getEl();
    const prevGain = this.activeDeck === 'A' ? this.gainA : this.gainB;
    const useFade =
      crossfadeSec > 0 &&
      this.graphReady &&
      this.ctx &&
      prevEl.src &&
      !prevEl.paused &&
      prevGain;

    if (useFade && this.ctx && prevGain) {
      const nextId: 'A' | 'B' = this.activeDeck === 'A' ? 'B' : 'A';
      const nextEl = nextId === 'A' ? this.deckA : this.deckB;
      const nextGain = nextId === 'A' ? this.gainA! : this.gainB!;

      this.activeDeck = nextId;
      const isSameOrigin = url.startsWith('blob:') || url.startsWith('/api/');
      nextEl.crossOrigin = isSameOrigin ? null : 'anonymous';
      nextEl.src = url;
      nextEl.currentTime = 0;
      nextEl.playbackRate = this.currentFx?.playbackRate ?? 1;

      const now = this.ctx.currentTime;
      nextGain.gain.cancelScheduledValues(now);
      prevGain.gain.cancelScheduledValues(now);
      nextGain.gain.setValueAtTime(0.001, now);
      nextGain.gain.linearRampToValueAtTime(1, now + crossfadeSec);
      prevGain.gain.setValueAtTime(prevGain.gain.value, now);
      prevGain.gain.linearRampToValueAtTime(0.001, now + crossfadeSec);

      window.setTimeout(() => {
        if (this.activeDeck === nextId) {
          prevEl.pause();
          prevEl.currentTime = 0;
        }
      }, crossfadeSec * 1000 + 80);

      if (autoPlay) {
        try {
          await nextEl.play();
        } catch {
          this.onErrorCb?.('Playback was blocked by the browser. Click play again to start.');
        }
      }
      return;
    }

    // Immediate switch
    const inactive = this.getInactiveEl();
    inactive.pause();
    if (this.ctx && this.gainA && this.gainB) {
      const now = this.ctx.currentTime;
      this.gainA.gain.setValueAtTime(this.activeDeck === 'A' ? 1 : 0, now);
      this.gainB.gain.setValueAtTime(this.activeDeck === 'B' ? 1 : 0, now);
    }

    const isSameOrigin = url.startsWith('blob:') || url.startsWith('/api/');
    prevEl.crossOrigin = isSameOrigin ? null : 'anonymous';
    prevEl.src = url;
    prevEl.currentTime = 0;
    prevEl.playbackRate = this.currentFx?.playbackRate ?? 1;
    prevEl.load();

    if (autoPlay) {
      try {
        await prevEl.play();
      } catch {
        this.onPlayStateCb?.(false);
      }
    }
  }

  public async play() {
    this.ensureGraph();
    const el = this.getEl();
    if (!el.src) return;
    try {
      await el.play();
    } catch {
      this.onErrorCb?.('Tap Play again to enable audio output.');
    }
  }

  public pause() {
    this.getEl().pause();
  }

  public seek(seconds: number) {
    const el = this.getEl();
    if (!Number.isFinite(seconds)) return;
    const dur = Number.isFinite(el.duration) ? el.duration : seconds;
    el.currentTime = Math.max(0, Math.min(dur, seconds));
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
    } else {
      this.deckA.volume = this.muted ? 0 : this.volume;
      this.deckB.volume = this.muted ? 0 : this.volume;
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    this.setVolume(this.volume);
  }

  public getCurrentTime(): number {
    return this.getEl().currentTime || 0;
  }

  public getDuration(): number {
    const d = this.getEl().duration;
    return Number.isFinite(d) ? d : 0;
  }

  public getAnalyserData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser) return false;
    this.analyser.getByteFrequencyData(target);
    return true;
  }
}

export const audioEngine = new MochyAudioEngine();
