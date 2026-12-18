/**
 * POST /api/ai/voice/session/[id]/audio — the next PCM chunk (16 kHz mono
 * s16le) of a live voice session. 204 when accepted; 409 once the session has
 * ended (too long, over the daily budget, idle, or finished).
 */
import { NextResponse } from "next/server";
import { getSession, pushAudio } from "@/server/ai/stt-sessions";
import { voiceOwner } from "@/server/ai/voice-owner";
import { STT_BYTES_PER_SECOND } from "@/lib/ai/stt-language";

export const runtime = "nodejs";

/** One POST carries at most this much audio (the client sends ~0.25-1 s). */
const MAX_CHUNK_BYTES = 5 * STT_BYTES_PER_SECOND;

const MESSAGES = {
  ended: "This voice question already ended.",
  "too-long": "That was too long. Keep questions under a minute.",
  "over-budget": "Voice input is off for today. Type your question instead.",
} as const;

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_CHUNK_BYTES) return NextResponse.json({ error: "Chunk too large" }, { status: 413 });
  const owner = await voiceOwner();
  const session = getSession(id, owner.key);
  if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });
  const pcm = new Uint8Array(await request.arrayBuffer());
  if (pcm.byteLength > MAX_CHUNK_BYTES) return NextResponse.json({ error: "Chunk too large" }, { status: 413 });
  if (pcm.byteLength === 0) return new Response(null, { status: 204 });
  const result = pushAudio(session, pcm);
  if (result === "ok") return new Response(null, { status: 204 });
  return NextResponse.json({ error: MESSAGES[result], reason: result }, { status: 409 });
}
