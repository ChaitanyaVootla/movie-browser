import { describe, expect, it } from "vitest";
import { getTopicKey } from "../../../scripts/lib/sitemap-topic-key.mjs";
import { MOVIE_GENRES, TV_GENRES } from "../constants";
import { THEME_DEFINITIONS } from "../topics/topics";
import { getTopicMetaFromKey } from "../topics/utils";

describe("sitemap topic URLs", () => {
  it.each(["movie", "tv"] as const)("resolves every %s key to itself", (media) => {
    const genres = media === "movie" ? MOVIE_GENRES : TV_GENRES;
    const keys = [
      ...Object.values(genres).map((name) => getTopicKey("genre", name, media)),
      ...THEME_DEFINITIONS.map(({ name }) => getTopicKey("theme", name, media)),
    ];
    for (const key of keys) {
      expect(getTopicMetaFromKey(key, THEME_DEFINITIONS)?.key).toBe(key);
    }
  });

  it("resolves historical links to their sitemap keys", () => {
    expect(getTopicMetaFromKey("genre-action-movies")?.key).toBe("genre-action-movie");
    expect(getTopicMetaFromKey("genre-sci-fi-fantasy-shows")?.key).toBe("genre-sci-fi-fantasy-tv");
  });
});
