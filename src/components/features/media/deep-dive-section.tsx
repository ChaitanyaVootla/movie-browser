/**
 * DeepDiveSection - trivia, insights and behind-the-scenes facts.
 *
 * DESIGN.md -> Title, person and search pages -> Insight lists. A plain
 * `SectionHeading` (with "Show N more" on its right) over ONE card holding the
 * facts. Each fact is led by its kind as a small muted icon + word ("Trivia"),
 * then the sentence in body type. The facts wrap in balanced columns sized to
 * how many there are (`viewportColumns`): two read as a compact strip, eight
 * as a grid, and a short last row grows to fill it. Spoiler facts stay gated
 * exactly as before.
 *
 * Neither extreme: not a framed panel with a gradient icon tile, a subline
 * restating the heading and nested boxes each with a coloured icon tile (cyan,
 * amber, rose, violet) and an uppercase label; not a bare text list without
 * icons that ran in narrow tracks across an otherwise empty band.
 */

"use client";

import { useState, useEffect, startTransition } from "react";
import { Clapperboard, Eye, EyeOff, Globe, Lightbulb, ScanSearch, type LucideIcon } from "lucide-react";
import { useUserStore } from "@/stores/user";
import { SectionHeading } from "@/components/features/layout/section-heading";
import { cn } from "@/lib/utils";
import { INSIGHT_ITEM, INSIGHT_LIST, viewportColumns } from "./insight-columns";

/** The kind of fact, in sentence case (the AI subcategory), and its icon. */
const KINDS: Record<string, { label: string; icon: LucideIcon }> = {
  trivia: { label: "Trivia", icon: Lightbulb },
  insight: { label: "Insight", icon: ScanSearch },
  memorable: { label: "Memorable", icon: Clapperboard },
  cultural: { label: "Culture", icon: Globe },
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

/** The kind as a small icon + word, then the sentence (or the reveal control). */
function FactItem({
  item,
  autoReveal = false,
  lead = false,
}: {
  item: DeepDiveItem;
  autoReveal?: boolean;
  /** The only fact shown: one step larger, so a lone line does not sit in an empty card. */
  lead?: boolean;
}) {
  const [revealed, setRevealed] = useState(autoReveal);
  const kind = KINDS[item.subcategory];
  const KindIcon = kind?.icon ?? Lightbulb;
  const level = normalizeSpoilerLevel(item.spoilerLevel);
  const spoiler = SPOILER_LABELS[level];
  const gated = level !== "none" && !revealed;

  return (
    <li className={INSIGHT_ITEM}>
      <p className="flex flex-wrap items-center gap-x-1.5 text-xs font-medium text-muted-foreground">
        <KindIcon aria-hidden className="size-3.5 shrink-0" />
        <span>{kind?.label ?? item.subcategory}</span>
        {spoiler && <span>· {spoiler}</span>}
      </p>
      {gated ? (
        <button
          type="button"
          onClick={() => setRevealed(true)}
          className="mt-1 inline-flex min-h-10 items-center gap-1.5 text-sm text-muted-foreground underline decoration-dotted underline-offset-4 transition-colors hover:text-foreground md:min-h-8"
        >
          <Eye aria-hidden className="size-4" />
          Reveal
        </button>
      ) : (
        <p className={cn("mt-1 leading-relaxed text-foreground/90", lead ? "text-base md:text-lg" : "text-sm")}>
          {item.text}
          {level !== "none" && (
            <>
              {" "}
              <button
                type="button"
                onClick={() => setRevealed(false)}
                className="inline-flex items-center gap-1 align-baseline text-xs text-muted-foreground underline decoration-dotted underline-offset-4 hover:text-foreground"
              >
                <EyeOff aria-hidden className="size-3 self-center" />
                Hide
              </button>
            </>
          )}
        </p>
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
    <section className={cn("px-4 md:px-8 lg:px-12 space-y-4", className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <SectionHeading icon={<Lightbulb className="h-5 w-5 text-brand" aria-hidden />}>Deep dive</SectionHeading>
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
        // One card; the facts in balanced columns: 1 on a phone, then at most
        // 2 / 3 / 4 / 5 (md / lg / 2xl / 2240px), spread so rows hold about
        // the same number. A short last row grows to fill the card.
        <div data-deep-dive-card className="rounded-xl border border-border bg-card/60 p-4 md:p-6">
          <ul className={cn(INSIGHT_LIST, viewportColumns(displayItems.length))}>
            {displayItems.map((item, index) => (
              <FactItem
                key={`${item.subcategory}-${index}`}
                item={item}
                autoReveal={isWatched}
                lead={displayItems.length === 1}
              />
            ))}
          </ul>
        </div>
      ) : (
        // Every fact is a spoiler: say so in one line instead of an empty block.
        <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
          <EyeOff aria-hidden className="size-4 shrink-0" />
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
