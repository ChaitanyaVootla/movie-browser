import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { SCOPE_COUNTS } from "@/lib/features/scope-counts.generated";
import { scopeYearMeta } from "@/lib/features/scope-meta";
import {
  findScope,
  jumpScopes,
  latestScopeYear,
  parseScopeYear,
  scopePath,
  scopeStanding,
  type Scope,
  type ScopeType,
} from "@/lib/features/scopes";
import { getScopeFilmCount, getScopeLead, getScopeYear } from "@/server/services/scope-year";
import { getTitleHooks } from "@/server/services/title-hooks";
import { scopeHookTitles } from "@/components/features/year-review/lens-hooks";
import { ScopeYearPage, type ScopeJump } from "./scope-year-page";

/*
 * What `/country/[slug]/[year]` and `/language/[slug]/[year]` share: the two
 * route files only say which scope type they are and export the ISR settings
 * (Next reads `revalidate` and `generateStaticParams` from the route file
 * itself).
 *
 * Status codes are decided in `generateMetadata`, which resolves before any
 * byte is sent, and these routes have no `loading.tsx`, so they are real:
 * - an unknown slug or year: 404;
 * - a scope with fewer than `SCOPE_MIN_FILMS` films that year: 404;
 * - TMDB did not answer: a thrown render, a 500 that is never cached (a 404
 *   here would be cached for a day and hide a page that exists).
 */

export interface ScopeRouteParams {
  slug: string;
  year: string;
}

/** The scope and year of the URL, or a 404. */
function resolve(type: ScopeType, params: ScopeRouteParams): { scope: Scope; year: number } {
  const scope = findScope(type, params.slug);
  const year = parseScopeYear(params.year);
  if (!scope || year === null) notFound();
  return { scope, year };
}

function unanswered(scope: Scope, year: number): Error {
  return new Error(
    `${scope.type} ${scope.slug} ${year}: TMDB did not answer, refusing to cache a missing page`
  );
}

export async function scopeYearMetadata(
  type: ScopeType,
  params: Promise<ScopeRouteParams>
): Promise<Metadata> {
  const { scope, year } = resolve(type, await params);
  // One call: a scope with no page for the year costs this and nothing more.
  const lead = await getScopeLead(scope, year);
  if (!lead) throw unanswered(scope, year);
  if (scopeStanding(lead.total_results) === "missing") notFound();
  return scopeYearMeta(
    scope,
    year,
    lead.total_results,
    lead.results.map((item) => item.title ?? item.name ?? "").filter(Boolean)
  );
}

/**
 * Who the page offers under "another country / language" (`jumpScopes`): for a
 * year the snapshot knows (the review years), every scope with a page; for any
 * other year, the short fixed lists of larger industries and languages. Either
 * way no entry leads to a 404.
 */
function jumpFor(year: number): ScopeJump {
  const counts = SCOPE_COUNTS[year];
  return {
    countries: jumpScopes("country", counts),
    languages: jumpScopes("language", counts),
    complete: counts !== undefined,
  };
}

export async function ScopeYearRoute({
  type,
  params,
}: {
  type: ScopeType;
  params: Promise<ScopeRouteParams>;
}) {
  const { scope, year } = resolve(type, await params);
  const data = await getScopeYear(scope, year);
  // A thrown render is a 500 that is never cached; a blank page would be cached for a day.
  if (!data) throw unanswered(scope, year);
  if (scopeStanding(data.filmCount) === "missing") notFound();
  // The AI one-liners: one read-only database read, none on failure. No TMDB call.
  const hooks = await getTitleHooks(scopeHookTitles(data));
  return <ScopeYearPage data={data} jump={jumpFor(year)} hooks={hooks} />;
}

/**
 * `/country/[slug]` and `/language/[slug]`: on to the scope's latest year that
 * has a page. That is the calendar year, or the year before while the new one
 * is still too thin (every January). A temporary redirect on purpose: the
 * target moves, and a permanent one is cached by browsers for good and tells
 * search engines the bare URL is gone.
 */
export async function redirectToLatestYear(type: ScopeType, slug: string): Promise<never> {
  const scope = findScope(type, slug);
  if (!scope) notFound();
  const latest = latestScopeYear();
  for (const year of [latest, latest - 1]) {
    const count = await getScopeFilmCount(scope, year);
    if (count === null) throw unanswered(scope, year);
    if (scopeStanding(count) !== "missing") redirect(scopePath(scope, year));
  }
  notFound();
}
