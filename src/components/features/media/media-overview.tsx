"use client";

import { Activity, Banknote, CalendarDays, Clock, Coins, Info, Layers, ListVideo, Users } from "lucide-react";
import { cn, getMediaPath } from "@/lib/utils";
import { SectionHeading } from "@/components/features/layout/section-heading";
import { FactCell, MoodCells, SeriesStatusText } from "./overview-facts";
import { overviewLayout } from "./overview-layout";
import type {
  MovieOverviewProps,
  SeriesOverviewProps,
  MediaOverviewCast,
} from "@/types";
import type { OverviewAISummary, OverviewAIInsights } from "@/types/client-props";
import Image from "next/image";
import Link from "next/link";
import { KeywordsList } from "./keywords-list";
import { CountryLanguageBadges } from "./country-language-badges";
import { ContentWarningLink } from "./content-warning-link";
import { GenreList } from "./genre-badge";
import { MediaScroller } from "./media-scroller";
import { EnrichButton } from "./enrich-button";
import { RefreshDataButton } from "./refresh-data-button";
import dynamic from "next/dynamic";
import { useIsAdmin } from "@/hooks/use-is-admin";
import { useMobile } from "@/hooks/use-mobile";
import { useToday } from "@/hooks/use-today";
import { formatShortDate, getReleaseInfo } from "@/lib/release-state";
import { WatchNotes } from "./insight-sections";
import { PersonTile } from "@/components/features/person/person-tile";
import { StandoutAspects } from "./standout-aspects";

// Admin-only tools are loaded on demand. A static import (previously from the
// `@/components/features/admin` barrel) pulled the WHOLE admin dashboard —
// every tab + recharts — into the client bundle of every page that renders a
// media overview, for a footer that only ever mounts for admins.
const ItemAnalyticsModal = dynamic(
  () => import("@/components/features/admin/item-analytics-modal").then((m) => m.ItemAnalyticsModal),
  { ssr: false }
);
const AIDataModal = dynamic(
  () => import("@/components/features/admin/ai-data-modal").then((m) => m.AIDataModal),
  { ssr: false }
);

/**
 * Light prop types for RSC serialization optimization.
 * These contain only the fields needed for rendering, reducing payload by ~80%.
 * AI props are server-trimmed subsets (see extractOverviewAISummary /
 * extractOverviewAIInsights) — the full summary/insights blobs are already
 * serialized via their own consumers (LiveAIHook, MediaActionBar,
 * AIQuestionsSection, DeepDiveSection, MediaContextUpdater).
 */
interface MediaOverviewProps {
  item: MovieOverviewProps | SeriesOverviewProps;
  mediaType: "movie" | "series";
  aiSummary?: OverviewAISummary | null;
  /** Structured AI insights (spoiler-free subset only) */
  aiInsights?: OverviewAIInsights | null;
  className?: string;
  /**
   * The day the server rendered the page ("YYYY-MM-DD"). Decides "Releases" vs
   * "Released" in the cached HTML; the viewer's own day takes over after mount.
   */
  ssrDay?: string;
}

function isMovie(item: MovieOverviewProps | SeriesOverviewProps): item is MovieOverviewProps {
  return "title" in item;
}

function formatRuntime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) return `${mins}m`;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

// "Dec 16, 2026", from the calendar day itself. `new Date("2026-12-16")
// .toLocaleDateString()` printed Dec 15 for every viewer west of UTC (the date
// parses as UTC midnight), which was also a server/client text mismatch.
function formatDate(dateString: string): string {
  return formatShortDate(dateString);
}

// Cast member: the site's one person card (round portrait, name, character).
// Members without a portrait are left out, as before: a row of initials reads
// as missing data in a cast list.
function CastCard({ cast }: { cast: MediaOverviewCast }) {
  if (!cast.profile_path) return null;
  return (
    <PersonTile
      name={cast.name}
      href={getMediaPath("person", cast.id, cast.name)}
      profilePath={cast.profile_path}
      sub={cast.character}
    />
  );
}

/**
 * Admin-only footer with data tools (only renders for admins)
 */
function AdminToolsFooter({
  tmdbId,
  mediaType,
}: {
  tmdbId: number;
  mediaType: "movie" | "series";
}) {
  const isAdmin = useIsAdmin();

  // Don't render anything for non-admins
  if (!isAdmin) return null;

  return (
    <div className="flex items-center gap-2 overflow-x-auto px-4 py-2 border-t border-border md:justify-end [&>*]:shrink-0 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <ItemAnalyticsModal tmdbId={tmdbId} mediaType={mediaType} />
      <AIDataModal tmdbId={tmdbId} mediaType={mediaType} />
      <RefreshDataButton tmdbId={tmdbId} mediaType={mediaType} />
      <EnrichButton tmdbId={tmdbId} mediaType={mediaType} />
    </div>
  );
}

export function MediaOverview({
  item,
  mediaType,
  aiSummary,
  aiInsights,
  className,
  ssrDay,
}: MediaOverviewProps) {
  // Props are now pre-extracted - no more digging into nested objects
  const isMobileView = useMobile();
  // "Releases" / "Released", "Premieres" / "First aired": from the release
  // state, never a fixed past-tense label on a date that is still to come.
  const today = useToday(ssrDay);
  const release = getReleaseInfo(
    {
      mediaType,
      date: isMovie(item) ? item.release_date : item.first_air_date,
      status: item.status,
    },
    today
  );
  const director = isMovie(item) ? item.director : undefined;
  const creators = !isMovie(item) ? item.creators : undefined;
  const topCast = item.topCast || [];
  const keywords = item.keywords;
  const imdbId = item.imdb_id;

  // Format currency - deterministic to avoid SSR hydration mismatch
  // Note: Prisma may return BigInt for large numbers, so we convert to Number
  const formatCurrency = (amount?: number | bigint): string | null => {
    if (!amount) return null;
    const num = typeof amount === "bigint" ? Number(amount) : amount;
    if (num >= 1_000_000_000) {
      const billions = num / 1_000_000_000;
      return `$${billions % 1 === 0 ? billions.toFixed(0) : billions.toFixed(1)}B`;
    }
    if (num >= 1_000_000) {
      const millions = num / 1_000_000;
      return `$${millions % 1 === 0 ? millions.toFixed(0) : millions.toFixed(1)}M`;
    }
    if (num >= 1_000) {
      const thousands = num / 1_000;
      return `$${thousands % 1 === 0 ? thousands.toFixed(0) : thousands.toFixed(1)}K`;
    }
    return `$${num}`;
  };

  const highlights = aiInsights?.spoilerFree?.highlights ?? [];
  const hasStandout = highlights.length > 0;
  const hasWatchNotes = !!(aiInsights?.spoilerFree?.bestFor?.length || aiInsights?.spoilerFree?.headsUp?.length);
  const hasVibe = !!aiSummary?.mood;
  const studios = item.production_companies;
  const networks = !isMovie(item) ? item.networks : undefined;
  const orgs = [...(networks ?? []).slice(0, 2), ...(studios ?? []).slice(0, 2)];
  const layout = overviewLayout({ hasStandout, hasNotes: hasVibe || hasWatchNotes });
  const dateValue = isMovie(item) ? item.release_date : item.first_air_date;

  return (
    <div className={cn("py-4 md:py-5 space-y-8 md:space-y-10", className)}>
      {/* Overview: ONE card, no box inside it (DESIGN.md -> Title, person and
          search pages -> Overview). What it is, what stands out, and the facts
          as icon-led cells; `overviewLayout` places the parts so the columns
          end near the same height at every width. Not the old card of nested
          tinted boxes and uppercase labels, and not the bare version that
          followed it (no icons, a narrow facts column under a blank band). */}
      <section aria-labelledby={`overview-${item.id}`} className="px-4 md:px-8 lg:px-12 space-y-4">
        <SectionHeading icon={<Info className="h-5 w-5 text-brand" aria-hidden />}>
          <span id={`overview-${item.id}`}>Overview</span>
        </SectionHeading>
        <div className={layout.card}>
          <div className={layout.main}>
            {/* What it is */}
            <div className={layout.text}>
              {item.genres && item.genres.length > 0 && (
                <GenreList genres={item.genres} mediaType={mediaType} size="sm" maxVisible={5} />
              )}
              {item.overview && (
                <p className={cn(layout.measure, "text-sm md:text-base leading-relaxed text-foreground/90")}>
                  {item.overview}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <CountryLanguageBadges
                  originCountry={item.origin_country}
                  originalLanguage={item.original_language}
                  mediaType={mediaType}
                  size="xs"
                />
                <ContentWarningLink imdbId={imdbId} size="xs" />
              </div>
              {/* Keywords (TMDB) — fewer on mobile to cut vertical scroll. */}
              {keywords && keywords.length > 0 && (
                <KeywordsList keywords={keywords} mediaType={mediaType} maxVisible={isMobileView ? 5 : 10} />
              )}
            </div>

            {/* What stands out */}
            {hasStandout && (
              <div className={layout.standout}>
                <StandoutAspects highlights={highlights} maxItems={4} />
              </div>
            )}
          </div>

          {/* The facts, then the vibe and who it is for, then the logos */}
          <div className={layout.side}>
            <div className={layout.facts}>
              {isMovie(item) && director && (
                <Link href={getMediaPath("person", director.id, director.name)} className="group flex items-center gap-3">
                  <span className="relative h-10 w-10 flex-shrink-0 overflow-hidden rounded-full bg-muted ring-1 ring-border">
                    {director.profile_path ? (
                      <Image
                        src={`https://image.tmdb.org/t/p/w45${director.profile_path}`}
                        alt=""
                        fill
                        className="object-cover"
                        unoptimized
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center text-xs font-medium text-muted-foreground">
                        {director.name.charAt(0)}
                      </span>
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-medium text-muted-foreground">Director</span>
                    <span className="block truncate text-sm font-semibold transition-colors group-hover:text-brand">
                      {director.name}
                    </span>
                  </span>
                </Link>
              )}
              {!isMovie(item) && creators && creators.length > 0 && (
                <div className="flex items-center gap-3">
                  <div className="flex -space-x-2">
                    {creators.slice(0, 2).map((c) => (
                      <Link
                        key={c.id}
                        href={getMediaPath("person", c.id, c.name)}
                        className="relative h-10 w-10 flex-shrink-0 overflow-hidden rounded-full bg-muted ring-2 ring-card"
                      >
                        {c.profile_path ? (
                          <Image src={`https://image.tmdb.org/t/p/w45${c.profile_path}`} alt={c.name} fill className="object-cover" unoptimized />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center text-xs font-medium text-muted-foreground">
                            {c.name.charAt(0)}
                          </span>
                        )}
                      </Link>
                    ))}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-muted-foreground">{creators.length > 1 ? "Creators" : "Creator"}</p>
                    <p className="truncate text-sm font-semibold">{creators.map((c) => c.name).join(", ")}</p>
                  </div>
                </div>
              )}

              {/* Icon-led cells, as many 8.5rem+ columns as fit; with few facts in a
                  wide column the cells share the width instead of leaving a gap */}
              <dl className="grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-x-6 gap-y-4">
                {dateValue && release.dateLabel && (
                  <FactCell icon={CalendarDays} label={release.dateLabel}>
                    {formatDate(dateValue)}
                  </FactCell>
                )}
                {isMovie(item) && item.runtime ? (
                  <FactCell icon={Clock} label="Runtime">
                    {formatRuntime(item.runtime)}
                  </FactCell>
                ) : null}
                {!isMovie(item) && item.status && (
                  <FactCell icon={Activity} label="Status">
                    <SeriesStatusText
                      status={item.status}
                      inProduction={item.in_production}
                      nextAirDate={item.next_air_date}
                      today={today}
                    />
                  </FactCell>
                )}
                {isMovie(item) && item.status && (
                  <FactCell icon={Activity} label="Status">
                    {item.status}
                  </FactCell>
                )}
                {!isMovie(item) && item.number_of_seasons ? (
                  <FactCell icon={Layers} label="Seasons">
                    {item.number_of_seasons}
                  </FactCell>
                ) : null}
                {!isMovie(item) && item.number_of_episodes ? (
                  <FactCell icon={ListVideo} label="Episodes">
                    {item.number_of_episodes}
                  </FactCell>
                ) : null}
                {isMovie(item) && item.budget ? (
                  <FactCell icon={Banknote} label="Budget">
                    {formatCurrency(item.budget)}
                  </FactCell>
                ) : null}
                {isMovie(item) && item.revenue ? (
                  <FactCell icon={Coins} label="Revenue">
                    {formatCurrency(item.revenue)}
                  </FactCell>
                ) : null}
              </dl>
            </div>

            {/* The AI mood, then who it is for and what to know first */}
            {(hasVibe || hasWatchNotes) && (
              <div className={layout.notes}>
                {aiSummary?.mood && <MoodCells mood={aiSummary.mood} />}
                {hasWatchNotes && (
                  <WatchNotes bestFor={aiInsights?.spoilerFree?.bestFor} headsUp={aiInsights?.spoilerFree?.headsUp} />
                )}
              </div>
            )}

            {/* Networks (series) and studios: their logos, one quiet row */}
            {orgs.length > 0 && (
              <div className={cn(layout.logos, "flex flex-wrap items-center gap-x-4 gap-y-2")}>
                {orgs.map((org) =>
                  org.logo_path ? (
                    <Image
                      key={`${org.id}-${org.name}`}
                      src={`https://image.tmdb.org/t/p/w300${org.logo_path}`}
                      alt={org.name}
                      title={org.name}
                      width={80}
                      height={32}
                      className="h-4 object-contain opacity-70 brightness-0 dark:invert"
                      style={{ width: "auto" }}
                      unoptimized
                    />
                  ) : (
                    <span key={`${org.id}-${org.name}`} className="text-xs font-medium text-muted-foreground">
                      {org.name}
                    </span>
                  )
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Admin-only tools - subtle footer (only renders for admins) */}
      <div className="px-4 md:px-8 lg:px-12">
        <AdminToolsFooter tmdbId={item.id} mediaType={mediaType} />
      </div>

      {/* Cast Carousel - Full width, using unified MediaScroller */}
      {topCast.length > 0 && (
        <MediaScroller
          title="Top Cast"
          titleIcon={<Users className="h-5 w-5 text-brand" />}
          gap="gap-4 md:gap-6"
        >
          {topCast.map((cast) => (
            <CastCard key={cast.id} cast={cast} />
          ))}
        </MediaScroller>
      )}
    </div>
  );
}
