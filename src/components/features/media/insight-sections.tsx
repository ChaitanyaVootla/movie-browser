/**
 * AI Insight Sections
 *
 * WatchNotes - "Best for" and "Heads up" as two fact cells (DESIGN.md -> Title,
 * person and search pages -> Overview): a muted icon and the label, then the
 * values comma-separated in the foreground; each value's sentence is a tooltip
 * and screen-reader text, so it stays in the HTML. Side by side when the column
 * is 32rem or wider, stacked below.
 *
 * It used to be a bordered box with an icon before every value and "Heads up"
 * in amber: the site is monochrome with one brand accent, and amber is not a
 * warning colour here (DESIGN.md -> Colors). The heads-up icon is muted too.
 */

import { ThumbsUp, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { FactCell } from "./overview-facts";

// =============================================================================
// SHARED TYPES
// =============================================================================

interface InsightItem {
  subcategory: string;
  text: string;
}

// =============================================================================
// LABELS
// =============================================================================

export const BEST_FOR_LABELS: Record<string, string> = {
  rewatch: "Rewatching",
  friends: "Friends",
  solo: "Solo",
  family: "Family",
  kids: "Kids",
  theatre: "The cinema",
  streaming: "Streaming",
  date_night: "Date night",
  background: "In the background",
  binge: "Bingeing",
};

export const HEADS_UP_LABELS: Record<string, string> = {
  violence: "Violence",
  gore: "Gore",
  disturbing: "Disturbing scenes",
  triggers: "Triggers",
  sad: "Emotional",
  jumpscares: "Jump scares",
  language: "Language",
  sexual: "Sexual content",
  drugs: "Drug use",
};

// =============================================================================
// WATCH NOTES - Combined Best For + Heads Up
// =============================================================================

interface WatchNotesProps {
  bestFor?: InsightItem[];
  headsUp?: InsightItem[];
  className?: string;
}

function NoteValues({ items, labels }: { items: InsightItem[]; labels: Record<string, string> }) {
  const shown = items.slice(0, 4);
  return (
    <>
      {shown.map((item, index) => (
        <span key={`${item.subcategory}-${index}`}>
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="cursor-help underline decoration-dotted decoration-muted-foreground/50 underline-offset-4">
                {labels[item.subcategory] ?? item.subcategory}
                {/* Tooltip content isn't in the DOM until hover: keep the AI
                    sentence crawlable / readable as visually hidden text */}
                <span className="sr-only">: {item.text}</span>
              </span>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="max-w-[240px] text-center">
              <p className="text-xs">{item.text}</p>
            </TooltipContent>
          </Tooltip>
          {index < shown.length - 1 && ", "}
        </span>
      ))}
    </>
  );
}

export function WatchNotes({ bestFor, headsUp, className }: WatchNotesProps) {
  const hasBestFor = !!bestFor && bestFor.length > 0;
  const hasHeadsUp = !!headsUp && headsUp.length > 0;
  if (!hasBestFor && !hasHeadsUp) return null;

  return (
    <div className={cn("@container", className)}>
      <dl className="grid gap-x-6 gap-y-4 @lg:grid-cols-2">
        {hasBestFor && (
          <FactCell icon={ThumbsUp} label="Best for" wrap>
            <NoteValues items={bestFor} labels={BEST_FOR_LABELS} />
          </FactCell>
        )}
        {hasHeadsUp && (
          <FactCell icon={TriangleAlert} label="Heads up" wrap>
            <NoteValues items={headsUp} labels={HEADS_UP_LABELS} />
          </FactCell>
        )}
      </dl>
    </div>
  );
}

// =============================================================================
// LEGACY EXPORTS - Keep for backward compatibility
// =============================================================================

interface BestForSectionProps {
  items: InsightItem[];
  className?: string;
}

/**
 * @deprecated Use WatchNotes instead
 */
export function BestForSection({ items, className }: BestForSectionProps) {
  return <WatchNotes bestFor={items} className={className} />;
}

interface HeadsUpSectionProps {
  items: InsightItem[];
  className?: string;
}

/**
 * @deprecated Use WatchNotes instead
 */
export function HeadsUpSection({ items, className }: HeadsUpSectionProps) {
  return <WatchNotes headsUp={items} className={className} />;
}
