import { Eye, ThumbsDown, ThumbsUp } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AudiencePulse } from "./audience-pulse";

/** The row's height, kept while the numbers load so nothing under it moves. */
const ROW = "flex h-5 min-w-0 items-center gap-4 whitespace-nowrap";

/**
 * The audience line of the theater caption (DESIGN.md -> Title pages ->
 * Videos): how people took the video at a glance (the liked share as the
 * number, a thin two-part bar, liked then a gap then disliked, and both counts)
 * followed by its views. Like the rest of the caption it uses theme colours
 * under the stage and white over it from 1280px (`xl:`, the over-imagery
 * exception). The meaning never rests on colour: the percent says "liked" and
 * each count has its thumb.
 *
 * Presentational: the numbers come from `audiencePulse` (pure, tested).
 * `reserve` holds the row's height while the stats are on their way; with
 * nothing to show and nothing pending it renders nothing.
 */
export function AudiencePulseBar({
  pulse,
  views,
  reserve = false,
  className,
}: {
  pulse: AudiencePulse | null;
  /** Compact view count ("2.5M"), or null when unknown. */
  views?: string | null;
  reserve?: boolean;
  className?: string;
}) {
  if (!pulse && !views) {
    return reserve ? <div aria-hidden className={cn(ROW, className)} data-pulse="pending" /> : null;
  }

  return (
    <div
      className={cn(
        ROW,
        "text-xs font-medium text-muted-foreground xl:text-white/70",
        "animate-in fade-in duration-300 motion-reduce:animate-none",
        className
      )}
      data-pulse={pulse ? "" : "views-only"}
    >
      {pulse && (
        <span role="img" aria-label={pulse.label} className="flex min-w-0 items-center gap-3">
          <span className="flex flex-shrink-0 items-baseline gap-1">
            <span className="text-sm font-semibold tabular-nums tracking-tight text-foreground xl:text-base xl:text-white">
              {pulse.likedPercent}%
            </span>
            liked
          </span>
          <span aria-hidden className="flex h-1 w-28 min-w-8 gap-0.5 sm:w-32 xl:w-40">
            <span
              className="h-full basis-0 rounded-full bg-foreground xl:bg-white"
              style={{ flexGrow: pulse.likedShare }}
            />
            <span
              className="h-full min-w-1 basis-0 rounded-full bg-foreground/25 xl:bg-white/30"
              style={{ flexGrow: 1 - pulse.likedShare }}
            />
          </span>
          <span className="flex flex-shrink-0 items-center gap-2.5 tabular-nums">
            <span className="inline-flex items-center gap-1">
              <ThumbsUp className="h-3.5 w-3.5" aria-hidden />
              {pulse.likes}
            </span>
            <span className="inline-flex items-center gap-1">
              <ThumbsDown className="h-3.5 w-3.5" aria-hidden />
              {pulse.dislikes}
            </span>
          </span>
        </span>
      )}
      {views && (
        <span className="inline-flex flex-shrink-0 items-center gap-1 tabular-nums">
          <Eye className="h-3.5 w-3.5" aria-hidden />
          {views} views
        </span>
      )}
    </div>
  );
}
