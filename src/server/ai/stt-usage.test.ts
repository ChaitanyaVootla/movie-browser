/**
 * Transcribe usage rows for the admin spend views: one `api_calls` row per voice
 * session that consumed audio, whichever way it ended, carrying billed seconds
 * and never the transcript or a guest's IP.
 */
import { describe, it, expect, beforeEach, vi } from "vitest";

const trackAPICall = vi.fn();
vi.mock("@/lib/analytics/track", () => ({ trackAPICall: (o: unknown) => trackAPICall(o) }));

import { pushAudio, resetSttSessionsForTest, startSession, testing } from "./stt-sessions";
import { STT_BYTES_PER_SECOND } from "@/lib/ai/stt-language";

const idle = () => new Promise<void>(() => {});

function open(owner: string) {
  const started = startSession(owner, "en-IN", idle);
  if (!started.ok) throw new Error("session did not start");
  return started.session;
}

beforeEach(() => {
  resetSttSessionsForTest();
  trackAPICall.mockReset();
});

describe("stt usage tracking", () => {
  it("records billed seconds (15 s minimum) for a finished session, never the text", () => {
    const s = open("u:42");
    pushAudio(s, new Uint8Array(STT_BYTES_PER_SECOND * 3));
    testing.finish(s as never, { type: "done", text: "a secret question", seconds: 3 });

    expect(trackAPICall).toHaveBeenCalledTimes(1);
    const row = trackAPICall.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(row).toMatchObject({
      service: "stt",
      endpoint: "transcribe:streaming:en-IN",
      statusCode: 200,
      tokens: 15,
      responseSize: STT_BYTES_PER_SECOND * 3,
      sessionId: "u:42",
      requestId: s.id,
    });
    expect(JSON.stringify(row)).not.toContain("secret");
  });

  it("rounds past the minimum up to whole seconds", () => {
    const s = open("u:7");
    pushAudio(s, new Uint8Array(Math.round(STT_BYTES_PER_SECOND * 20.2)));
    testing.finish(s as never, { type: "done", text: "", seconds: 20.2 });
    expect(trackAPICall.mock.calls[0]?.[0]).toMatchObject({ tokens: 21 });
  });

  it("still records audio consumed by a session that ended in an error", () => {
    const s = open("u:1");
    pushAudio(s, new Uint8Array(STT_BYTES_PER_SECOND * 2));
    testing.finish(s as never, { type: "error", message: "timeout" });
    expect(trackAPICall.mock.calls[0]?.[0]).toMatchObject({
      statusCode: 500,
      errorType: "transcribe",
      tokens: 15,
    });
  });

  it("keeps a guest's IP owner key out of analytics", () => {
    const s = open("ip:203.0.113.9");
    pushAudio(s, new Uint8Array(STT_BYTES_PER_SECOND));
    testing.finish(s as never, { type: "done", text: "", seconds: 1 });
    const row = trackAPICall.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(row.sessionId).toBe("");
    expect(JSON.stringify(row)).not.toContain("203.0.113.9");
  });

  it("records nothing for a session that never received audio, and only once per session", () => {
    const empty = open("u:3");
    testing.finish(empty as never, { type: "done", text: "", seconds: 0 });
    expect(trackAPICall).not.toHaveBeenCalled();

    const s = open("u:3");
    pushAudio(s, new Uint8Array(STT_BYTES_PER_SECOND));
    testing.finish(s as never, { type: "done", text: "", seconds: 1 });
    testing.finish(s as never, { type: "error", message: "late" });
    expect(trackAPICall).toHaveBeenCalledTimes(1);
  });
});
