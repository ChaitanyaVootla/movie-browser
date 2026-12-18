/**
 * Live speech-to-text sessions for Cue's voice chat: one session per spoken
 * question. The browser POSTs small PCM chunks as it records; we feed them to
 * one Amazon Transcribe stream and fan its partial and final text out to the
 * browser over SSE, so words appear while the visitor is still talking.
 *
 * Why through our server and not a presigned Transcribe websocket in the
 * browser: a presigned URL can stream for hours with nothing on our side able
 * to stop it. Here every second of audio passes `push()`, so the per-session
 * cap, idle timeout and site-wide daily budget are enforced as it streams.
 *
 * In memory on `globalThis` (one PM2 process; route modules can be separate
 * instances). Sessions are short (≤ MAX_SESSION_MS) and swept after.
 */
import {
  StartStreamTranscriptionCommand,
  TranscribeStreamingClient,
  type AudioStream,
} from "@aws-sdk/client-transcribe-streaming";
import { randomUUID } from "node:crypto";
import { STT_BYTES_PER_SECOND, STT_SAMPLE_RATE, type SttLanguage } from "@/lib/ai/stt-language";
import { trackAPICall } from "@/lib/analytics/track";
import { transcribeBilledSeconds } from "@/lib/model-pricing";
import { DailyCharBudget } from "./tts";

export type SttEvent =
  | { type: "partial"; text: string }
  | { type: "final"; text: string }
  | { type: "done"; text: string; seconds: number }
  | { type: "error"; message: string };

/** Longest single turn: audio beyond this ends the session. */
export const MAX_SESSION_AUDIO_SECONDS = 60;
/** Wall-clock ceiling for a session, whatever the audio says. */
const MAX_SESSION_MS = 90_000;
/** No audio for this long ends the session (tab closed, network gone). */
const IDLE_MS = 8_000;
/** Finished sessions linger this long so a late SSE subscriber still gets `done`. */
const LINGER_MS = 30_000;
const MAX_SESSIONS = 200;
const CHUNK_BYTES = 8 * 1024;

/** Site-wide ceiling: 2 hours of audio a day ≈ $1.20 at $0.01/min. */
export const STT_DAILY_SECONDS_BUDGET = Number(process.env.STT_DAILY_SECONDS_BUDGET ?? 7_200);

type Listener = (event: SttEvent) => void;

class AudioQueue {
  private items: Uint8Array[] = [];
  private waiter: (() => void) | null = null;
  private closed = false;

  push(chunk: Uint8Array): void {
    if (this.closed) return;
    this.items.push(chunk);
    this.waiter?.();
  }

  close(): void {
    this.closed = true;
    this.waiter?.();
  }

  async *stream(): AsyncGenerator<AudioStream> {
    while (true) {
      const next = this.items.shift();
      if (next) {
        for (let i = 0; i < next.length; i += CHUNK_BYTES) {
          yield { AudioEvent: { AudioChunk: next.subarray(i, i + CHUNK_BYTES) } };
        }
        continue;
      }
      if (this.closed) return;
      await new Promise<void>((resolve) => {
        this.waiter = () => {
          this.waiter = null;
          resolve();
        };
      });
    }
  }
}

export interface SttSession {
  id: string;
  owner: string;
  bytes: number;
  done: boolean;
  log: SttEvent[];
}

interface SessionState extends SttSession {
  language: SttLanguage;
  queue: AudioQueue;
  listeners: Set<Listener>;
  finals: string[];
  startedAt: number;
  lastAudioAt: number;
  timer: ReturnType<typeof setInterval> | null;
}

interface Registry {
  sessions: Map<string, SessionState>;
  budget: DailyCharBudget;
  client: TranscribeStreamingClient | null;
}

const REGISTRY_KEY = Symbol.for("movie-browser.stt-sessions");

function registry(): Registry {
  const g = globalThis as Record<symbol, unknown>;
  const existing = g[REGISTRY_KEY] as Registry | undefined;
  if (existing) return existing;
  const created: Registry = {
    sessions: new Map(),
    budget: new DailyCharBudget(STT_DAILY_SECONDS_BUDGET * STT_BYTES_PER_SECOND),
    client: null,
  };
  g[REGISTRY_KEY] = created;
  return created;
}

function client(): TranscribeStreamingClient {
  const reg = registry();
  if (reg.client) return reg.client;
  const credentials =
    process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY
      ? { accessKeyId: process.env.AWS_ACCESS_KEY_ID, secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY }
      : undefined;
  reg.client = new TranscribeStreamingClient({ region: "ap-south-1", ...(credentials && { credentials }) });
  return reg.client;
}

function emit(session: SessionState, event: SttEvent): void {
  session.log.push(event);
  if (session.log.length > 400) session.log.splice(0, session.log.length - 400);
  for (const listener of session.listeners) listener(event);
}

function finish(session: SessionState, event: SttEvent): void {
  if (session.done) return;
  session.done = true;
  session.queue.close();
  if (session.timer) clearInterval(session.timer);
  session.timer = null;
  recordUsage(session, event);
  emit(session, event);
  setTimeout(() => registry().sessions.delete(session.id), LINGER_MS).unref?.();
}

/**
 * One ClickHouse `api_calls` row per session that consumed audio, however it
 * ended (`done`, or `error` after a timeout/cancel/Transcribe failure: audio
 * already streamed is billed either way). `tokens` = billed seconds (whole
 * seconds, 15 s minimum per request), `response_size` = audio bytes received,
 * `session_id` = `u:<userId>` for signed-in owners and empty for guests (the
 * owner key of a guest is an IP, which stays out of analytics). The transcript
 * is never recorded. Fire-and-forget: analytics must not break a session.
 */
function recordUsage(session: SessionState, event: SttEvent): void {
  try {
    if (session.bytes <= 0) return;
    const audioSeconds = session.bytes / STT_BYTES_PER_SECOND;
    trackAPICall({
      service: "stt",
      endpoint: `transcribe:streaming:${session.language}`,
      method: "STREAM",
      requestId: session.id,
      sessionId: session.owner.startsWith("u:") ? session.owner : "",
      statusCode: event.type === "error" ? 500 : 200,
      durationMs: Date.now() - session.startedAt,
      responseSize: session.bytes,
      tokens: transcribeBilledSeconds(audioSeconds),
      errorType: event.type === "error" ? "transcribe" : null,
    });
  } catch {
    // Analytics never breaks voice chat.
  }
}

/** Close the audio; Transcribe then sends its last finals and the session ends with `done`. */
export function endSession(session: SttSession): void {
  const state = registry().sessions.get(session.id);
  state?.queue.close();
}

export type StartResult = { ok: true; session: SttSession } | { ok: false; status: number; error: string };

/** Open a Transcribe stream for one spoken question. `run` is injectable for tests. */
export function startSession(
  owner: string,
  language: SttLanguage,
  run: (session: SessionState) => Promise<void> = runTranscribe
): StartResult {
  const reg = registry();
  if (reg.sessions.size >= MAX_SESSIONS) {
    return { ok: false, status: 503, error: "Voice chat is busy right now. Try again in a minute." };
  }
  const now = Date.now();
  const session: SessionState = {
    id: randomUUID(),
    owner,
    language,
    bytes: 0,
    done: false,
    log: [],
    queue: new AudioQueue(),
    listeners: new Set(),
    finals: [],
    startedAt: now,
    lastAudioAt: now,
    timer: null,
  };
  reg.sessions.set(session.id, session);
  session.timer = setInterval(() => {
    const t = Date.now();
    if (t - session.startedAt > MAX_SESSION_MS || t - session.lastAudioAt > IDLE_MS) session.queue.close();
  }, 1_000);
  session.timer.unref?.();
  run(session).catch((error: unknown) => {
    finish(session, { type: "error", message: error instanceof Error ? error.message : String(error) });
  });
  return { ok: true, session };
}

async function runTranscribe(session: SessionState): Promise<void> {
  const res = await client().send(
    new StartStreamTranscriptionCommand({
      LanguageCode: session.language,
      MediaEncoding: "pcm",
      MediaSampleRateHertz: STT_SAMPLE_RATE,
      EnablePartialResultsStabilization: true,
      PartialResultsStability: "medium",
      AudioStream: session.queue.stream(),
    })
  );
  for await (const event of res.TranscriptResultStream ?? []) {
    for (const result of event.TranscriptEvent?.Transcript?.Results ?? []) {
      const text = result.Alternatives?.[0]?.Transcript?.trim() ?? "";
      if (!text) continue;
      if (result.IsPartial) {
        emit(session, { type: "partial", text: [...session.finals, text].join(" ") });
      } else {
        session.finals.push(text);
        emit(session, { type: "final", text: session.finals.join(" ") });
      }
    }
  }
  finish(session, { type: "done", text: session.finals.join(" "), seconds: session.bytes / STT_BYTES_PER_SECOND });
}

/** The session if `owner` opened it (someone else's id reads as missing). */
export function getSession(id: string, owner: string): SttSession | null {
  const session = registry().sessions.get(id);
  return session && session.owner === owner ? session : null;
}

export type PushResult = "ok" | "ended" | "over-budget" | "too-long";

/** Feed recorded PCM into the session's stream, enforcing the caps. */
export function pushAudio(session: SttSession, pcm: Uint8Array): PushResult {
  const state = registry().sessions.get(session.id);
  if (!state || state.done) return "ended";
  if (state.bytes + pcm.byteLength > MAX_SESSION_AUDIO_SECONDS * STT_BYTES_PER_SECOND) {
    state.queue.close();
    return "too-long";
  }
  if (!registry().budget.tryReserve(pcm.byteLength)) {
    state.queue.close();
    return "over-budget";
  }
  state.bytes += pcm.byteLength;
  state.lastAudioAt = Date.now();
  state.queue.push(pcm);
  return "ok";
}

/** Replay what happened so far, then follow live. Returns an unsubscribe. */
export function subscribe(session: SttSession, listener: Listener): () => void {
  const state = registry().sessions.get(session.id);
  if (!state) return () => {};
  for (const event of state.log) listener(event);
  if (state.done) return () => {};
  state.listeners.add(listener);
  return () => state.listeners.delete(listener);
}

/** Test hook: drop all sessions. */
export function resetSttSessionsForTest(): void {
  const reg = registry();
  for (const s of reg.sessions.values()) if (s.timer) clearInterval(s.timer);
  reg.sessions.clear();
  reg.budget = new DailyCharBudget(STT_DAILY_SECONDS_BUDGET * STT_BYTES_PER_SECOND);
}

/** Test hook: drive a session without AWS. */
export const testing = { emit, finish };
