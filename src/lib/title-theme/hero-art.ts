import { CDN_IMAGE_BASE, TMDB_IMAGE_BASE } from "@/lib/constants";

export interface TitleArt {
  posterPath: string | null | undefined;
  backdropPath: string | null | undefined;
  logoPath: string | null | undefined;
  /** A title look's pinned backdrop (TMDB path): the hero shows it instead of the CDN copy. */
  pinnedBackdropPath?: string | null;
  /** A title look's pinned logo (TMDB path). */
  pinnedLogoPath?: string | null;
}

export interface HeroArtSources {
  poster: string | null;
  /** The backdrop the hero shows, then its fallback (first that loads wins). */
  backdrop: string[];
  /** The logo the hero shows, then its fallback. */
  logo: string[];
}

/**
 * The images a title's palette is read from, in the order the hero itself tries
 * them (`HeroBackdropShell`, `HeroLogoShell`): a look's pinned image, else our
 * image CDN copy, else TMDB's current path. The CDN copy is a snapshot that can
 * lag TMDB by months (The Odyssey, Dec 2026: the hero showed a grey forest while
 * TMDB's `backdrop_path` was a sunlit beach), so reading TMDB's path coloured
 * the page from a picture nobody saw. Small TMDB sizes: we only sample pixels.
 */
export function heroArtSources(mediaType: "movie" | "series", id: number, art: TitleArt): HeroArtSources {
  const tmdb = (size: string, path: string | null | undefined) => (path ? `${TMDB_IMAGE_BASE}/${size}${path}` : null);
  const backdrop = art.pinnedBackdropPath
    ? [tmdb("w300", art.pinnedBackdropPath)]
    : [`${CDN_IMAGE_BASE}/${mediaType}/${id}/backdrop.webp`, tmdb("w300", art.backdropPath)];
  const logo = art.pinnedLogoPath
    ? [tmdb("w300", art.pinnedLogoPath)]
    : [`${CDN_IMAGE_BASE}/${mediaType}/${id}/logo.webp`, tmdb("w300", art.logoPath)];
  return {
    poster: tmdb("w185", art.posterPath),
    backdrop: backdrop.filter((u): u is string => u !== null),
    logo: logo.filter((u): u is string => u !== null),
  };
}
