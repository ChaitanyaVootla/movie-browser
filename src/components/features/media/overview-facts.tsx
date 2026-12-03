"use client";

import type { ReactNode } from "react";
import { Contrast, Flame, Gauge, HeartPulse, type LucideIcon } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { isAfterToday } from "@/lib/release-state";
import type { AISummary } from "@/types";

/*
 * The facts of a title page's overview (DESIGN.md -> Title, person and search
 * pages -> Overview). One cell recipe for every fact: a small muted icon and
 * the label on one line, the value under it. Monochrome: the icon is in the
 * label's colour, never on a tinted tile, never a hue per value.
 *
 * Two earlier versions, both rejected: a 2x2 grid of tinted boxes with
 * uppercase labels and a colour per mood value (generated-looking), then plain
 * label / value rows with no icons in one narrow column (hard to scan, and the
 * column ran far below the text beside it).
 */

/** The icon recipe every fact, note and insight label uses. */
export const FACT_ICON = "size-3.5 shrink-0";

/** One fact: icon + label, then the value. Must sit inside a `<dl>`. */
export function FactCell({
  icon: Icon,
  label,
  children,
  wrap = false,
  className,
}: {
  icon: LucideIcon;
  label: string;
  children: ReactNode;
  /** Let a long value wrap (lists); short values truncate. */
  wrap?: boolean;
  className?: string;
}) {
  if (children == null || children === "" || children === false) return null;
  return (
    <div className={cn("min-w-0", className)}>
      <dt className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Icon aria-hidden className={FACT_ICON} />
        {label}
      </dt>
      <dd className={cn("mt-1 text-sm font-medium text-foreground", wrap ? "leading-relaxed" : "truncate")}>
        {children}
      </dd>
    </div>
  );
}

const MOOD_TIPS: Record<string, Record<string, string>> = {
  pacing: {
    fast: "Quick cuts, lots of action, keeps you on the edge",
    steady: "Balanced rhythm with room to breathe",
    slow: "Deliberate, contemplative storytelling",
  },
  intensity: {
    high: "Gripping and tense throughout",
    medium: "Engaging with peaks of tension",
    low: "Relaxed and easygoing",
  },
  tone: {
    dark: "Serious, grim themes and atmosphere",
    light: "Upbeat, optimistic, or comedic",
    mixed: "Balances lighter and heavier moments",
  },
  emotional: {
    heavy: "Emotionally intense, may leave you thinking",
    medium: "Emotionally engaging without overwhelming",
    light: "Easy watch, won't weigh on you",
  },
};

const MOOD_CELLS: Array<{ key: keyof AISummary["mood"]; label: string; icon: LucideIcon }> = [
  { key: "pacing", label: "Pace", icon: Gauge },
  { key: "intensity", label: "Intensity", icon: Flame },
  { key: "tone", label: "Tone", icon: Contrast },
  { key: "emotional", label: "Feel", icon: HeartPulse },
];

/**
 * The mood as four fact cells under a plain "Vibe": four across when the
 * column is 24rem or wider (this root is the `@container`), 2x2 below. The
 * explanation is a tooltip and screen-reader text, so it stays in the HTML.
 */
export function MoodCells({ mood }: { mood: AISummary["mood"] }) {
  return (
    <div className="@container space-y-3">
      <h3 className="text-sm font-semibold text-foreground">Vibe</h3>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 @sm:grid-cols-4">
        {MOOD_CELLS.map(({ key, label, icon }) => {
          const value = mood[key];
          if (!value) return null;
          const tip = MOOD_TIPS[key]?.[value] ?? "";
          return (
            <FactCell key={key} icon={icon} label={label}>
              {tip ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className="cursor-help capitalize underline decoration-dotted decoration-muted-foreground/50 underline-offset-4">
                      {value}
                      <span className="sr-only">: {tip}</span>
                    </span>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="max-w-[200px] text-center">
                    <p>{tip}</p>
                  </TooltipContent>
                </Tooltip>
              ) : (
                <span className="capitalize">{value}</span>
              )}
            </FactCell>
          );
        })}
      </dl>
    </div>
  );
}

/**
 * A series' status in words ("Airing", "Returning", "Ended"...). A green dot
 * only for a show with an episode still to come: availability is the one go/stop
 * meaning `--success` exists for (DESIGN.md -> Colors). No pill, no hue per status.
 */
export function seriesStatusLabel(
  status: string,
  inProduction: boolean | undefined,
  nextAirDate: string | undefined,
  today: string | null
): { label: string; live: boolean } {
  const upcoming = !!today && isAfterToday(nextAirDate, today);
  switch (status) {
    case "Returning Series":
      return upcoming
        ? { label: "Airing", live: true }
        : { label: inProduction ? "Ongoing" : "Returning", live: false };
    case "Canceled":
      return { label: "Cancelled", live: false };
    default:
      return { label: status, live: false };
  }
}

export function SeriesStatusText(props: {
  status: string;
  inProduction?: boolean;
  nextAirDate?: string;
  today: string | null;
}) {
  const { label, live } = seriesStatusLabel(props.status, props.inProduction, props.nextAirDate, props.today);
  return (
    <span className="inline-flex items-center gap-1.5">
      {live && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-success" />}
      {label}
    </span>
  );
}
