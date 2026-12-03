import { CDN_IMAGE_BASE, TMDB_IMAGE_BASE } from "@/lib/constants";
import type { MovieListItem, SeriesListItem } from "@/types";

/*
 * Which file a home card shows, and the title shape the card primitives take.
 * Pure (no React), so it is testable and the server can share the types.
 */

/** What a card needs to draw a title. `HomeTitle` and the personal rows' items all fit it. */
export interface TileTitle {
  id: number;
  mediaType: "movie" | "tv";
  title: string;
  href: string;
  posterPath: string | null;
  backdropPath: string | null;
  logoPath?: string | null;
  /** ISO date, may be "" (the preview's year and release state). */
  date?: string;
  rating?: number;
  votes?: number;
}

/** `backdrop` is for art up to ~480px wide, `backdrop-lg` for wider. */
export type ArtKind = "poster" | "backdrop" | "backdrop-lg";

/**
 * - `cdn`: our CDN first (the host every standard card loads from, already
 *   cached by the viewer, reachable where image.tmdb.org is not), the TMDB
 *   file as the fallback. For titles the site has already stored: trending,
 *   streaming, anniversaries, the viewer's own titles.
 * - `tmdb`: the TMDB file only. For titles our CDN rarely has yet (Coming soon,
 *   just released), where a CDN miss would cost a failed request per card.
 *
 * Small backdrops try TMDB's w780 first (the CDN stores one 1280px backdrop,
 * about three times the bytes a 300px tile needs); the CDN is their fallback.
 */
export type ArtSource = "cdn" | "tmdb";

export function artSources(item: TileTitle, kind: ArtKind, source: ArtSource = "cdn"): string[] {
  const folder = item.mediaType === "movie" ? "movie" : "series";
  const cdn = (file: string) => `${CDN_IMAGE_BASE}/${folder}/${item.id}/${file}.webp`;
  const tmdb = (path: string | null, size: string) => (path ? `${TMDB_IMAGE_BASE}/${size}${path}` : null);
  const list: (string | null)[] =
    kind === "poster"
      ? [source === "cdn" ? cdn("poster") : null, tmdb(item.posterPath, "w342")]
      : kind === "backdrop-lg"
        ? [source === "cdn" ? cdn("backdrop") : null, tmdb(item.backdropPath, "w1280")]
        : [tmdb(item.backdropPath, "w780"), source === "cdn" ? cdn("backdrop") : null];
  return list.filter((s): s is string => !!s);
}

/** The hover preview's item (it fetches the rest itself). */
export function toPreviewItem(t: TileTitle): MovieListItem | SeriesListItem {
  const base = {
    id: t.id,
    poster_path: t.posterPath,
    backdrop_path: t.backdropPath,
    vote_average: t.rating ?? 0,
    vote_count: t.votes ?? 0,
    popularity: 0,
    overview: "",
  };
  if (t.mediaType === "movie") {
    return { ...base, title: t.title, release_date: t.date ?? "", adult: false, media_type: "movie" };
  }
  return { ...base, name: t.title, first_air_date: t.date ?? "", adult: false, media_type: "tv" };
}
