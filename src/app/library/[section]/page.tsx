import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageMain } from "@/components/features/layout/page-main";
import { LibraryTitle } from "@/components/features/library/library-nav";
import { LibrarySectionView } from "@/components/features/library/library-section";
import { LibraryGridSkeleton } from "@/components/features/library/library-states";
import {
  LIBRARY_SECTIONS,
  LIBRARY_SECTION_LABELS,
  isLibrarySection,
} from "@/lib/library-routes";

// Same caching as /library (see its page.tsx): a viewer-agnostic shell, ISR at
// 1h so a deploy reaches the edge within ~2h; the viewer's data is a client island.
export const revalidate = 3600;
export const dynamicParams = false;

export function generateStaticParams() {
  return LIBRARY_SECTIONS.map((section) => ({ section }));
}

const DESCRIPTIONS = {
  watching: "Everything you're in the middle of, ready to continue.",
  watchlist: "The movies and shows you want to watch.",
  watched: "The movies you've watched.",
  ratings: "Every title you've rated or loved.",
} as const;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ section: string }>;
}): Promise<Metadata> {
  const { section } = await params;
  if (!isLibrarySection(section)) return {};
  const label = LIBRARY_SECTION_LABELS[section];
  return {
    robots: { index: false, follow: false },
    // Layout template appends "- Movie Browser"
    title: `${label} · My Library`,
    description: DESCRIPTIONS[section],
  };
}

export default async function LibrarySectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  if (!isLibrarySection(section)) notFound();
  return (
    <PageMain className="space-y-4 md:space-y-5">
      <LibraryTitle section={section} />
      <Suspense fallback={<LibraryGridSkeleton />}>
        <LibrarySectionView section={section} />
      </Suspense>
    </PageMain>
  );
}
