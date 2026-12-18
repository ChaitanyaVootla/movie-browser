import { describe, expect, it } from "vitest";
import {
  getDataFetchIds,
  parseAllTags,
  parseContent,
  stripAllTags,
  toChatText,
  toQuestionText,
} from "./parse-media-tags";

describe("toQuestionText — a question as the user sees it", () => {
  it("drops the title-page context note Cue gets", () => {
    expect(
      toQuestionText(
        "If the ocean literally chose you, what would your first reaction be? Ask about dental? [About: Moana (2016), TMDB ID: 277834]"
      )
    ).toBe("If the ocean literally chose you, what would your first reaction be? Ask about dental?");
    expect(toQuestionText("Is it scary? [About: Weapons, TMDB ID: 1078605]")).toBe("Is it scary?");
  });

  it("leaves a typed question alone", () => {
    expect(toQuestionText("Movies like Moana?")).toBe("Movies like Moana?");
  });
});

describe("parseAllTags — what Kimi actually writes", () => {
  it("reads tv as series in RATINGS / WATCH / TRAILER instead of dropping the chip", () => {
    const tags = parseAllTags("[WATCH:tv:1396] [RATINGS:tv:1396] [TRAILER:tv:1396]");
    expect(tags.map((t) => t.kind)).toEqual(["watch", "ratings", "trailer"]);
    for (const t of tags) expect("mediaType" in t && t.mediaType).toBe("series");
    expect(getDataFetchIds("[WATCH:tv:1396]").seriesIds).toEqual([1396]);
  });

  it("reads [TV:…] as a series card", () => {
    const { mediaTags } = parseContent("Watch this. [TV:1396:Breaking Bad|Chemistry]");
    expect(mediaTags).toHaveLength(1);
    expect(mediaTags[0]).toMatchObject({ type: "series", id: 1396, title: "Breaking Bad" });
  });

  it("titles an untitled [SOURCE:url] with its host instead of losing it", () => {
    const [tag] = parseAllTags("[SOURCE:https://www.variety.com/2026/film/news/x]");
    expect(tag).toMatchObject({ kind: "source", url: "https://www.variety.com/2026/film/news/x", title: "variety.com" });
  });

  it("still parses the documented forms", () => {
    const tags = parseAllTags(
      "[MOVIE:550:Fight Club|Chaos] [MOVIE::Whiplash (2014)|Tempo] [PERSON:287:Brad Pitt] [SOURCE:https://deadline.com/a|Deadline] [WEB_IMAGE:https://x.com/a.jpg|Stage]"
    );
    expect(tags.map((t) => t.kind)).toEqual(["media", "media", "person", "source", "webimage"]);
  });
});

describe("toChatText — the text line of a reply", () => {
  it("drops a 'Title:' label whose line held only rating/watch chips (the chips carry the title)", () => {
    const reply = "Both are Disney+.\nMoana: [RATINGS:movie:277834] [WATCH:movie:277834]\nEncanto: [RATINGS:movie:568124]";
    expect(toChatText(reply)).toBe("Both are Disney+.");
  });

  it("keeps a label that introduces real text", () => {
    expect(toChatText("Verdict: watch it tonight. [RATINGS:movie:1]")).toBe("Verdict: watch it tonight.");
  });

  it("removes every tag, including the new aliases", () => {
    expect(stripAllTags("a [TV:1:X] b [WATCH:tv:1] c").replace(/\s+/g, " ")).toBe("a b c");
  });

  it("flattens markdown the model writes", () => {
    const text = toChatText(
      "**If you want tension:** Wind River.\n- *Chef* is comfort food.\n1. [Arrival](https://example.com/arrival) rewires your brain.\n## Picks"
    );
    expect(text).toBe("If you want tension: Wind River.\nChef is comfort food.\nArrival rewires your brain.\nPicks");
  });

  it("keeps quotation marks in prose (a quoted review line)", () => {
    expect(toChatText('One review calls it "a sandworm-sized flex." [MOVIE:693134:Dune: Part Two|Flex]')).toBe(
      'One review calls it "a sandworm-sized flex."'
    );
  });

  it("drops quotes left empty around a removed tag", () => {
    expect(toChatText('Loved it. "[RATINGS:movie:550]"')).toBe("Loved it.");
  });

  it("keeps a title or name written into a sentence, as its name", () => {
    expect(toChatText('Try "[MOVIE:550:Fight Club]" tonight.')).toBe('Try "Fight Club" tonight.');
    expect(toChatText("His best: [MOVIE:1:Jumanji|2017], [MOVIE:2:Red One] and [PERSON:3:Kevin Hart] too.")).toBe(
      "His best: Jumanji, Red One and Kevin Hart too."
    );
  });

  it("drops title and person tags that stand on their own (cards and chips)", () => {
    expect(toChatText("Great pick. [PERSON:18918:Dwayne Johnson]\n\nMore?")).toBe("Great pick.\n\nMore?");
    expect(toChatText("Tonight:\n[MOVIE:1:Heat] [MOVIE:2:Ronin]\nAll tense.")).toBe("Tonight:\n\nAll tense.");
  });

  it("keeps the break between paragraphs", () => {
    expect(toChatText("Hollywood.\n\nHis essentials: Jumanji.\n\n\n\nMore?")).toBe("Hollywood.\n\nHis essentials: Jumanji.\n\nMore?");
  });
});

describe("applyResolvedIds", () => {
  it("drops the year hint from the resolved card title", async () => {
    const { applyResolvedIds } = await import("./parse-media-tags");
    const out = applyResolvedIds("[MOVIE::Whiplash (2014)|Tempo]", new Map([["movie:whiplash (2014)", { id: 244786, type: "movie" as const }]]));
    expect(out).toBe("[MOVIE:244786:Whiplash|Tempo]");
  });
});
