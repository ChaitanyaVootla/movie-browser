"use client";

import { useMemo } from "react";
import { Sparkles } from "lucide-react";
import { MediaCard } from "@/components/features/movie/media-card";
import { MediaScroller } from "@/components/features/media/media-scroller";
import { categorizeCredits, deduplicateCredits } from "@/lib/person-credits";
import { useToday } from "@/hooks/use-today";
import { daysSince, formatMonthYear } from "@/lib/release-state";
import type { MovieListItem, SeriesListItem } from "@/types";
import type { LightPersonCastCredit, LightPersonCrewCredit } from "@/types/client-props";

type Credit = LightPersonCastCredit | LightPersonCrewCredit;

interface UpcomingLatestSectionProps {
  castCredits: LightPersonCastCredit[];
  crewCredits: LightPersonCrewCredit[];
  className?: string;
  /**
   * The day the server rendered the page ("YYYY-MM-DD"). Which credits count as
   * upcoming, and the "In 2 weeks" labels, come from it until mount and from
   * the viewer's own day after: this page is cached for a day (see useToday).
   */
  ssrDay: string;
}

// Max number of latest items to show
const MAX_LATEST = 5;

// Convert credit to MovieListItem/SeriesListItem (light version - no overview)
function creditToListItem(credit: Credit): MovieListItem | SeriesListItem {
  if (credit.media_type === "movie") {
    return {
      id: credit.id,
      title: credit.title || "",
      poster_path: credit.poster_path,
      backdrop_path: credit.backdrop_path,
      vote_average: credit.vote_average,
      vote_count: credit.vote_count,
      release_date: credit.release_date || "",
      genre_ids: credit.genre_ids,
      popularity: credit.popularity,
      adult: credit.adult,
      media_type: "movie",
    };
  } else {
    return {
      id: credit.id,
      name: credit.name || "",
      poster_path: credit.poster_path,
      backdrop_path: credit.backdrop_path,
      vote_average: credit.vote_average,
      vote_count: credit.vote_count,
      first_air_date: credit.first_air_date || "",
      genre_ids: credit.genre_ids,
      popularity: credit.popularity,
      adult: credit.adult,
      media_type: "tv",
    };
  }
}

// Get subtitle for a credit (character or job)
function getSubtitle(credit: Credit): string {
  if ("character" in credit && credit.character) {
    return credit.character;
  }
  if ("job" in credit && credit.job) {
    return credit.job;
  }
  return "";
}

// Format date for display
function formatReleaseDate(credit: Credit, isUpcoming: boolean, today: string): string {
  const day = credit.media_type === "movie" ? credit.release_date : credit.first_air_date;
  const since = daysSince(day, today);
  if (!day || since === null) return "";

  // For upcoming items, show relative time
  if (isUpcoming) {
    const diffDays = -since;

    if (diffDays === 1) return "Tomorrow";
    if (diffDays <= 7) return `In ${diffDays} days`;
    if (diffDays <= 30) {
      const weeks = Math.ceil(diffDays / 7);
      return `In ${weeks} week${weeks === 1 ? "" : "s"}`;
    }
    if (diffDays <= 365) {
      const months = Math.ceil(diffDays / 30);
      return `In ${months} month${months === 1 ? "" : "s"}`;
    }
  }

  // Default: show month and year
  return formatMonthYear(day);
}

/**
 * UpcomingLatestSection - Shows recent and upcoming items for a person
 *
 * Combines the last 5 releases with all upcoming projects in a single scroller.
 * Order: Latest (most recent first, max 5) → Upcoming (soonest first)
 * Talk shows and news programs are filtered out.
 */
export function UpcomingLatestSection({
  castCredits,
  crewCredits,
  className,
  ssrDay,
}: UpcomingLatestSectionProps) {
  const today = useToday(ssrDay) ?? ssrDay;

  // Always wide (16:9) cards, whatever the poster/wide preference: this row is
  // a handful of titles (five latest + what is coming), so posters left most of
  // a wide screen empty (content ended at ~910px of 2000), and it sat directly
  // above "Known for", another poster row (DESIGN.md: neighbours never share a
  // card shape). Wide cards fill the width and set this row apart.
  // 420px from 1800px: five cards then span a 2174px screen, and the CDN wide
  // still is 500px wide, so the art is never shown larger than its source.
  const wideCardClass =
    "w-[240px] sm:w-[280px] md:w-[320px] lg:w-[360px] min-[112.5rem]:w-[420px] min-[140rem]:w-[480px] flex-shrink-0";

  // Combine, categorize, and merge credits
  const combinedCredits = useMemo(() => {
    // Merge cast and crew credits
    const allCredits = [...castCredits, ...crewCredits];
    const deduplicated = deduplicateCredits(allCredits);
    const { upcoming, latest } = categorizeCredits(deduplicated, today);

    // A wide card needs a still: a poster-only credit would be a grey box with
    // the title printed in it.
    const hasArt = (c: Credit) => Boolean(c.backdrop_path);

    const upcomingFiltered = upcoming.filter(hasArt);
    const latestFiltered = latest.filter(hasArt).slice(0, MAX_LATEST);

    // Combine: latest first (already sorted most recent first), then upcoming (soonest first)
    return [
      ...latestFiltered.map((credit) => ({ credit, isUpcoming: false })),
      ...upcomingFiltered.map((credit) => ({ credit, isUpcoming: true })),
    ];
  }, [castCredits, crewCredits, today]);

  // Don't render if no items
  if (combinedCredits.length === 0) {
    return null;
  }

  return (
    <MediaScroller
      title="Recent & Upcoming"
      titleIcon={<Sparkles className="h-5 w-5 text-brand" />}
      showControls={combinedCredits.length > 5}
      className={className}
    >
      {combinedCredits.map(({ credit, isUpcoming }) => {
        const subtitle = getSubtitle(credit);
        const dateLabel = formatReleaseDate(credit, isUpcoming, today);
        const fullSubtitle = subtitle
          ? dateLabel
            ? `${subtitle} • ${dateLabel}`
            : subtitle
          : dateLabel;

        return (
          <MediaCard
            key={credit.credit_id}
            shape="wide"
            item={creditToListItem(credit)}
            wideClassName={wideCardClass}
            showRating={!isUpcoming} // Hide rating for upcoming (might not exist)
            subtitle={fullSubtitle}
          />
        );
      })}
    </MediaScroller>
  );
}
