import { describe, expect, it } from "vitest";
import { getSystemPrompt } from "./system";
import { SIGNED_IN_ONLY_TOOLS } from "../tools/audience";

const authed = getSystemPrompt(true, null);
const guest = getSystemPrompt(false, null);

describe("system prompt", () => {
  it("stays small: it is resent on every model call of a turn", () => {
    // Dec 2026: 19.0k (guest) / 23.5k (signed-in) chars → ~5.2k / ~6.3k.
    expect(guest.length).toBeLessThan(6500);
    expect(authed.length).toBeLessThan(8000);
  });

  it("never names a personal tool, forMe or the [TUNE] tag to a guest (they aren't bound)", () => {
    for (const n of SIGNED_IN_ONLY_TOOLS) expect(guest).not.toContain(n);
    expect(guest).not.toContain("forMe");
    expect(guest).not.toContain("[TUNE");
  });

  it("routes the signed-in intents and teaches the [TUNE] contract", () => {
    expect(authed).toMatch(/what should I watch[\s\S]*recommend_for_me/i);
    expect(authed).toMatch(/shorter[\s\S]*darker[\s\S]*steer_recs/i);
    expect(authed).toMatch(/would I like[\s\S]*explain_title_fit/i);
    expect(authed).toMatch(/and I[\s\S]*compare_taste/i);
    expect(authed).toMatch(/exactly ONE \[TUNE/i);
    expect(authed).toMatch(/never label the person/i);
  });

  it("asks for a tag on every recommended title and for plain text", () => {
    for (const p of [guest, authed]) {
      expect(p).toMatch(/EVERY title you recommend gets its own tag/);
      expect(p).toMatch(/no markdown/i);
      expect(p).toMatch(/never tv/);
    }
  });

  it("carries the current page so 'this' needs no tool call", () => {
    const p = getSystemPrompt(false, { currentTime: "2026-12-18T21:00:00Z", region: "US", timezone: "UTC" }, {
      path: "/movie/27205/inception",
      mediaType: "movie",
      itemId: 27205,
      itemTitle: "Inception",
    });
    expect(p).toContain('Current page: Viewing "Inception" — movie id 27205');
    expect(p).toContain("Region: US");
    expect(p.indexOf("# Current context")).toBeGreaterThan(p.indexOf("# Examples"));
  });

  it("maps every site surface the tools can open", () => {
    for (const s of ["Spotlight", "Browse", "Topics", "Discussions", "Library", "Diary", "Stats", "/u/{username}"]) {
      expect(authed).toContain(s);
    }
  });
});
