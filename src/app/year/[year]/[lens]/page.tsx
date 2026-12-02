import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLensView } from "@/components/features/year-review/lens-data";
import { LensPage } from "@/components/features/year-review/lens-page";
import { getLens, lensPath, parseYear } from "@/components/features/year-review/lenses";
import { SITE_NAME, SITE_URL } from "@/lib/constants";

/**
 * SPIKE (branch spike/universe-pages): one lens of the year in review, e.g.
 * /year/2026/box-office. Each lens is its own indexable page with its own
 * title, description, h1 and ItemList. ISR, viewer-agnostic, and it loads only
 * its own slice of TMDB data (see year-review.ts for the call counts).
 */
export const revalidate = 86400;

/**
 * Rendered ON DEMAND, never at build time: `next build` in CI may have no working
 * TMDB key, and a page prerendered with empty data would be served for a day.
 * An empty list still turns ISR on; bad params get notFound() below.
 * See .claude/rules/feature-pages.md.
 */
export function generateStaticParams(): { year: string; lens: string }[] {
  return [];
}

type Params = Promise<{ year: string; lens: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { year: rawYear, lens: rawLens } = await params;
  const year = parseYear(rawYear);
  const lens = getLens(rawLens);
  // Metadata resolves before anything is sent, so this is a real 404.
  if (year === null || !lens) notFound();
  const view = await getLensView(year, lens.slug);
  const url = `${SITE_URL}${lensPath(year, lens.slug)}`;
  return {
    title: view.metaTitle,
    description: view.description,
    alternates: { canonical: url },
    openGraph: {
      title: `${view.metaTitle} | ${SITE_NAME}`,
      description: view.description,
      url,
      siteName: SITE_NAME,
      type: "article",
    },
    twitter: { card: "summary_large_image", title: view.metaTitle, description: view.description },
  };
}

export default async function YearLensPage({ params }: { params: Params }) {
  const { year: rawYear, lens: rawLens } = await params;
  const year = parseYear(rawYear);
  const lens = getLens(rawLens);
  if (year === null || !lens) notFound();
  // A thrown render is a 500 that is never cached; a blank page would be cached for a day.
  const view = await getLensView(year, lens.slug);
  if (view.lists.every((list) => list.entries.length === 0)) {
    throw new Error(
      `Year review ${year}/${lens.slug}: no TMDB data, refusing to render an empty page`
    );
  }
  return <LensPage year={year} slug={lens.slug} />;
}
