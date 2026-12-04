import Link from "next/link";
import { BarChart3, Bookmark, BookOpen, ChevronRight, Eye, PlayCircle, Star } from "lucide-react";
import { ScrollContainer } from "@/components/features/media/scroll-container";
import { cn } from "@/lib/utils";
import {
  LIBRARY_HOME,
  LIBRARY_SECTIONS,
  LIBRARY_SECTION_LABELS,
  libraryHref,
  type LibrarySection,
} from "@/lib/library-routes";

/*
 * The Library's header pieces (DESIGN.md -> Signed-in pages -> Library). No
 * hooks and no viewer data, so the server renders them into the cached shell
 * and they never shift when the viewer's data arrives.
 */

const PAGE_TITLE = "text-2xl md:text-3xl font-bold tracking-tight";

export const SECTION_ICONS: Record<LibrarySection, typeof PlayCircle> = {
  watching: PlayCircle,
  watchlist: Bookmark,
  watched: Eye,
  ratings: Star,
};

/**
 * The page title, which is also the breadcrumb: "Library" on the overview,
 * "Library › Watchlist" on a section, with "Library" the link back up. One
 * line instead of a crumb trail over a title.
 */
export function LibraryTitle({ section }: { section?: LibrarySection }) {
  if (!section) return <h1 className={PAGE_TITLE}>Library</h1>;
  return (
    <nav aria-label="Breadcrumb">
      <ol className={cn(PAGE_TITLE, "flex min-w-0 items-center gap-1.5 md:gap-2")}>
        <li>
          <Link
            href={LIBRARY_HOME}
            className="rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Library
          </Link>
        </li>
        <li aria-hidden className="text-muted-foreground/60">
          <ChevronRight className="h-5 w-5 md:h-6 md:w-6" strokeWidth={2.5} />
        </li>
        <li className="min-w-0 truncate" aria-current="page">
          <h1 className="truncate">{LIBRARY_SECTION_LABELS[section]}</h1>
        </li>
      </ol>
    </nav>
  );
}

/** DESIGN.md chip recipe at the 40px touch size (32px from md), text-sm. */
const CHIP =
  "inline-flex flex-shrink-0 items-center gap-2 rounded-full px-4 min-h-10 md:min-h-9 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const CHIP_IDLE = "bg-muted text-muted-foreground hover:bg-muted/70 hover:text-foreground";
const CHIP_ON = "bg-brand/15 text-brand ring-1 ring-brand/40";

/**
 * One chip per section. On the overview they are shortcuts that carry counts
 * (and reach a section whose row is hidden because it is empty, or loading); on
 * a section they are the way sideways, the current one marked. `extras` adds
 * Diary and Stats on the overview: the rest of "your stuff".
 */
export function LibrarySectionNav({
  active,
  counts,
  extras = false,
}: {
  active?: LibrarySection;
  counts?: Partial<Record<LibrarySection, number | null>>;
  extras?: boolean;
}) {
  return (
    <nav aria-label="Library sections" className="-mx-4 md:mx-0">
      <ScrollContainer gap="gap-2" padding="px-4 md:px-0" bottomPadding="pb-0" showControls={false}>
        {LIBRARY_SECTIONS.map((section) => {
          const Icon = SECTION_ICONS[section];
          const on = section === active;
          const count = counts?.[section];
          return (
            <Link
              key={section}
              href={libraryHref(section)}
              aria-current={on ? "page" : undefined}
              className={cn(CHIP, on ? CHIP_ON : CHIP_IDLE)}
            >
              <Icon className="h-4 w-4" aria-hidden />
              {LIBRARY_SECTION_LABELS[section]}
              {typeof count === "number" && (
                <span className={cn("tabular-nums", on ? "text-brand/80" : "text-muted-foreground/80")}>
                  {count}
                </span>
              )}
            </Link>
          );
        })}
        {extras && (
          <>
            <span aria-hidden className="mx-1 w-px flex-shrink-0 self-stretch bg-border" />
            <Link href="/diary" className={cn(CHIP, CHIP_IDLE)}>
              <BookOpen className="h-4 w-4" aria-hidden />
              Diary
            </Link>
            <Link href="/stats" className={cn(CHIP, CHIP_IDLE)}>
              <BarChart3 className="h-4 w-4" aria-hidden />
              Stats
            </Link>
          </>
        )}
      </ScrollContainer>
    </nav>
  );
}
