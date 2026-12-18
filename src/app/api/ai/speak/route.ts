/**
 * POST /api/ai/speak — Cue's reply as robot-voice MP3 (Amazon Polly standard).
 *
 * Called by the chat only after the visitor talked to Cue or turned voice
 * replies on (components/features/ai/voice). Never cached (`no-store`), POST
 * only, so crawlers and the CDN never touch it.
 *
 * Cost guards, in order: text capped at TTS_MAX_CHARS, per-visitor limits in
 * their own buckets (`checkSpeakRateLimit`), and a site-wide daily character
 * budget (`TTS_DAILY_CHAR_BUDGET`, $1.20/day at list price). Every call is
 * recorded in ClickHouse `api_calls` (service `tts`, tokens = characters,
 * endpoint `polly:<engine>:<preset>`; only status 200 rows are billed).
 */
import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { z } from "zod";
import { getUserIdForDb } from "@/lib/user-id";
import { checkSpeakRateLimit, getClientIp } from "@/server/ai/chat-rate-limit";
import { CROSS_SITE_ERROR, isSameSiteRequest } from "@/server/ai/request-origin";
import {
  DailyCharBudget,
  TTS_DAILY_CHAR_BUDGET,
  TTS_MAX_CHARS,
  synthesizeRobotSpeech,
} from "@/server/ai/tts";
import { trackAPICall } from "@/lib/analytics/track";
import { VOICE_PRESET_IDS, getVoicePreset } from "@/lib/ai/voice-presets";
import { apiLogger } from "@/lib/logger";

export const runtime = "nodejs";
export const maxDuration = 20;

const SpeakSchema = z.object({
  text: z.string().trim().min(1).max(TTS_MAX_CHARS),
  /** A VOICE_PRESETS id; anything else is a 400. Omitted = the default voice. */
  voice: z.enum(VOICE_PRESET_IDS).optional(),
});

const BUDGET_KEY = Symbol.for("movie-browser.tts-daily-budget");

function dailyBudget(): DailyCharBudget {
  const g = globalThis as Record<symbol, unknown>;
  const existing = g[BUDGET_KEY];
  if (existing instanceof DailyCharBudget) return existing;
  const created = new DailyCharBudget(TTS_DAILY_CHAR_BUDGET);
  g[BUDGET_KEY] = created;
  return created;
}

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function POST(request: NextRequest) {
  if (!isSameSiteRequest(request.headers)) {
    return NextResponse.json({ error: CROSS_SITE_ERROR }, { status: 403, headers: NO_STORE });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Send JSON with a text field." }, { status: 400, headers: NO_STORE });
  }
  const parsed = SpeakSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request", details: parsed.error.issues },
      { status: 400, headers: NO_STORE }
    );
  }
  const { text, voice } = parsed.data;
  const preset = getVoicePreset(voice);
  // Neural costs 4x standard per character; count it that way against the cap.
  const billedChars = preset.engine === "neural" ? text.length * 4 : text.length;

  const userId = (await getUserIdForDb())?.toString() ?? null;
  const limit = checkSpeakRateLimit({ userId, ip: getClientIp(await headers()) });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Cue needs a short break from talking. Replies still show as text." },
      { status: 429, headers: { ...NO_STORE, "Retry-After": String(limit.retryAfterSeconds ?? 60) } }
    );
  }
  if (!dailyBudget().tryReserve(billedChars)) {
    apiLogger.warn({ route: "/api/ai/speak", event: "tts_daily_budget_reached" });
    return NextResponse.json(
      { error: "Cue's voice is off for today. Replies still show as text." },
      { status: 503, headers: NO_STORE }
    );
  }

  const started = Date.now();
  // Who spent it, for the admin spend views: the signed-in user, never an IP.
  const usageOwner = userId ? `u:${userId}` : "";
  try {
    const audio = await synthesizeRobotSpeech(text, preset.id);
    trackAPICall({
      service: "tts",
      endpoint: `polly:${preset.engine}:${preset.id}`,
      method: "POST",
      statusCode: 200,
      durationMs: Date.now() - started,
      // Billed characters (the cost queries price them by the engine in
      // `endpoint`). NOT quota_cost: that column is UInt8 and a reply is up
      // to TTS_MAX_CHARS long.
      tokens: text.length,
      sessionId: usageOwner,
      responseSize: audio.byteLength,
    });
    return new Response(new Uint8Array(audio), {
      status: 200,
      headers: { ...NO_STORE, "Content-Type": "audio/mpeg", "Content-Length": String(audio.byteLength) },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    apiLogger.error({ route: "/api/ai/speak", event: "tts_failed", error: message });
    trackAPICall({
      service: "tts",
      endpoint: `polly:${preset.engine}:${preset.id}`,
      method: "POST",
      statusCode: 502,
      durationMs: Date.now() - started,
      sessionId: usageOwner,
      errorType: "polly",
      errorMessage: message.slice(0, 200),
    });
    return NextResponse.json(
      { error: "Cue couldn't speak that reply. It's still shown as text." },
      { status: 502, headers: NO_STORE }
    );
  }
}
