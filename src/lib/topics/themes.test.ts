import { expect, it } from "vitest";
import { browseParamsFromSearch, buildBrowseUrl } from "../discover";
import { getTopicByKey } from "./topics";

// TMDB keywords are ORed. Even one unrelated ID can dominate the first page.
it.each([
  ["true-story", [9672]],
  ["heist", [10051, 15363]],
  ["spy", [470, 4289]],
  ["space", [9882, 191132, 252937]],
] as const)("keeps the verified %s keywords when customizing a movie or TV topic", (slug, ids) => {
  for (const media of ["movie", "tv"]) {
    const params = getTopicByKey(`theme-${slug}-${media}`)!.filterParams;
    expect(params.with_keywords).toEqual(ids);
    const url = new URL(buildBrowseUrl(params), "https://themoviebrowser.com");
    expect(browseParamsFromSearch(url.searchParams).with_keywords).toEqual(ids);
  }
});
