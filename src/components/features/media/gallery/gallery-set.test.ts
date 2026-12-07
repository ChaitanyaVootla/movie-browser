import { describe, expect, it } from "vitest";
import { GALLERY_LIMITS, galleryCount, gallerySetFromDetail } from "./gallery-set";

type Img = { file_path: string; width: number; height: number; aspect_ratio: number; iso_639_1: string | null; vote_average: number; vote_count: number };
const img = (file_path: string, iso_639_1: string | null, width = 3840, height = 2160): Img => ({
  file_path,
  width,
  height,
  aspect_ratio: width / height,
  iso_639_1,
  vote_average: 5,
  vote_count: 1,
});

function build(images: { backdrops?: Img[]; posters?: Img[]; logos?: Img[] }) {
  return gallerySetFromDetail({ id: 7, mediaType: "movie", title: "T", date: "2024-03-01", images });
}

describe("gallerySetFromDetail", () => {
  it("puts textless images first and keeps TMDB's order inside each group", () => {
    const set = build({ backdrops: [img("/a", "en"), img("/b", null), img("/c", "en"), img("/d", null)] });
    expect(set.stills.map((s) => s.path)).toEqual(["/b", "/d", "/a", "/c"]);
    expect(set.year).toBe("2024");
  });

  it("drops repeated paths and images with no size", () => {
    const set = build({ backdrops: [img("/a", null), img("/a", null), img("/z", null, 0, 0)] });
    expect(set.stills.map((s) => s.path)).toEqual(["/a"]);
  });

  it("caps each kind, choosing after the textless sort", () => {
    const posters = Array.from({ length: 50 }, (_, i) => img(`/p${i}`, i < 45 ? "en" : null, 2000, 3000));
    const set = build({ posters });
    expect(set.posters).toHaveLength(GALLERY_LIMITS.poster);
    // The five textless posters sit at the end of TMDB's list and still make the cut, first.
    expect(set.posters.slice(0, 5).every((p) => p.lang === null)).toBe(true);
  });

  it("keeps logos in TMDB order and counts everything", () => {
    const set = build({ logos: [img("/l1", "en", 1000, 300), img("/l2", "fr", 1000, 300)], backdrops: [img("/s", null)] });
    expect(set.logos.map((l) => l.path)).toEqual(["/l1", "/l2"]);
    expect(galleryCount(set)).toBe(3);
  });

  it("copes with a title that has no images", () => {
    const set = gallerySetFromDetail({ id: 1, mediaType: "series", title: "S", images: null });
    expect(galleryCount(set)).toBe(0);
  });
});
