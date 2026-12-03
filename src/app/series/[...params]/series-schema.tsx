import { getMediaPath } from "@/lib/utils";
import {
  breadcrumbList,
  trailerVideoObject,
  watchActions,
  titleSameAs,
  titleAggregateRating,
  omitEmpty,
  aiThemeKeywords,
} from "@/lib/seo/jsonld";
import { getReleaseInfo, todayString } from "@/lib/release-state";
import { SITE_URL, TMDB_IMAGE_BASE } from "@/lib/constants";
import type { Series } from "@/types";

/**
 * JSON-LD structured data for the series page (TVSeries + breadcrumbs). Moved
 * out of `page.tsx` to keep that file under the 800-line limit.
 */
export function SeriesSchema({ series, aiThemes }: { series: Series; aiThemes?: string[] }) {
  // TMDB "created_by" maps to crew job "Creator"; fall back to created_by-less
  const creators = series.credits?.crew?.filter((c) => c.job === "Creator") || [];
  const actors = series.credits?.cast?.slice(0, 5) || [];
  const canonicalPath = getMediaPath("series", series.id, series.name);
  // Exclude season 0 ("Specials"): its inflated episode counts made
  // numberOfEpisodes contradict the containsSeason sum (e.g. The Boys 40 vs 115)
  const regularSeasons = series.seasons?.filter((s) => s.season_number > 0);
  const release = getReleaseInfo(
    { mediaType: "series", date: series.first_air_date, status: series.status },
    todayString()
  );

  const schema = omitEmpty({
    "@context": "https://schema.org",
    "@type": "TVSeries",
    name: series.name,
    url: `${SITE_URL}${canonicalPath}`,
    description: series.overview,
    datePublished: series.first_air_date,
    image: series.poster_path ? `${TMDB_IMAGE_BASE}/w500${series.poster_path}` : undefined,
    // No review markup for a series that has not aired (see titleAggregateRating)
    aggregateRating: titleAggregateRating(
      series.vote_average,
      series.vote_count,
      release.isUnreleased
    ),
    genre: series.genres?.map((g) => g.name),
    // AI-generated themes — unique-to-us keywords (genre is shared TMDB taxonomy)
    keywords: aiThemeKeywords(aiThemes),
    numberOfSeasons: regularSeasons?.length || series.number_of_seasons,
    numberOfEpisodes: series.number_of_episodes,
    creator: creators.map((c) => ({
      "@type": "Person",
      name: c.name,
    })),
    actor: actors.map((a) => ({
      "@type": "Person",
      name: a.name,
    })),
    productionCompany: series.production_companies?.slice(0, 3).map((c) => ({
      "@type": "Organization",
      name: c.name,
    })),
    containsSeason: regularSeasons?.map((s) => ({
      "@type": "TVSeason",
      seasonNumber: s.season_number,
      numberOfEpisodes: s.episode_count,
      name: s.name,
    })),
    trailer: trailerVideoObject(series.videos?.results, series.name),
    sameAs: titleSameAs(series.external_ids?.imdb_id),
    potentialAction: watchActions(series.watch_options?.options),
  });

  const breadcrumbs = breadcrumbList([
    { name: "Home", path: "/" },
    { name: "TV Series", path: "/browse" },
    { name: series.name },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs) }}
      />
    </>
  );
}
