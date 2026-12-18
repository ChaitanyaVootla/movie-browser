/**
 * GET /api/ai/voice/session/[id] — Server-Sent Events with the live text of a
 * voice session: `partial` while the visitor talks, `final` per finished
 * phrase, then `done` (or `error`). Replays earlier events on connect.
 */
import { NextResponse } from "next/server";
import { getSession, subscribe, type SttEvent } from "@/server/ai/stt-sessions";
import { voiceOwner } from "@/server/ai/voice-owner";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const owner = await voiceOwner();
  const session = getSession(id, owner.key);
  if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });

  const encoder = new TextEncoder();
  let unsubscribe: () => void = () => {};
  const stream = new ReadableStream({
    start(controller) {
      let closed = false;
      const close = () => {
        if (closed) return;
        closed = true;
        unsubscribe();
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };
      const send = (event: SttEvent) => {
        if (closed) return;
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        if (event.type === "done" || event.type === "error") close();
      };
      unsubscribe = subscribe(session, send);
      request.signal.addEventListener("abort", close);
    },
    cancel() {
      unsubscribe();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
