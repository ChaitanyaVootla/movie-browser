/**
 * One spoken question, transcribed live: opens a server session
 * (`/api/ai/voice/session`), uploads mic PCM as it arrives, and reports the
 * partial and final text the server streams back over SSE.
 *
 * Uploads go one at a time (the next carries everything recorded meanwhile),
 * so chunks reach Transcribe in order without sequence numbers.
 */
import { STT_BYTES_PER_SECOND } from "@/lib/ai/stt-language";

export interface TranscriberHandlers {
  /** The whole question so far; `final` once Transcribe has settled that text. */
  onText: (text: string, final: boolean) => void;
  /** Transcribe finished; `text` is the complete question ("" if nothing was said). */
  onDone: (text: string) => void;
  onError: (message: string) => void;
}

type ServerEvent =
  | { type: "partial" | "final"; text: string }
  | { type: "done"; text: string }
  | { type: "error"; message: string };

/** Send at least this much audio per upload (unless ending). */
const MIN_UPLOAD_BYTES = Math.round(STT_BYTES_PER_SECOND * 0.2);

export class LiveTranscriber {
  private id: string | null = null;
  private events: EventSource | null = null;
  private pending: Int16Array[] = [];
  private pendingBytes = 0;
  private uploading = false;
  private ending = false;
  private ended = false;
  private cancelled = false;
  private finished = false;
  private lastText = "";

  constructor(private readonly handlers: TranscriberHandlers) {}

  async open(language: string): Promise<void> {
    const res = await fetch(`/api/ai/voice/session?lang=${encodeURIComponent(language)}`, { method: "POST" });
    const body = (await res.json().catch(() => null)) as { id?: string; error?: string } | null;
    if (!res.ok || !body?.id) throw new Error(body?.error ?? "Couldn't start listening. Try again.");
    if (this.cancelled) return;
    this.id = body.id;
    const events = new EventSource(`/api/ai/voice/session/${body.id}`);
    this.events = events;
    events.onmessage = (message: MessageEvent<string>) => {
      let event: ServerEvent;
      try {
        event = JSON.parse(message.data) as ServerEvent;
      } catch {
        return;
      }
      if (this.cancelled) return;
      if (event.type === "partial" || event.type === "final") {
        this.lastText = event.text;
        this.handlers.onText(event.text, event.type === "final");
      } else if (event.type === "done") {
        this.finish(() => this.handlers.onDone(event.text || this.lastText));
      } else {
        this.finish(() => this.handlers.onError("Couldn't make out that question. Try again or type it."));
      }
    };
    events.onerror = () => {
      if (!this.finished && this.ended) this.finish(() => this.handlers.onDone(this.lastText));
    };
    void this.flush();
  }

  /** Queue recorded audio for upload. */
  push(pcm: Int16Array): void {
    if (this.ending || this.cancelled) return;
    this.pending.push(pcm);
    this.pendingBytes += pcm.byteLength;
    void this.flush();
  }

  /** The visitor stopped talking: upload what is left, then close the session. */
  end(): void {
    if (this.ending || this.cancelled) return;
    this.ending = true;
    void this.flush();
  }

  /** Abandon the question (chat closed, voice chat ended). */
  cancel(): void {
    this.cancelled = true;
    this.events?.close();
    this.events = null;
  }

  private finish(report: () => void): void {
    if (this.finished) return;
    this.finished = true;
    this.events?.close();
    this.events = null;
    report();
  }

  private async flush(): Promise<void> {
    if (!this.id || this.uploading || this.cancelled || this.ended) return;
    if (this.pendingBytes > 0 && (this.pendingBytes >= MIN_UPLOAD_BYTES || this.ending)) {
      const body = new Int16Array(this.pendingBytes / 2);
      let offset = 0;
      for (const chunk of this.pending) {
        body.set(chunk, offset);
        offset += chunk.length;
      }
      this.pending = [];
      this.pendingBytes = 0;
      this.uploading = true;
      try {
        const res = await fetch(`/api/ai/voice/session/${this.id}/audio`, {
          method: "POST",
          headers: { "Content-Type": "application/octet-stream" },
          body: new Uint8Array(body.buffer),
        });
        if (res.status === 409) {
          // The server ended the session (too long, idle, daily budget): stop uploading.
          const info = (await res.json().catch(() => null)) as { error?: string; reason?: string } | null;
          this.ending = true;
          if (info?.reason === "over-budget" || info?.reason === "too-long") {
            this.finish(() => this.handlers.onError(info.error ?? "Voice input stopped."));
          }
        }
      } catch {
        /* a dropped chunk only loses a fraction of a second */
      } finally {
        this.uploading = false;
      }
      void this.flush();
      return;
    }
    if (this.ending && this.pendingBytes === 0 && !this.ended) {
      this.ended = true;
      await fetch(`/api/ai/voice/session/${this.id}/end`, { method: "POST" }).catch(() => {});
    }
  }
}
