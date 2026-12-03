/**
 * Movie → markdown. Pure given `today`. Emits ONLY spoiler-free AI fields.
 *
 * Rich with navigable links so agents can traverse the catalog + act:
 * cast → person `.md`, ratings → external source URLs, watch → provider deep
 * links, plus TMDB/IMDb/official-site references. All from read-only PG data.
 */

import type { Movie } from "@/types";
import type { AIDataResponse } from "@/server/services/ai-data-service";
import {
  assembleSections,
  canonicalUrl,
  castSection,
  externalLinksSection,
  imagesSection,
  keywordsLine,
  oneLine,
  personLink,
  ratingsSection,
  releaseDateLine,
  searchMarkdownUrl,
  titleWithYear,
  trailersSection,
  whereToWatchSection,
  yearFromDate,
} from "./shared";
import { aiInsightsSection, moodLine } from "./ai-insights";
import { todayString } from "@/lib/release-state";

function detailsSection(movie: Movie, today: string): string {
  const lines: string[] = [];
  if (movie.genres.length) lines.push(`- Genres: ${movie.genres.map((g) => g.name).join(", ")}`);
  if (movie.runtime && movie.runtime > 0) lines.push(`- Runtime: ${movie.runtime} min`);
  const released = releaseDateLine("movie", movie.release_date, movie.status, today);
  if (released) lines.push(released);
  if (movie.status) lines.push(`- Status: ${movie.status}`);
  if (movie.original_language) lines.push(`- Original language: ${movie.original_language}`);
  if (movie.origin_country?.length) lines.push(`- Origin: ${movie.origin_country.join(", ")}`);

  const directors = [
    ...new Map(
      (movie.credits?.crew ?? [])
        .filter((c) => c.job === "Director")
        .map((c) => [c.id, c])
    ).values(),
  ];
  if (directors.length) {
    lines.push(`- Director: ${directors.map((d) => personLink(d.id, d.name)).join(", ")}`);
  }

  if (movie.production_companies?.length) {
    lines.push(`- Production: ${movie.production_companies.map((c) => c.name).join(", ")}`);
  }

  const collection = movie.belongs_to_collection;
  if (collection?.name) {
    lines.push(`- Part of: [${collection.name}](${searchMarkdownUrl(collection.name)})`);
  }

  const keywords = keywordsLine(movie.keywords?.keywords?.map((k) => k.name));
  if (keywords) lines.push(keywords);

  return `## Details\n${lines.join("\n")}`;
}

/** `today` ("YYYY-MM-DD") decides released vs still to come; tests pass it. */
export function movieToMarkdown(
  movie: Movie,
  aiData: AIDataResponse | null,
  today: string = todayString()
): string {
  const year = yearFromDate(movie.release_date);
  const heading = `# ${titleWithYear(movie.title, year)}`;

  // Blockquote summary: AI hook > tagline > overview lead.
  const summarySource = aiData?.hook || movie.tagline || movie.overview;
  const summary = summarySource ? `> ${oneLine(summarySource)}` : null;

  const overview = movie.overview ? `## Overview\n${oneLine(movie.overview)}` : null;

  const mood = moodLine(aiData);
  const detailLines = detailsSection(movie, today);
  const details = mood ? `${detailLines}\n${mood}` : detailLines;

  const canonical = `[View on The Movie Browser](${canonicalUrl("movie", movie.id, movie.title)})`;

  return assembleSections([
    heading,
    summary,
    overview,
    imagesSection("movie", movie, movie.title),
    details,
    ratingsSection(movie.ratings, movie.vote_average, movie.vote_count),
    castSection(movie.credits?.cast),
    trailersSection(movie.videos?.results),
    whereToWatchSection(movie),
    externalLinksSection("movie", movie.id, {
      imdbId: movie.imdb_id,
      homepage: movie.homepage,
    }),
    aiInsightsSection(aiData),
    canonical,
  ]);
}
