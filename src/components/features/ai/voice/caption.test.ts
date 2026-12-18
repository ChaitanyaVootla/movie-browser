import { describe, expect, it } from "vitest";
import { sentenceAt, splitSentences } from "./caption";

describe("splitSentences", () => {
  it("splits at sentence ends and keeps the punctuation", () => {
    expect(
      splitSentences("Raya and the Last Dragon is the obvious sibling. It has the same heart! Want another one?")
    ).toEqual(["Raya and the Last Dragon is the obvious sibling.", "It has the same heart! Want another one?"]);
  });

  it("merges short pieces into the next one", () => {
    expect(splitSentences("Yes. Heat is the one you want tonight, trust me.")).toEqual([
      "Yes. Heat is the one you want tonight, trust me.",
    ]);
  });

  it("merges a short last piece into the previous one", () => {
    expect(splitSentences("Prisoners is a slow-burn thriller with a great cast. Enjoy!")).toEqual([
      "Prisoners is a slow-burn thriller with a great cast. Enjoy!",
    ]);
  });

  it("does not split inside numbers or abbreviations without a space after the dot", () => {
    expect(splitSentences("It scores 8.1 on IMDb and runs 2h 33m, which is long but worth it.")).toHaveLength(1);
  });

  it("keeps closing quotes with their sentence", () => {
    expect(splitSentences('The robot says "I\'ll be back." Then the sequel happened, years later.')).toEqual([
      'The robot says "I\'ll be back."',
      "Then the sequel happened, years later.",
    ]);
  });

  it("caps a long piece near the limit, at a comma when there is one", () => {
    const long =
      "If you liked the music, the ocean, the island adventure and the grandmother, try Lilo and Stitch, which shares a lot of that warmth and humour and adds a dog-like alien to the mix";
    const pieces = splitSentences(long, 80);
    expect(pieces.length).toBeGreaterThan(1);
    for (const p of pieces) expect(p.length).toBeLessThanOrEqual(81);
    expect(pieces.join(" ")).toBe(long);
    expect(pieces[0].endsWith(",")).toBe(true);
  });

  it("prefers a colon or dash to a bare space when cutting", () => {
    const pieces = splitSentences(
      "Perfect! Here are some hilarious animated shorts that pack a punch in under ten minutes: Paperman is peak Pixar charm",
      100
    );
    expect(pieces[0].endsWith("minutes:")).toBe(true);
  });

  it("returns nothing for empty text", () => {
    expect(splitSentences("   ")).toEqual([]);
  });
});

describe("sentenceAt", () => {
  const pieces = ["a".repeat(30), "b".repeat(60), "c".repeat(10)];

  it("maps progress to a piece by character share", () => {
    expect(sentenceAt(pieces, 0)).toBe(0);
    expect(sentenceAt(pieces, 0.29)).toBe(0);
    expect(sentenceAt(pieces, 0.31)).toBe(1);
    expect(sentenceAt(pieces, 0.89)).toBe(1);
    expect(sentenceAt(pieces, 0.95)).toBe(2);
    expect(sentenceAt(pieces, 1)).toBe(2);
  });

  it("is safe for no pieces or bad input", () => {
    expect(sentenceAt([], 0.5)).toBe(0);
    expect(sentenceAt(pieces, Number.NaN)).toBe(0);
    expect(sentenceAt(pieces, 5)).toBe(2);
  });
});
