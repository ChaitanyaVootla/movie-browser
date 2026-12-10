import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuidePage } from "@/components/features/universe/guide/guide-page";
import { LorePage } from "@/components/features/universe/lore/lore-page";
import { PrepPage } from "@/components/features/universe/prep/prep-page";
import { SciencePage } from "@/components/features/universe/science/science-page";
import { SITE_NAME, SITE_URL } from "@/lib/constants";
import { assertUniverseData } from "@/lib/features/universe-data-guard";
import { getUniverse } from "@/lib/universes";

/**
 * Universe pages (/universe/dune and so on). ISR like the detail pages:
 * viewer-agnostic, no dynamic APIs in the tree, re-rendered once a day.
 */
export const revalidate = 86400;

/**
 * Rendered ON DEMAND, never at build time. `next build` runs in CI, where the
 * TMDB key can be a placeholder: with real slugs here the build would prerender
 * every universe with empty data and ISR would serve that for a day. An empty
 * list still turns ISR on (a dynamic route without generateStaticParams is
 * rendered per request), and unknown slugs fall through to notFound() below.
 * See .claude/rules/feature-pages.md.
 */
export function generateStaticParams(): { slug: string }[] {
  return [];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const universe = getUniverse(slug);
  // Metadata resolves before anything is sent, so this is a real 404.
  if (!universe) notFound();
  // The science page's name is already a full title ("The Science of Black Holes, ft. Interstellar").
  const title = universe.template === "science" ? universe.name : `${universe.name}: ${universe.headline}`;
  const url = `${SITE_URL}/universe/${universe.slug}`;
  return {
    title,
    description: universe.description,
    alternates: { canonical: url },
    openGraph: {
      title: `${title} | ${SITE_NAME}`,
      description: universe.description,
      url,
      siteName: SITE_NAME,
      type: "article",
    },
    twitter: { card: "summary_large_image", title, description: universe.description },
  };
}

export default async function UniversePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const universe = getUniverse(slug);
  if (!universe) notFound();
  // Throws (a 500 that is never cached) instead of letting ISR keep a page with
  // no TMDB data for a day. See universe-data-guard.ts.
  await assertUniverseData(universe);
  if (universe.template === "guide") return <GuidePage universe={universe} />;
  if (universe.template === "lore") return <LorePage universe={universe} />;
  if (universe.template === "science") return <SciencePage universe={universe} />;
  return <PrepPage universe={universe} />;
}
