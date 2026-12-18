import { describe, it, expect } from "vitest";
import { toChatText } from "./parse-media-tags";
import { toSpokenText } from "./spoken-text";

describe("toSpokenText", () => {
  it("says titles and names instead of dropping their tags", () => {
    const reply = "Try [MOVIE:157336:Interstellar|2014] or [SERIES:1396:Breaking Bad], both with [PERSON:6193:Matthew McConaughey]-level intensity.";
    expect(toSpokenText(reply)).toBe(
      "Try Interstellar or Breaking Bad, both with Matthew McConaughey-level intensity."
    );
  });

  it("does not read poster-card tags that sit after the last sentence or on their own line", () => {
    expect(toSpokenText("Gorgeous and funny. Worth it. [MOVIE:277834:Moana|2016]")).toBe("Gorgeous and funny. Worth it.");
    expect(toSpokenText("Three picks for tonight:\n[MOVIE:1:Heat] [MOVIE:2:Ronin]\nAll tense.")).toBe(
      "Three picks for tonight: All tense."
    );
  });

  it("never says a name the chat text does not show (a person chip after a finished sentence)", () => {
    // Real reply, Dec 18 2026: the voice said "…we need. Dwayne Johnson. Want to…".
    const reply =
      'Dwayne "The Rock" Johnson voices Maui.\n\nHis essentials: Jumanji, Red One. Exactly the energy we need. [PERSON:18918:Dwayne Johnson]\n\nWant to go deeper on any of these?';
    const spoken = toSpokenText(reply);
    expect(spoken).toBe(
      'Dwayne "The Rock" Johnson voices Maui. His essentials: Jumanji, Red One. Exactly the energy we need. Want to go deeper on any of these?'
    );
    // Every word spoken is on screen.
    const shown = toChatText(reply).replace(/\s+/g, " ");
    for (const word of spoken.split(/\s+/)) expect(shown).toContain(word.replace(/[.,?!]$/, ""));
  });

  it("does not repeat a title already written next to its tag", () => {
    expect(toSpokenText("Watch **Moana** [MOVIE:277834:Moana] tonight.")).toBe("Watch Moana tonight.");
  });

  it("drops chips that have no spoken form", () => {
    const reply = "It holds up. [RATINGS:movie:157336] [WATCH:movie:157336] [SOURCE:https://x.example|Review]";
    expect(toSpokenText(reply)).toBe("It holds up.");
  });

  it("flattens markdown and emoji", () => {
    expect(toSpokenText("**Short answer:** yes 🍿\n\n- Great score\n- Big ideas")).toBe(
      "Short answer: yes. Great score. Big ideas"
    );
  });

  it("returns nothing for a reply that is only cards", () => {
    expect(toSpokenText("[MOVIE:1:  ] [RATINGS:movie:1]")).toBe("");
  });

  it("cuts a long reply at a sentence end", () => {
    const long = "First point here. ".repeat(60);
    const out = toSpokenText(long, 100);
    expect(out.length).toBeLessThanOrEqual(100);
    expect(out.endsWith(".")).toBe(true);
  });
});
