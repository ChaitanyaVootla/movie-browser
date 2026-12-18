/**
 * POST /api/ai/voice/session?lang=<browser locale> — open a live transcription
 * session for one spoken question (`server/ai/stt-sessions.ts`). Returns `{ id }`.
 * Then: GET `[id]` (SSE text events), POST `[id]/audio` (PCM chunks), POST `[id]/end`.
 */
import { NextRequest, NextResponse } from "next/server";
import { checkTranscribeRateLimit } from "@/server/ai/chat-rate-limit";
import { startSession } from "@/server/ai/stt-sessions";
import { voiceOwner } from "@/server/ai/voice-owner";
import { CROSS_SITE_ERROR, isSameSiteRequest } from "@/server/ai/request-origin";
import { sttLanguageFor } from "@/lib/ai/stt-language";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function POST(request: NextRequest) {
  if (!isSameSiteRequest(request.headers)) {
    return NextResponse.json({ error: CROSS_SITE_ERROR }, { status: 403, headers: NO_STORE });
  }
  const owner = await voiceOwner();
  const limit = checkTranscribeRateLimit({ userId: owner.userId, ip: owner.ip });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many voice questions in a row. Type this one, or try again in a bit." },
      { status: 429, headers: { ...NO_STORE, "Retry-After": String(limit.retryAfterSeconds ?? 60) } }
    );
  }
  const started = startSession(owner.key, sttLanguageFor(request.nextUrl.searchParams.get("lang")));
  if (!started.ok) return NextResponse.json({ error: started.error }, { status: started.status, headers: NO_STORE });
  return NextResponse.json({ id: started.session.id }, { headers: NO_STORE });
}
