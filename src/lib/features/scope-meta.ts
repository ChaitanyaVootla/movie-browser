import type { Metadata } from "next";
import { yearSpan } from "@/components/features/year-review/lenses";
import { SITE_NAME, SITE_URL } from "@/lib/constants";
import { scopeHeading, scopePath, scopeStanding, type Scope } from "./scopes";

const number = new Intl.NumberFormat("en-US");

function listNames(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/**
 * Title, description, canonical and robots for one country or language page.
 * Pure (no TMDB, no clock unless `span` is left out), so the rules are tested:
 * a page with fewer than `SCOPE_INDEX_MIN_FILMS` films is `noindex, follow`,
 * every page is its own canonical, and a country and a language never share a
 * title.
 */
export function scopeYearMeta(
  scope: Scope,
  year: number,
  filmCount: number,
  topTitles: string[],
  span: string = yearSpan(year)
): Metadata {
  const heading = scopeHeading(scope, year);
  const country = scope.type === "country";
  const title = `${heading}: top films, ${country ? "languages" : "countries"} and box office`;
  const counted = country
    ? `TMDB lists ${number.format(filmCount)} new feature films from ${scope.name} with a cinema release there ${span}.`
    : `TMDB lists ${number.format(filmCount)} feature films in ${scope.name} released ${span}.`;
  const top = topTitles.slice(0, 3);
  const leaders =
    top.length > 0
      ? ` ${listNames(top)} ${top.length === 1 ? "has" : "have"} the most TMDB votes.`
      : "";
  const description = `${counted}${leaders} With the highest-scored films, the box office, ${country ? "the languages they are in" : "the countries they came from"} and the series that premiered.`;
  const url = `${SITE_URL}${scopePath(scope, year)}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    ...(scopeStanding(filmCount) === "noindex" ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title: `${title} | ${SITE_NAME}`,
      description,
      url,
      siteName: SITE_NAME,
      type: "article",
    },
    twitter: { card: "summary_large_image", title, description },
  };
}
