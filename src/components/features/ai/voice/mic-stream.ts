/**
 * An open microphone that emits 16 kHz mono 16-bit PCM frames (~43 ms each)
 * with their loudness. Used for dictation and for voice chat, where it stays
 * open across turns so the visitor can interrupt Cue.
 *
 * Works wherever `getUserMedia` does, including Firefox and iOS home-screen
 * apps. Echo cancellation is on, so Cue's own voice coming out of the speakers
 * is mostly removed from the mic signal (what makes barge-in possible).
 * Uses a ScriptProcessor, not an AudioWorklet: a worklet needs a separate
 * script URL that the app's CSP does not allow.
 */
import { STT_SAMPLE_RATE } from "@/lib/ai/stt-language";

export interface MicFrame {
  pcm: Int16Array;
  /** RMS of the frame's float samples, 0..1. */
  level: number;
  /** performance.now() when the frame arrived. */
  at: number;
}

/** Average-and-pick decimation to 16 kHz, then float → signed 16-bit LE. */
export function toPcm16(input: Float32Array, inputRate: number): Int16Array {
  const ratio = inputRate / STT_SAMPLE_RATE;
  const length = Math.floor(input.length / ratio);
  const out = new Int16Array(length);
  for (let i = 0; i < length; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = start; j < end; j++) sum += input[j];
    const v = Math.max(-1, Math.min(1, sum / Math.max(1, end - start)));
    out[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
  }
  return out;
}

export class MicStream {
  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private processor: ScriptProcessorNode | null = null;
  /** Label of the input device the browser opened. */
  deviceLabel = "";

  static supported(): boolean {
    return (
      typeof navigator !== "undefined" &&
      typeof navigator.mediaDevices?.getUserMedia === "function" &&
      typeof window !== "undefined" &&
      ("AudioContext" in window || "webkitAudioContext" in window)
    );
  }

  async open(onFrame: (frame: MicFrame) => void): Promise<void> {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
    });
    this.deviceLabel = this.stream.getAudioTracks()[0]?.label ?? "";
    const Ctor =
      window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctor();
    this.ctx = ctx;
    const source = ctx.createMediaStreamSource(this.stream);
    const processor = ctx.createScriptProcessor(2048, 1, 1);
    this.processor = processor;
    processor.onaudioprocess = (event) => {
      const data = event.inputBuffer.getChannelData(0);
      let sum = 0;
      for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
      onFrame({ pcm: toPcm16(data, ctx.sampleRate), level: Math.sqrt(sum / data.length), at: performance.now() });
    };
    source.connect(processor);
    processor.connect(ctx.destination); // a ScriptProcessor only runs while connected (it outputs silence)
  }

  close(): void {
    this.processor?.disconnect();
    if (this.processor) this.processor.onaudioprocess = null;
    this.processor = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    void this.ctx?.close();
    this.ctx = null;
  }
}
