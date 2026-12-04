import { Suspense } from "react";
import { Metadata } from "next";
import { PageMain } from "@/components/features/layout/page-main";
import { LibraryTitle } from "@/components/features/library/library-nav";
import { LibraryOverview, OverviewSkeleton } from "@/components/features/library/library-overview";

// Static pages default to s-maxage=31536000, and Cloudflare honours it — a
// deploy that changes this page would stay invisible at the edge for up to a
// year (Oct 2026: /library served 38h-old HTML after its redesign). ISR at 1h
// (+ expireTime 7200 → SWR 1h) bounds edge staleness to ~2h. See cdn.md.
export const revalidate = 3600;

export const metadata: Metadata = {
  // Private user page: robots.txt disallows these, but belt-and-braces —
  // robots.txt is advisory while the meta tag is authoritative for indexing.
  robots: { index: false, follow: false },
  // Layout template appends "- Movie Browser" — no brand suffix here
  title: "My Library",
  description: "Everything you're watching and want to watch, in one place.",
  openGraph: {
    title: "My Library - The Movie Browser",
    description: "Everything you're watching and want to watch, in one place.",
  },
};

/**
 * The Library overview: a row per part of your collection, each opening its
 * full section at /library/<section> (see `src/lib/library-routes.ts`).
 */
export default function LibraryPage() {
  return (
    <PageMain className="space-y-4 md:space-y-5">
      <LibraryTitle />
      <Suspense fallback={<OverviewSkeleton />}>
        <LibraryOverview />
      </Suspense>
    </PageMain>
  );
}
