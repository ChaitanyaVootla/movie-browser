/**
 * The gallery's data, built on the server from the images the title page
 * already has (no extra fetch). Kept small: it rides in the page's RSC payload
 * (about 100 bytes a shot, so ~7KB at the limits below).
 */
import type { Images } from "@/types";
import type { GallerySet, Shot, ShotKind } from "./types";

type DetailImage = Images["backdrops"][number];

/** How many of each kind the page sends. TMDB lists them best-voted first. */
export const GALLERY_LIMITS = { still: 30, poster: 30, logo: 10 } as const;

function toShots(items: DetailImage[] | undefined, kind: ShotKind, limit: number): Shot[] {
  const seen = new Set<string>();
  const shots = (items ?? [])
    // Stored image lists can repeat a path; keys must be unique.
    .filter((i) => i.file_path && i.width > 0 && i.height > 0 && !seen.has(i.file_path) && seen.add(i.file_path))
    .map((i) => ({
      path: i.file_path,
      width: i.width,
      height: i.height,
      ratio: i.aspect_ratio || i.width / i.height,
      lang: i.iso_639_1 ?? null,
      kind,
    }));
  // Textless first (cleanest as wallpapers), keeping TMDB's order within each
  // group (Array.prototype.sort is stable). Logos are always text.
  if (kind !== "logo") shots.sort((a, b) => Number(a.lang !== null) - Number(b.lang !== null));
  return shots.slice(0, limit);
}

export function gallerySetFromDetail(input: {
  id: number;
  mediaType: "movie" | "series";
  title: string;
  date?: string | null;
  images?: Partial<Images> | null;
}): GallerySet {
  return {
    id: input.id,
    mediaType: input.mediaType,
    title: input.title,
    year: (input.date ?? "").slice(0, 4),
    stills: toShots(input.images?.backdrops, "still", GALLERY_LIMITS.still),
    posters: toShots(input.images?.posters, "poster", GALLERY_LIMITS.poster),
    logos: toShots(input.images?.logos, "logo", GALLERY_LIMITS.logo),
  };
}

export function galleryCount(set: GallerySet): number {
  return set.stills.length + set.posters.length + set.logos.length;
}
