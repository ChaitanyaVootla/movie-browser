/**
 * POST /api/ai/voice/session/[id]/end — the visitor stopped talking. Closes the
 * audio; the SSE stream then gets Transcribe's last text and `done`.
 */
import { NextResponse } from "next/server";
import { endSession, getSession } from "@/server/ai/stt-sessions";
import { voiceOwner } from "@/server/ai/voice-owner";

export const runtime = "nodejs";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const owner = await voiceOwner();
  const session = getSession(id, owner.key);
  if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });
  endSession(session);
  return new Response(null, { status: 204 });
}
