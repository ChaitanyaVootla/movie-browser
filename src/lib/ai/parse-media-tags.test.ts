import { describe, expect, it } from "vitest";
import { getDataFetchIds, parseAllTags, parseContent, stripAllTags, toChatText } from "./parse-media-tags";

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
    expect(toChatText('Try "[MOVIE:550:Fight Club]" tonight.')).toBe("Try tonight.");
  });
});

describe("applyResolvedIds", () => {
  it("drops the year hint from the resolved card title", async () => {
    const { applyResolvedIds } = await import("./parse-media-tags");
    const out = applyResolvedIds("[MOVIE::Whiplash (2014)|Tempo]", new Map([["movie:whiplash (2014)", { id: 244786, type: "movie" as const }]]));
    expect(out).toBe("[MOVIE:244786:Whiplash|Tempo]");
  });
});
