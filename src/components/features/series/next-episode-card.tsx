"use client";

import { useState } from "react";
import Image from "next/image";
import { ArrowRight, Calendar, Play, Timer, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Episode } from "@/types";
import { EpisodeModal } from "./episode-modal";
import { pickEntryEpisode } from "./entry-episode";
import { useToday } from "@/hooks/use-today";
import { daysSince, formatShortDate, isAfterToday } from "@/lib/release-state";

interface NextEpisodeCardProps {
  episode: Episode;
  type: "next" | "last";
  seriesName: string;
  className?: string;
  onClick?: () => void;
  /** Today ("YYYY-MM-DD"), or null before the day is known (see useToday). */
  today: string | null;
}

// Calculate days until/since episode. Calendar days against `today`, and the
// verb follows the date itself: a date still to come can only "air", never
// have "aired". On the day itself the next episode "airs today" and the last
// one "aired today" (we do not know the hour).
function getDaysText(airDate: string, type: "next" | "last", today: string | null): string {
  const since = today ? daysSince(airDate, today) : null;
  if (since === null) return "";
  const isUpcoming = since === 0 ? type === "next" : since < 0;
  const diffDays = Math.abs(since);

  if (diffDays === 0) return isUpcoming ? "Airs today" : "Aired today";
  if (diffDays === 1) return isUpcoming ? "Airs tomorrow" : "Aired yesterday";
  if (diffDays < 7) return isUpcoming ? `Airs in ${diffDays} days` : `Aired ${diffDays} days ago`;
  if (diffDays < 30) {
    const weeks = Math.floor(diffDays / 7);
    return isUpcoming
      ? `Airs in ${weeks} week${weeks > 1 ? "s" : ""}`
      : `Aired ${weeks} week${weeks > 1 ? "s" : ""} ago`;
  }
  return "";
}

export function NextEpisodeCard({
  episode,
  type,
  seriesName: _seriesName,
  className,
  onClick,
  today,
}: NextEpisodeCardProps) {
  const [imageError, setImageError] = useState(false);

  const isUpcoming = type === "next" && !!today && isAfterToday(episode.air_date, today);

  // The calendar day as written ("Dec 16, 2026"): toLocaleDateString on a
  // date-only string printed the day before for viewers west of UTC.
  const airDate = episode.air_date ? formatShortDate(episode.air_date) : null;

  const daysText = episode.air_date ? getDaysText(episode.air_date, type, today) : "";

  const stillUrl = episode.still_path
    ? `https://image.tmdb.org/t/p/w500${episode.still_path}`
    : null;

  return (
    <div
      className={cn(
        "relative rounded-xl overflow-hidden bg-card/50 border border-border/50",
        "group cursor-pointer hover:border-border transition-all duration-300",
        className
      )}
      onClick={onClick}
    >
      <div className="flex flex-col sm:flex-row">
        {/* Episode still image - no badge overlay */}
        <div className="relative w-full sm:w-[280px] aspect-video sm:aspect-auto sm:h-[160px] flex-shrink-0">
          {stillUrl && !imageError ? (
            <Image
              src={stillUrl}
              alt={episode.name}
              fill
              className="object-cover transition-transform duration-300 group-hover:scale-105"
              sizes="(max-width: 640px) 100vw, 280px"
              onError={() => setImageError(true)}
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center bg-muted">
              <Play className="h-8 w-8 text-muted-foreground" />
            </div>
          )}

          {/* Gradient overlay for better text contrast on mobile */}
          <div className="absolute inset-0 bg-gradient-to-t sm:bg-gradient-to-r from-transparent via-transparent to-card/80" />

          {/* Rating badge on image */}
          {episode.vote_average > 0 && !isUpcoming && (
            <Badge
              variant="secondary"
              className="absolute top-3 right-3 bg-black/60 text-white border-0 gap-1"
            >
              <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
              {episode.vote_average.toFixed(1)}
            </Badge>
          )}

          {/* Runtime on image */}
          {episode.runtime && (
            <Badge
              variant="secondary"
              className="absolute bottom-3 right-3 bg-black/60 text-white border-0 text-xs"
            >
              {episode.runtime} min
            </Badge>
          )}
        </div>

        {/* Episode info */}
        <div className="flex-1 p-4 sm:p-5 flex flex-col justify-center min-w-0">
          <div className="space-y-2">
            {/* Episode label with status badge inline */}
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-xs text-muted-foreground">
                Season {episode.season_number} • Episode {episode.episode_number}
              </p>
              {/* Subtle badge for episode type - muted colors */}
              <Badge
                variant="secondary"
                className="text-[10px] px-1.5 py-0 bg-muted/60 text-muted-foreground border-0"
              >
                {isUpcoming ? "Upcoming" : type === "next" ? "Next" : "Latest"}
              </Badge>
            </div>

            {/* Episode title */}
            <h3 className="text-lg font-semibold line-clamp-1 group-hover:text-brand transition-colors">
              {episode.name}
            </h3>

            {/* Meta info row */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
              {airDate && (
                <div className="flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>{airDate}</span>
                </div>
              )}
              {daysText && (
                <div className="flex items-center gap-1.5">
                  <Timer className="h-3.5 w-3.5" />
                  <span>{daysText}</span>
                </div>
              )}
            </div>

            {/* Overview (truncated) */}
            {episode.overview && (
              <p className="text-sm text-muted-foreground line-clamp-2 mt-1">{episode.overview}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

interface EpisodeInfoSectionProps {
  nextEpisode?: Episode | null;
  lastEpisode?: Episode | null;
  seriesId: number;
  seriesName: string;
  className?: string;
  /**
   * The day the server rendered the page ("YYYY-MM-DD"): "Upcoming" vs "Latest"
   * and "Airs in 3 days" come from it until mount, then from the viewer's own
   * day, so cached HTML and hydration print the same text (see useToday).
   */
  ssrDay?: string;
}

export function EpisodeInfoSection({
  nextEpisode,
  lastEpisode,
  seriesId,
  seriesName,
  className,
  ssrDay,
}: EpisodeInfoSectionProps) {
  const [selectedEpisode, setSelectedEpisode] = useState<Episode | null>(null);
  const today = useToday(ssrDay);

  const episode = pickEntryEpisode(nextEpisode, lastEpisode, today);
  if (!episode) return null;
  const isNext = episode === nextEpisode;
  const daysText = episode.air_date ? getDaysText(episode.air_date, isNext ? "next" : "last", today) : "";
  const airDate = episode.air_date ? formatShortDate(episode.air_date) : null;
  const still = episode.still_path ? `https://image.tmdb.org/t/p/w185${episode.still_path}` : null;

  return (
    <>
      {/* A strip in the title's entry row (beside Discussion and Reviews), the
          same shape as theirs. It used to be its own "Latest Episode" section:
          a 1,800px-wide box holding a 280px still and two short lines, and,
          for most series, the same episode as the last card of the season row
          right above it. */}
      <button
        type="button"
        onClick={() => setSelectedEpisode(episode)}
        className={cn(
          "group flex min-h-14 w-full items-center gap-3 rounded-2xl border border-border bg-card/60 px-4 py-3 text-left transition-colors hover:border-brand/40 hover:bg-card",
          className
        )}
      >
        <span className="relative h-9 w-16 shrink-0 overflow-hidden rounded-md bg-muted">
          {still ? (
            <Image
              src={still}
              alt=""
              fill
              sizes="64px"
              loading="lazy"
              className="object-cover"
              unoptimized
            />
          ) : (
            <span className="flex h-full items-center justify-center text-muted-foreground">
              <Timer className="h-4 w-4" />
            </span>
          )}
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-semibold text-foreground">
            {isNext ? "Next episode" : "New episode"}
            {/* TMDB names a not-yet-titled episode "Episode 3": the line under says that already */}
            {episode.name && !/^Episode \d+$/i.test(episode.name) ? `: ${episode.name}` : ""}
          </span>
          <span className="truncate text-xs text-muted-foreground">
            Season {episode.season_number}, episode {episode.episode_number}
            {daysText ? `, ${daysText.toLowerCase()}` : airDate ? `, ${airDate}` : ""}
          </span>
        </span>
        <ArrowRight className="ml-auto h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-brand" />
      </button>

      {/* Episode detail modal */}
      <EpisodeModal
        episode={selectedEpisode}
        seriesId={seriesId}
        seriesName={seriesName}
        seasonNumber={episode.season_number ?? 1}
        onClose={() => setSelectedEpisode(null)}
      />
    </>
  );
}
