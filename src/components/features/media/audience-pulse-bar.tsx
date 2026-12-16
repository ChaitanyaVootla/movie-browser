import { ThumbsDown, ThumbsUp } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AudiencePulse } from "./audience-pulse";

/**
 * The audience block of the video caption (DESIGN.md -> Title pages -> Videos):
 * how people took the video. First line: the liked share and the views. Second
 * line: the bar, liked then a gap then disliked, with each count at its own end.
 * The meaning never rests on colour: the percent says "liked" and each count has
 * its thumb.
 *
 * Presentational: the numbers come from `audiencePulse` (pure, tested).
 * `reserve` holds the block's height while the stats are on their way; with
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
    // 20px + 6px + 16px: the two lines below.
    return reserve ? (
      <div aria-hidden className={cn("h-[42px]", className)} data-pulse="pending" />
    ) : null;
  }

  const text = cn(
    "text-xs font-medium tabular-nums text-muted-foreground",
    "animate-in fade-in duration-300 motion-reduce:animate-none",
    className
  );
  const viewsText = views ? `${views} views` : null;

  if (!pulse) {
    return (
      <p className={cn("flex h-5 items-center", text)} data-pulse="views-only">
        {viewsText}
      </p>
    );
  }

  return (
    <div
      role="img"
      aria-label={[pulse.label, viewsText].filter(Boolean).join(", ")}
      className={cn("flex flex-col gap-1.5 whitespace-nowrap", text)}
      data-pulse=""
    >
      <span className="flex h-5 items-baseline justify-between gap-4">
        <span>
          <span className="text-base font-semibold leading-5 tracking-tight text-foreground">
            {pulse.likedPercent}%
          </span>{" "}
          liked
        </span>
        {viewsText && <span>{viewsText}</span>}
      </span>
      <span className="flex h-4 items-center gap-2.5">
        <span className="inline-flex items-center gap-1">
          <ThumbsUp className="h-3.5 w-3.5" aria-hidden />
          {pulse.likes}
        </span>
        <span aria-hidden className="flex h-1.5 min-w-8 flex-1 gap-0.5">
          <span
            className="h-full basis-0 rounded-full bg-foreground"
            style={{ flexGrow: pulse.likedShare }}
          />
          <span
            className="h-full min-w-1.5 basis-0 rounded-full bg-foreground/25"
            style={{ flexGrow: 1 - pulse.likedShare }}
          />
        </span>
        <span className="inline-flex items-center gap-1">
          {pulse.dislikes}
          <ThumbsDown className="h-3.5 w-3.5" aria-hidden />
        </span>
      </span>
    </div>
  );
}
