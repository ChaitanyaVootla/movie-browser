"use client";

import { Users } from "lucide-react";
import { cn, getMediaPath } from "@/lib/utils";
import { SectionHeading } from "@/components/features/layout/section-heading";
import { FactRow, MoodRows, SeriesStatusText } from "./overview-facts";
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
  const hasNotes = !!(aiInsights?.spoilerFree?.bestFor?.length || aiInsights?.spoilerFree?.headsUp?.length);
  const studios = item.production_companies;
  const networks = !isMovie(item) ? item.networks : undefined;

  return (
    <div className={cn("py-4 md:py-5 space-y-8 md:space-y-10", className)}>
      {/* Overview, unboxed (DESIGN.md -> Title, person and search pages ->
          Overview). Typography and spacing carry it: what it is (a reading
          measure), what stands out, and the facts column on the right. Below
          lg it is one column; from lg the facts sit beside the text; from 2xl
          the standout list takes the middle so a wide screen has no blank band.
          It was a bordered card holding nested tinted boxes, icon tiles and
          uppercase labels. */}
      <section className="px-4 md:px-8 lg:px-12 grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem] 2xl:grid-cols-[minmax(0,68ch)_minmax(0,1fr)_22rem]">
        {/* What it is */}
        <div className="min-w-0 space-y-4 lg:col-start-1 lg:row-start-1">
          <SectionHeading>Overview</SectionHeading>
          {item.genres && item.genres.length > 0 && (
            <GenreList genres={item.genres} mediaType={mediaType} size="sm" maxVisible={5} />
          )}
          {item.overview && (
            <p className="max-w-[72ch] text-sm md:text-base leading-relaxed text-foreground/90">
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

        {/* What stands out + who it is for */}
        {hasStandout && (
          <div className="min-w-0 lg:col-start-1 lg:row-start-2 2xl:col-start-2 2xl:row-start-1 2xl:pt-12">
            <StandoutAspects highlights={highlights} maxItems={4} />
          </div>
        )}

        {/* The facts: a hairline on the left from lg, no box */}
        <aside className="min-w-0 space-y-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:border-l lg:border-border lg:pl-8 2xl:col-start-3 2xl:row-span-1">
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
                <span className="block text-sm text-muted-foreground">Director</span>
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
                    className="relative h-10 w-10 flex-shrink-0 overflow-hidden rounded-full bg-muted ring-2 ring-background"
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
                <p className="text-sm text-muted-foreground">{creators.length > 1 ? "Creators" : "Creator"}</p>
                <p className="truncate text-sm font-semibold">{creators.map((c) => c.name).join(", ")}</p>
              </div>
            </div>
          )}

          {/* Two columns on a phone (half the height), one beside the text from lg */}
          <dl className="grid grid-cols-2 gap-x-6 lg:grid-cols-1">
            {isMovie(item) && item.release_date && release.dateLabel && (
              <FactRow label={release.dateLabel} value={formatDate(item.release_date)} />
            )}
            {!isMovie(item) && item.first_air_date && release.dateLabel && (
              <FactRow label={release.dateLabel} value={formatDate(item.first_air_date)} />
            )}
            {isMovie(item) && item.runtime ? <FactRow label="Runtime" value={formatRuntime(item.runtime)} /> : null}
            {!isMovie(item) && item.status && (
              <FactRow
                label="Status"
                value={
                  <SeriesStatusText
                    status={item.status}
                    inProduction={item.in_production}
                    nextAirDate={item.next_air_date}
                    today={today}
                  />
                }
              />
            )}
            {isMovie(item) && item.status && <FactRow label="Status" value={item.status} />}
            {!isMovie(item) && item.number_of_seasons ? (
              <FactRow label="Seasons" value={item.number_of_seasons} />
            ) : null}
            {!isMovie(item) && item.number_of_episodes ? (
              <FactRow label="Episodes" value={item.number_of_episodes} />
            ) : null}
            {isMovie(item) && item.budget ? <FactRow label="Budget" value={formatCurrency(item.budget)} /> : null}
            {isMovie(item) && item.revenue ? <FactRow label="Revenue" value={formatCurrency(item.revenue)} /> : null}
          </dl>

          {/* AI mood: four plain rows, not tinted tiles */}
          {aiSummary?.mood && <MoodRows mood={aiSummary.mood} />}

          {/* Who it is for, and what to know first: two plain lines */}
          {hasNotes && (
            <WatchNotes bestFor={aiInsights?.spoilerFree?.bestFor} headsUp={aiInsights?.spoilerFree?.headsUp} />
          )}

          {/* Networks (series) and studios: their logos, one quiet row */}
          {((networks && networks.length > 0) || (studios && studios.length > 0)) && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {[...(networks ?? []).slice(0, 2), ...(studios ?? []).slice(0, 2)].map((org) =>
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
        </aside>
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
