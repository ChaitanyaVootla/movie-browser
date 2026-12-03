/**
 * DeepDiveSection - trivia, insights and behind-the-scenes facts.
 *
 * DESIGN.md -> Title, person and search pages -> Insight lists. A plain
 * `SectionHeading` and the facts as a quiet editorial list: each fact one
 * sentence in body type at a reading measure (tracks of 22 to 38rem, as many
 * as fit), separated by hairlines. The first fact leads, one step larger. The
 * kind of fact ("Trivia", "Behind the scenes") is a muted word at the start of
 * the sentence, never a badge. Spoiler facts stay gated exactly as before.
 *
 * It used to be a framed panel with a gradient icon tile, a subline restating
 * the heading, and nested boxes each with a coloured icon tile (cyan, amber,
 * rose, violet) and an uppercase label: the tells of generated UI.
 */

"use client";

import { useState, useEffect, startTransition } from "react";
import { useUserStore } from "@/stores/user";
import { SectionHeading } from "@/components/features/layout/section-heading";
import { cn } from "@/lib/utils";

/** The kind of fact, in sentence case (the AI subcategory). */
const KIND_LABELS: Record<string, string> = {
  trivia: "Trivia",
  insight: "Insight",
  memorable: "Memorable",
  cultural: "Culture",
};

/** How much a gated fact gives away, in words (no hue: spoilers are not a danger state). */
const SPOILER_LABELS: Record<string, string> = {
  none: "",
  mild: "minor spoiler",
  moderate: "spoiler",
  heavy: "major spoiler",
};

interface DeepDiveItem {
  subcategory: string;
  text: string;
  spoilerLevel: string;
}

/**
 * Items arrive with DB enum levels (FREE/LIGHT/HEAVY) from both the RSC and
 * the SSE stream; map them to the UI vocabulary. Unknown values are treated
 * as spoilers (gated) rather than leaking text.
 */
function normalizeSpoilerLevel(level: string): "none" | "mild" | "moderate" | "heavy" {
  switch (level?.toLowerCase()) {
    case "":
    case "none":
    case "free":
      return "none";
    case "mild":
    case "light":
      return "mild";
    case "moderate":
      return "moderate";
    default:
      return "heavy";
  }
}

interface DeepDiveSectionProps {
  items: DeepDiveItem[];
  className?: string;
  defaultExpanded?: boolean;
  maxCollapsedItems?: number;
  /** When true, show all items expanded with spoilers revealed (user marked as watched) */
  isWatched?: boolean;
  /** TMDB ID — used to auto-detect watched status from user store if isWatched not passed */
  mediaId?: number;
}

/** The kind as a muted word, then the sentence (or the reveal control). */
function FactItem({
  item,
  autoReveal = false,
  lead = false,
}: {
  item: DeepDiveItem;
  autoReveal?: boolean;
  lead?: boolean;
}) {
  const [revealed, setRevealed] = useState(autoReveal);
  const kind = KIND_LABELS[item.subcategory] ?? item.subcategory;
  const level = normalizeSpoilerLevel(item.spoilerLevel);
  const spoiler = SPOILER_LABELS[level];
  const gated = level !== "none" && !revealed;

  return (
    <li
      className={cn(
        "border-t border-border py-3 leading-relaxed",
        lead ? "text-base md:text-lg text-foreground" : "text-sm 2xl:text-base text-foreground/85"
      )}
    >
      <span className="font-medium text-muted-foreground">
        {kind}
        {spoiler && `, ${spoiler}`}.
      </span>{" "}
      {gated ? (
        <button
          type="button"
          onClick={() => setRevealed(true)}
          className="-my-2 inline-flex min-h-10 items-center text-muted-foreground underline decoration-dotted underline-offset-4 transition-colors hover:text-foreground md:min-h-0"
        >
          Reveal
        </button>
      ) : (
        <>
          {item.text}
          {level !== "none" && (
            <>
              {" "}
              <button
                type="button"
                onClick={() => setRevealed(false)}
                className="text-xs text-muted-foreground underline decoration-dotted underline-offset-4 hover:text-foreground"
              >
                Hide
              </button>
            </>
          )}
        </>
      )}
    </li>
  );
}

export function DeepDiveSection({
  items,
  className,
  defaultExpanded = false,
  maxCollapsedItems = 3,
  isWatched: isWatchedProp,
  mediaId,
}: DeepDiveSectionProps) {
  const storeWatched = useUserStore((s) => (mediaId ? s.isWatched(mediaId) : false));
  const isWatched = isWatchedProp ?? storeWatched;
  const [isExpanded, setIsExpanded] = useState(defaultExpanded || isWatched);

  // Auto-expand when user marks as watched
  useEffect(() => {
    if (isWatched) startTransition(() => setIsExpanded(true));
  }, [isWatched]);

  if (!items?.length) return null;

  const spoilerFreeItems = items.filter((item) => normalizeSpoilerLevel(item.spoilerLevel) === "none");
  const spoilerItems = items.filter((item) => normalizeSpoilerLevel(item.spoilerLevel) !== "none");

  // Collapsed: only spoiler-free facts, up to max (unchanged gating).
  const displayItems = isExpanded ? items : spoilerFreeItems.slice(0, maxCollapsedItems);
  const hasMoreItems = spoilerFreeItems.length > maxCollapsedItems || spoilerItems.length > 0;
  const hiddenCount = items.length - displayItems.length;
  const hiddenSpoilers = isExpanded ? 0 : spoilerItems.length;

  return (
    <section className={cn("px-4 md:px-8 lg:px-12 space-y-3", className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <SectionHeading>Deep dive</SectionHeading>
        {hasMoreItems && (
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            aria-expanded={isExpanded}
            className="inline-flex min-h-10 items-center text-sm text-muted-foreground transition-colors hover:text-foreground md:min-h-8"
          >
            {isExpanded
              ? "Show fewer"
              : `Show ${hiddenCount} more${hiddenSpoilers > 0 ? `, ${hiddenSpoilers} with spoilers` : ""}`}
          </button>
        )}
      </div>

      {displayItems.length > 0 ? (
        // Tracks of 22 to 38rem (about 60 to 75 characters a line), as many as
        // fit: one on a phone, two or three on a desktop, four at 2560px.
        <ul className="grid gap-x-12 sm:grid-cols-[repeat(auto-fill,minmax(min(22rem,100%),38rem))]">
          {displayItems.map((item, index) => (
            <FactItem
              key={`${item.subcategory}-${index}`}
              item={item}
              autoReveal={isWatched}
              lead={index === 0 && normalizeSpoilerLevel(item.spoilerLevel) === "none"}
            />
          ))}
        </ul>
      ) : (
        // Every fact is a spoiler: say so in one line instead of an empty block.
        <p className="text-sm text-muted-foreground">
          {spoilerItems.length} {spoilerItems.length === 1 ? "fact gives" : "facts give"} away the
          story.{" "}
          <button
            type="button"
            onClick={() => setIsExpanded(true)}
            className="underline decoration-dotted underline-offset-4 hover:text-foreground"
          >
            Show {spoilerItems.length === 1 ? "it" : "them"}
          </button>
        </p>
      )}
    </section>
  );
}
