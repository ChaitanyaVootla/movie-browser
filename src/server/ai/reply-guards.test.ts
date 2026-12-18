import { describe, expect, it } from "vitest";
import { dropUnverifiedIds, idsFromToolResults, stripLeakedReasoning } from "./reply-guards";

describe("stripLeakedReasoning", () => {
  it("removes planning Kimi wrote as reply text (seen Dec 18 2026)", () => {
    const leaked = [
      "The user is asking where to stream Inception. I already have the streaming info from the previous get_details call. Let me check what was returned.",
      'From the previous call:\n- flatrate: []\n- rent: ["Amazon Video","Apple TV Store"]\n- buy: []',
      "So it's not on any subscription streaming services - only available to rent. I should give them that info clearly. Bad news: it's not on any subscription services right now.",
      "Amazon Video, Apple TV, YouTube: pick your poison.",
      "[WATCH:movie:27205]",
    ].join("\n\n");
    const out = stripLeakedReasoning(leaked);
    expect(out).not.toMatch(/the user|previous call|flatrate|I should give/i);
    expect(out).toContain("Bad news: it's not on any subscription services right now.");
    expect(out).toContain("[WATCH:movie:27205]");
  });

  it("leaves a normal reply alone", () => {
    const reply = "I should warn you: this one is bleak.\n\nLet me be clear, it's a masterpiece. [MOVIE:550:Fight Club|Chaos]";
    expect(stripLeakedReasoning(reply)).toBe(reply);
  });

  it("never empties a reply", () => {
    expect(stripLeakedReasoning("The user wants a pick.")).toBe("The user wants a pick.");
  });
});

describe("dropUnverifiedIds", () => {
  const known = idsFromToolResults(['{"id":64690,"title":"Drive","year":2011}'], 27205);

  it("keeps ids a tool returned or the current page has", () => {
    const t = "[MOVIE:64690:Drive|Neon] [RATINGS:movie:27205] [WATCH:movie:64690]";
    expect(dropUnverifiedIds(t, known)).toBe(t);
  });

  it("turns an id from memory into a title lookup, and drops chips that need it", () => {
    const out = dropUnverifiedIds("Wreck yourself. [MOVIE:152532:Prisoners|Dread] [RATINGS:movie:152532] [PERSON:999999:Hugh Jackman] [SERIES:1:Dark|Time]", known);
    expect(out).toBe("Wreck yourself. [MOVIE::Prisoners|Dread] [PERSON::Hugh Jackman] [SERIES::Dark|Time]");
  });

  it("normalizes a [TV:…] card with an unknown id to SERIES", () => {
    expect(dropUnverifiedIds("[TV:42:Lost|Island]", new Set())).toBe("[SERIES::Lost|Island]");
  });
});

describe("tidyTags", () => {
  it("drops an exact repeat of a tag", async () => {
    const { tidyTags } = await import("./reply-guards");
    expect(tidyTags("Rent it.\n\n[WATCH:movie:27205]\n\n[WATCH:movie:27205]")).toBe("Rent it.\n\n[WATCH:movie:27205]\n\n");
  });

  it("drops the year hint from a card that has an id, not from a lookup tag", async () => {
    const { tidyTags } = await import("./reply-guards");
    expect(tidyTags("[MOVIE:218:The Terminator (1984)|Iconic] [MOVIE::Whiplash (2014)|Tempo]")).toBe(
      "[MOVIE:218:The Terminator|Iconic] [MOVIE::Whiplash (2014)|Tempo]"
    );
  });
});
