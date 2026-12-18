import { describe, it, expect } from "vitest";
import { buildRobotSsml, DailyCharBudget, TTS_MAX_CHARS } from "./tts";
import { getVoicePreset } from "@/lib/ai/voice-presets";

describe("buildRobotSsml", () => {
  it("wraps the text in the default voice's effect", () => {
    const ssml = buildRobotSsml("Hello there.");
    expect(ssml.startsWith("<speak>")).toBe(true);
    expect(ssml).toContain('vocal-tract-length="-8%"');
    expect(ssml).toContain(">Hello there.<");
  });

  it("neural and plain presets carry no pitch or vocal-tract markup", () => {
    expect(buildRobotSsml("Hi.", getVoicePreset("neural"))).toBe("<speak>Hi.</speak>");
    expect(buildRobotSsml("Hi.", getVoicePreset("droid"))).toContain('pitch="x-low"');
  });

  it("escapes anything that could break or inject SSML", () => {
    const ssml = buildRobotSsml(`Tom & Jerry <break time="10s"/> "quoted" it's`);
    expect(ssml).not.toContain("<break");
    expect(ssml).toContain("Tom &amp; Jerry &lt;break time=&quot;10s&quot;/&gt; &quot;quoted&quot; it&apos;s");
  });

  it("never sends more than the character cap", () => {
    const ssml = buildRobotSsml("z".repeat(TTS_MAX_CHARS + 500));
    const spoken = ssml.replace(/<[^>]+>/g, "");
    expect(spoken.length).toBe(TTS_MAX_CHARS);
  });
});

describe("DailyCharBudget", () => {
  it("refuses past the day's limit and resets the next UTC day", () => {
    const budget = new DailyCharBudget(1000);
    const day1 = new Date("2026-12-18T10:00:00Z");
    expect(budget.tryReserve(600, day1)).toBe(true);
    expect(budget.tryReserve(500, day1)).toBe(false);
    expect(budget.tryReserve(400, day1)).toBe(true);
    expect(budget.tryReserve(1, new Date("2026-12-18T23:59:00Z"))).toBe(false);
    expect(budget.tryReserve(900, new Date("2026-12-19T00:01:00Z"))).toBe(true);
  });
});
