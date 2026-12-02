import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FILM_PHRASE, SERIES_PHRASE } from "@/components/features/year-review/definitions";
import { hubViews } from "@/components/features/year-review/lens-data";
import { hubHookTitles } from "@/components/features/year-review/lens-hooks";
import { hubPath, parseYear, yearSpan } from "@/components/features/year-review/lenses";
import { YearHub } from "@/components/features/year-review/year-hub";
import { SITE_NAME, SITE_URL } from "@/lib/constants";
import { getTitleHooks } from "@/server/services/title-hooks";
import { getYearHub } from "@/server/services/year-review";

/**
 * SPIKE (branch spike/universe-pages): year in review, the hub.
 * One long page, a section per lens; each lens also has its own deep page
 * under /year/[year]/[lens], linked from its section header (a quiet permalink).
 * Lists on the hub expand in place; nothing but that link and the per-country
 * film lists leaves the page.
 * ISR, viewer-agnostic. The hub needs a number from every lens, so a cold
 * render makes about 225 TMDB calls, all cached for a day.
 */
export const revalidate = 86400;

/**
 * Rendered ON DEMAND, never at build time: `next build` in CI may have no working
 * TMDB key, and a page prerendered with empty data would be served for a day.
 * An empty list still turns ISR on; bad params get notFound() below.
 * See .claude/rules/feature-pages.md.
 */
export function generateStaticParams(): { year: string }[] {
  return [];
}

const number = new Intl.NumberFormat("en-US");

export async function generateMetadata({
  params,
}: {
  params: Promise<{ year: string }>;
}): Promise<Metadata> {
  const year = parseYear((await params).year);
  if (year === null) return {};
  const hub = await getYearHub(year);
  const title = `${year} in film and TV: the year in review`;
  const description = `TMDB lists ${number.format(hub.totals.movies)} ${FILM_PHRASE} released ${yearSpan(year)} and ${number.format(hub.totals.series)} ${SERIES_PHRASE} that premiered. See the year by box office, TMDB user score, ${hub.countries.countries.length} countries, busiest actors, streaming services, release calendar and genres.`;
  const url = `${SITE_URL}${hubPath(year)}`;
  return {
    title,
    description,
    alternates: { canonical: url },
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

export default async function YearReviewPage({ params }: { params: Promise<{ year: string }> }) {
  const year = parseYear((await params).year);
  if (year === null) notFound();
  const hub = await getYearHub(year);
  // A thrown render is a 500 that is never cached; a blank page would be cached for a day.
  if (hub.totals.movies === 0) {
    throw new Error(`Year review ${year}: no TMDB data, refusing to render an empty page`);
  }
  // The AI one-liners: one read-only database read, none on failure.
  const hooks = await getTitleHooks(hubHookTitles(hub));
  return <YearHub hub={hub} views={hubViews(hub)} hooks={hooks} />;
}
