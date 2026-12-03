import type { Metadata } from "next";
import Link from "next/link";
import { EyeOff, NotebookPen, Repeat, Star, StickyNote } from "lucide-react";
import { auth } from "@/lib/auth";
import { getDiaryPage } from "@/server/actions/tracking";
import { getDiaryStats } from "@/server/actions/diary";
import { PageMain } from "@/components/features/layout/page-main";
import { SectionHeading } from "@/components/features/layout/section-heading";
import { Button } from "@/components/ui/button";
import { SignInButton } from "@/components/features/auth";
import { DiaryEntryActions } from "@/components/features/tracking/diary-entry-actions";
import { DiaryBackfillSection } from "@/components/features/tracking/diary-backfill-section";
import { DiaryFilters } from "@/components/features/tracking/diary-filters";
import { DiaryHeatmap } from "@/components/features/tracking/diary-heatmap";
import { episodeCode, groupDiaryByMonth } from "@/lib/tracking-format";
import { getMediaPath } from "@/lib/utils";
import { TitleImage } from "@/components/features/home/rows/cards";
import type { DiaryEntryDTO } from "@/types/social";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  // Layout template appends "- Movie Browser" — no brand suffix here
  title: "Diary",
  description: "Your dated watch history.",
};

interface DiaryPageProps {
  searchParams: Promise<{ cursor?: string; media?: string; rewatch?: string }>;
}

/** Per-viewing 1-10 score rendered as a 5-star row (half-star precision). */
function ScoreStars({ score }: { score: number }) {
  const stars = score / 2; // 1-10 → 0.5-5
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${score} out of 10`}>
      {Array.from({ length: 5 }, (_, i) => {
        const fill = Math.max(0, Math.min(1, stars - i));
        return (
          <span key={i} className="relative inline-block h-3 w-3">
            <Star className="absolute inset-0 h-3 w-3 text-brand/35" />
            {fill > 0 && (
              <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
                <Star className="h-3 w-3 fill-brand text-brand" />
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}

/**
 * One diary entry as a poster tile (DESIGN.md -> Title, person and search
 * pages -> Diary): the day on the vote-chip recipe at the top left of the art,
 * the entry menu at the top right, the title under the art (one line) and one
 * line of what this viewing carried (episode, score, note, rewatch, private).
 * It used to be a 44px thumbnail in a bordered list inside a 672px column,
 * which left about 940px blank on each side of a 2560px screen.
 */
function DiaryTile({ entry }: { entry: DiaryEntryDTO }) {
  const watched = entry.watchedAt ? new Date(entry.watchedAt) : null;
  const day = watched ? watched.toLocaleDateString("en-US", { day: "numeric" }) : "";
  const weekday = watched ? watched.toLocaleDateString("en-US", { weekday: "short" }) : "";
  const href = getMediaPath(entry.mediaType, entry.tmdbId, entry.title);
  const tile = {
    id: entry.tmdbId,
    mediaType: entry.mediaType === "movie" ? ("movie" as const) : ("tv" as const),
    title: entry.title,
    href,
    posterPath: entry.posterPath,
    backdropPath: null,
  };
  const episode =
    entry.seasonNumber !== null && entry.episodeNumber !== null
      ? episodeCode(entry.seasonNumber, entry.episodeNumber)
      : null;

  return (
    <article className="group relative min-w-0">
      <div className="relative aspect-[2/3] overflow-hidden rounded-lg bg-muted">
        <TitleImage
          item={tile}
          kind="poster"
          alt=""
          className="transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none"
        />
        {day && (
          <span className="absolute left-2 top-2 z-20 inline-flex items-baseline gap-1 rounded-full bg-black/70 px-2 py-0.5 text-xs font-semibold text-white tabular-nums">
            {day}
            <span className="font-medium text-white/70">{weekday}</span>
          </span>
        )}
      </div>
      <Link
        href={href}
        prefetch={false}
        className="mt-2 block truncate text-sm font-medium transition-colors hover:text-brand after:absolute after:inset-x-0 after:top-0 after:aspect-[2/3] after:rounded-lg"
      >
        {entry.title}
      </Link>
      <div className="flex min-h-4 items-center gap-1.5 text-xs font-medium text-muted-foreground">
        {episode && <span className="text-foreground/80">{episode}</span>}
        {entry.score !== null && <ScoreStars score={entry.score} />}
        {entry.kind === "NOTE" && (
          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
            Note
          </span>
        )}
        {entry.isRewatch && <Repeat className="h-3 w-3 text-brand" aria-label="Rewatch" />}
        {entry.note && <StickyNote className="h-3 w-3" aria-label="Has note" />}
        {entry.isPrivate && <EyeOff className="h-3 w-3" aria-label="Private" />}
      </div>
      {/* Above the stretched title link; the art is behind it */}
      <div className="absolute right-1 top-1 z-20 rounded-full bg-black/60 text-white [&_button]:text-white">
        <DiaryEntryActions entry={entry} />
      </div>
    </article>
  );
}

/** Poster tiles for a month: three on a phone, then as many ~144px posters as fit. */
const DIARY_GRID =
  "grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-[repeat(auto-fill,minmax(9rem,1fr))]";

function StatTile({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-xl border bg-card px-4 py-3">
      <p className="text-2xl font-bold leading-none tabular-nums">{value.toLocaleString()}</p>
      <p className="mt-1 text-xs font-medium text-muted-foreground">{label}</p>
    </div>
  );
}

export default async function DiaryPage({ searchParams }: DiaryPageProps) {
  const session = await auth();
  const { cursor, media, rewatch } = await searchParams;

  if (!session?.user) {
    return (
      <PageMain>
        <div className="mx-auto flex min-h-[50dvh] max-w-md flex-col items-center justify-center gap-3 text-center">
          <NotebookPen className="h-8 w-8 text-muted-foreground" />
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Diary</h1>
          <p className="text-sm text-muted-foreground">
            Sign in to keep a dated diary of everything you watch.
          </p>
          <SignInButton message="Sign in to keep your watch diary" className="mt-1" />
        </div>
      </PageMain>
    );
  }

  const mediaFilter = media === "movie" || media === "series" ? media : "all";
  const rewatchOnly = rewatch === "1";
  const isFiltering = mediaFilter !== "all" || rewatchOnly;

  // Filters apply to the WHOLE history via the query layer (not just the
  // loaded page) — keyset pagination preserves the filter on "Older entries".
  const [page, stats] = await Promise.all([
    getDiaryPage({
      cursor,
      limit: 50,
      mediaType: mediaFilter === "all" ? undefined : mediaFilter,
      rewatchOnly,
    }),
    getDiaryStats(),
  ]);

  const groups = groupDiaryByMonth(page.entries);
  const hasAnything = stats.totalEntries > 0 || page.undatedCount > 0;

  return (
    <PageMain>
      {/* From lg: the summary (stats, heatmap, filters) in a sticky column on the
          left, the months of posters filling the rest. */}
      <div className="grid gap-8 lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-12">
        <header className="space-y-5 lg:sticky lg:top-20 lg:self-start">
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Diary</h1>

          {hasAnything && (
            <>
              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                <StatTile value={stats.uniqueTitles} label="Unique titles" />
                <StatTile value={stats.totalEntries} label="Total entries" />
                <StatTile value={stats.thisYear} label="This year" />
              </div>

              {stats.dailyActivity.length > 0 && (
                <section className="space-y-2">
                  <SectionHeading as="h2" className="text-sm">
                    Last 6 months
                  </SectionHeading>
                  <DiaryHeatmap dailyActivity={stats.dailyActivity} />
                </section>
              )}

              <DiaryFilters />
            </>
          )}
        </header>

        {!hasAnything ? (
          <div className="rounded-xl border border-dashed bg-card/50 px-4 py-10 text-center">
            <NotebookPen className="mx-auto mb-3 h-8 w-8 text-muted-foreground/60" />
            <p className="text-sm text-muted-foreground">
              Nothing logged yet. Use the Log button on any movie or episode — the date
              defaults to today.
            </p>
            <Button asChild className="mt-4">
              <Link href="/browse">Browse something to log</Link>
            </Button>
          </div>
        ) : (
          <div className="min-w-0 space-y-8">

            {groups.length === 0 ? (
              <p className="rounded-xl border border-dashed bg-card/50 px-4 py-8 text-center text-sm text-muted-foreground">
                {isFiltering
                  ? "No matching entries. Try clearing the filters."
                  : "No dated entries yet."}
              </p>
            ) : (
              groups.map((group) => (
                <section key={group.key} className="space-y-3">
                  <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {group.label}
                  </h2>
                  <div className={DIARY_GRID}>
                    {group.entries.map((entry) => (
                      <DiaryTile key={entry.id} entry={entry} />
                    ))}
                  </div>
                </section>
              ))
            )}

            {page.nextCursor && (
              <div className="flex justify-center">
                <Button asChild variant="outline" className="min-h-10">
                  <Link
                    href={buildOlderHref({ cursor: page.nextCursor, media: mediaFilter, rewatch: rewatchOnly })}
                  >
                    Older entries
                  </Link>
                </Button>
              </div>
            )}

            {!cursor && <DiaryBackfillSection count={page.undatedCount} />}
          </div>
        )}
      </div>
    </PageMain>
  );
}

/** Preserve active filters across the keyset "Older entries" link. */
function buildOlderHref(args: {
  cursor: string;
  media: "all" | "movie" | "series";
  rewatch: boolean;
}): string {
  const params = new URLSearchParams({ cursor: args.cursor });
  if (args.media !== "all") params.set("media", args.media);
  if (args.rewatch) params.set("rewatch", "1");
  return `/diary?${params.toString()}`;
}
