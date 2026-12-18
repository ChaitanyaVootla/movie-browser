import { describe, it, expect, beforeEach } from "vitest";
import {
  MAX_SESSION_AUDIO_SECONDS,
  getSession,
  pushAudio,
  resetSttSessionsForTest,
  startSession,
  subscribe,
  testing,
  type SttEvent,
} from "./stt-sessions";
import { STT_BYTES_PER_SECOND } from "@/lib/ai/stt-language";

// No AWS: the injected run just keeps the session open.
const idle = () => new Promise<void>(() => {});

function open(owner = "ip:1.2.3.4") {
  const started = startSession(owner, "en-IN", idle);
  if (!started.ok) throw new Error("session did not start");
  return started.session;
}

beforeEach(() => resetSttSessionsForTest());

describe("stt sessions", () => {
  it("only the owner can reach a session", () => {
    const s = open("u:42");
    expect(getSession(s.id, "u:42")?.id).toBe(s.id);
    expect(getSession(s.id, "ip:9.9.9.9")).toBeNull();
  });

  it("caps audio per question and refuses audio after the session ends", () => {
    const s = open();
    const second = new Uint8Array(STT_BYTES_PER_SECOND);
    for (let i = 0; i < MAX_SESSION_AUDIO_SECONDS; i++) expect(pushAudio(s, second)).toBe("ok");
    expect(pushAudio(s, second)).toBe("too-long");
    const done = open();
    testing.finish(done as never, { type: "done", text: "hi", seconds: 1 });
    expect(pushAudio(done, second)).toBe("ended");
  });

  it("replays earlier text to a late subscriber, then follows live", () => {
    const s = open();
    testing.emit(s as never, { type: "partial", text: "a dark" });
    const seen: SttEvent[] = [];
    subscribe(s, (e) => seen.push(e));
    testing.emit(s as never, { type: "final", text: "a dark thriller" });
    testing.finish(s as never, { type: "done", text: "a dark thriller", seconds: 2 });
    expect(seen.map((e) => e.type)).toEqual(["partial", "final", "done"]);
  });
});
