import { describe, expect, it } from "vitest";
import { artSources, toPreviewItem, type TileTitle } from "./art";

const film: TileTitle = {
  id: 7,
  mediaType: "movie",
  title: "A Film",
  href: "/movie/7/a-film",
  posterPath: "/p.jpg",
  backdropPath: "/b.jpg",
  date: "2020-05-01",
  rating: 7.5,
};

describe("artSources", () => {
  it("posters: our CDN first, then TMDB w342", () => {
    expect(artSources(film, "poster")).toEqual([
      "https://image.themoviebrowser.com/movie/7/poster.webp",
      "https://image.tmdb.org/t/p/w342/p.jpg",
    ]);
  });

  it("small backdrops: TMDB w780 first (a third of the CDN file's bytes), the CDN as fallback", () => {
    expect(artSources(film, "backdrop")).toEqual([
      "https://image.tmdb.org/t/p/w780/b.jpg",
      "https://image.themoviebrowser.com/movie/7/backdrop.webp",
    ]);
  });

  it("large backdrops: our CDN first; series use the series folder", () => {
    expect(artSources({ ...film, mediaType: "tv" }, "backdrop-lg")[0]).toBe(
      "https://image.themoviebrowser.com/series/7/backdrop.webp"
    );
  });

  it("`tmdb` skips the CDN (titles it rarely has yet) and drops missing files", () => {
    expect(artSources(film, "poster", "tmdb")).toEqual(["https://image.tmdb.org/t/p/w342/p.jpg"]);
    expect(artSources({ ...film, posterPath: null }, "poster", "tmdb")).toEqual([]);
  });
});

describe("toPreviewItem", () => {
  it("builds the hover preview's film or series item", () => {
    expect(toPreviewItem(film)).toMatchObject({ id: 7, title: "A Film", release_date: "2020-05-01", vote_average: 7.5 });
    expect(toPreviewItem({ ...film, mediaType: "tv" })).toMatchObject({ id: 7, name: "A Film", first_air_date: "2020-05-01" });
  });
});
