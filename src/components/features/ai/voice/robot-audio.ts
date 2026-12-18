/**
 * Plays Cue's spoken reply through a small Web Audio chain that turns Polly's
 * plain standard voice into a friendly robot:
 *
 *   source → high-pass 140 Hz ─┬─ dry 0.55 ───────────────────────┐
 *                              └─ ring modulator (× 52 Hz sine) ── wet 0.75 ─┤
 *                                                     presence +4 dB at 2.4 kHz ← ┘ → compressor → analyser → out
 *
 * A ring modulator multiplies the voice by a low sine: the classic metallic
 * "robot" timbre. Keeping some dry signal keeps the words easy to follow.
 * Audio must be unlocked inside a tap on iOS, so `unlock()` is called from the
 * mic or speaker button before anything is played.
 */

import { getVoicePreset, type RobotEffect } from "@/lib/ai/voice-presets";

/** A stepped transfer curve: rounds each sample to `bits` of resolution. */
function crushCurve(bits: number): Float32Array<ArrayBuffer> {
  const steps = 2 ** bits;
  const curve = new Float32Array(4096);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    curve[i] = Math.round(x * steps) / steps;
  }
  return curve;
}

type AudioContextCtor = typeof AudioContext;

function audioContextCtor(): AudioContextCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

/** Cue's volume while someone may be talking over it: audible, out of the way. */
export const DUCKED_VOLUME = 0.25;
const CHIME_VOLUME = 0.12;

export class RobotSpeaker {
  private ctx: AudioContext | null = null;
  private current: {
    source: AudioBufferSourceNode;
    osc: OscillatorNode | null;
    analyser: AnalyserNode;
    /** Ducks Cue while someone may be talking over it. */
    volume: GainNode;
    startedAt: number;
    duration: number;
  } | null = null;
  private ducked = false;
  /** Reused for the level read (one allocation per speaker, not per frame). */
  private samples: Float32Array<ArrayBuffer> | null = null;
  private request: AbortController | null = null;
  private busy = false;
  private seq = 0;
  private listeners = new Set<() => void>();

  /** For useSyncExternalStore: true from the start of a fetch until playback ends or stops. */
  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly isSpeaking = (): boolean => this.busy;

  /**
   * Loudness of what is playing now, 0..1 (RMS of the output × 3.2, clamped).
   * 0 while fetching or idle. Cheap enough to poll every animation frame.
   */
  readonly getLevel = (): number => {
    const current = this.current;
    if (!current) return 0;
    const { analyser } = current;
    if (!this.samples || this.samples.length !== analyser.fftSize) this.samples = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(this.samples);
    let sum = 0;
    for (const v of this.samples) sum += v * v;
    return Math.min(1, Math.sqrt(sum / this.samples.length) * 3.2);
  };

  /** How far through the current reply playback is, 0..1 (0 while fetching or idle). */
  readonly getProgress = (): number => {
    const current = this.current;
    const ctx = this.ctx;
    if (!current || !ctx || current.duration <= 0) return 0;
    return Math.min(1, Math.max(0, (ctx.currentTime - current.startedAt) / current.duration));
  };

  private setBusy(busy: boolean): void {
    if (this.busy === busy) return;
    this.busy = busy;
    for (const listener of this.listeners) listener();
  }

  /** Create or resume the audio context. Call from a click or tap handler. */
  unlock(): void {
    const Ctor = audioContextCtor();
    if (!Ctor) return;
    if (!this.ctx) this.ctx = new Ctor();
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  /**
   * Fetch and play `text` in a voice preset (`lib/ai/voice-presets.ts`).
   * Resolves when playback ends or is stopped; rejects on a fetch or decode error.
   */
  async speak(text: string, presetId?: string): Promise<void> {
    this.stop();
    const token = ++this.seq;
    this.setBusy(true);
    try {
      await this.play(text, presetId);
    } finally {
      // Only the latest call may clear state; a newer speak() owns it otherwise.
      if (token === this.seq) {
        this.request = null;
        this.setBusy(false);
      }
    }
  }

  private async play(text: string, presetId?: string): Promise<void> {
    const preset = getVoicePreset(presetId);
    this.unlock();
    const ctx = this.ctx;
    if (!ctx) throw new Error("Audio isn't available in this browser.");

    const controller = new AbortController();
    this.request = controller;
    const res = await fetch("/api/ai/speak", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, voice: preset.id }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new Error(body?.error ?? "Cue couldn't speak that reply.");
    }
    const buffer = await ctx.decodeAudioData(await res.arrayBuffer());
    if (controller.signal.aborted) return;
    if (this.request === controller) this.request = null;

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    const volume = ctx.createGain();
    volume.connect(ctx.destination);
    analyser.connect(volume);
    const osc = this.connectEffect(ctx, source, preset.effect, analyser);

    this.ducked = false;
    this.current = { source, osc, analyser, volume, startedAt: ctx.currentTime, duration: buffer.duration };
    await new Promise<void>((resolve) => {
      source.onended = () => {
        osc?.stop();
        if (this.current?.source === source) this.current = null;
        resolve();
      };
      osc?.start();
      source.start();
      if (this.current?.source === source) this.current.startedAt = ctx.currentTime;
    });
  }

  /**
   * Wire source → effect → compressor → analyser → speakers (the analyser feeds
   * `getLevel`). Returns the ring oscillator to start/stop, if any.
   */
  private connectEffect(
    ctx: AudioContext,
    source: AudioNode,
    effect: RobotEffect | null,
    output: AudioNode
  ): OscillatorNode | null {
    const compressor = ctx.createDynamicsCompressor();
    compressor.connect(output);
    if (!effect) {
      source.connect(compressor);
      return null;
    }

    const highPass = ctx.createBiquadFilter();
    highPass.type = "highpass";
    highPass.frequency.value = 140;

    const dry = ctx.createGain();
    dry.gain.value = effect.dry;

    const ring = ctx.createGain();
    ring.gain.value = 0; // the oscillator below drives this gain between -1 and 1
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = effect.ringHz;
    osc.connect(ring.gain);

    const wet = ctx.createGain();
    wet.gain.value = effect.wet;

    const presence = ctx.createBiquadFilter();
    presence.type = "peaking";
    presence.frequency.value = 2400;
    presence.gain.value = 4;

    source.connect(highPass);
    highPass.connect(dry);
    highPass.connect(ring);
    ring.connect(wet);
    dry.connect(presence);
    wet.connect(presence);

    if (effect.crushBits) {
      const crush = ctx.createWaveShaper();
      crush.curve = crushCurve(effect.crushBits);
      presence.connect(crush);
      crush.connect(compressor);
    } else {
      presence.connect(compressor);
    }
    return osc;
  }

  /**
   * A short two-note chime, made here (no audio file): rising when voice chat
   * starts listening, falling when it ends. Soft sines with a quick fade, quiet
   * enough not to startle. Returns how long it lasts, in ms.
   */
  chime(kind: "start" | "end"): number {
    this.unlock();
    const ctx = this.ctx;
    if (!ctx) return 0;
    const notes = kind === "start" ? [659.25, 987.77] : [783.99, 523.25]; // E5→B5 / G5→C5
    const step = 0.09;
    const ring = 0.32;
    const t0 = ctx.currentTime + 0.01;
    notes.forEach((hz, i) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = hz;
      const gain = ctx.createGain();
      const at = t0 + i * step;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(CHIME_VOLUME, at + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + ring);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(at);
      osc.stop(at + ring + 0.02);
    });
    return Math.round((step * (notes.length - 1) + ring) * 1000) + 30;
  }

  /**
   * Lower Cue to DUCKED_VOLUME (or back to full) over ~50 ms. Called every mic
   * frame while Cue talks; only a change touches the audio graph.
   */
  duck(on: boolean): void {
    const current = this.current;
    const ctx = this.ctx;
    if (!current || !ctx || on === this.ducked) return;
    this.ducked = on;
    current.volume.gain.setTargetAtTime(on ? DUCKED_VOLUME : 1, ctx.currentTime, 0.05);
  }

  stop(): void {
    this.request?.abort();
    this.request = null;
    this.setBusy(false);
    if (this.current) {
      const { source } = this.current;
      this.current = null;
      try {
        source.stop(); // fires onended, which stops the oscillator and resolves speak()
      } catch {
        /* already stopped */
      }
    }
  }
}
