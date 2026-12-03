"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { isAfterToday } from "@/lib/release-state";
import type { AISummary } from "@/types";

/*
 * The facts column of a title page's overview (DESIGN.md -> Title, person and
 * search pages -> Overview): plain label / value rows, typographic, one colour.
 * The old version drew a 2x2 grid of tinted boxes with uppercase labels for the
 * mood (a different colour per value: amber, blue, purple, rose, cyan...) and a
 * coloured pill per series status. Both read as generated decoration.
 */

/** One label / value row. `value` may be a link. */
export function FactRow({ label, value, href }: { label: string; value: ReactNode; href?: string }) {
  if (!value) return null;
  return (
    <div className="flex items-baseline justify-between gap-4 border-t border-border py-2">
      <dt className="shrink-0 text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0 truncate text-right text-sm font-medium text-foreground">
        {href ? (
          <Link href={href} className="transition-colors hover:text-brand">
            {value}
          </Link>
        ) : (
          value
        )}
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

const MOOD_ROWS: Array<{ key: keyof AISummary["mood"]; label: string }> = [
  { key: "pacing", label: "Pace" },
  { key: "intensity", label: "Intensity" },
  { key: "tone", label: "Tone" },
  { key: "emotional", label: "Feel" },
];

/** The mood as four plain rows ("Pace  Slow"); the explanation is a tooltip and screen-reader text. */
export function MoodRows({ mood }: { mood: AISummary["mood"] }) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold text-foreground">Vibe</h3>
      <dl className="grid grid-cols-2 gap-x-6">
        {MOOD_ROWS.map(({ key, label }) => {
          const value = mood[key];
          if (!value) return null;
          const tip = MOOD_TIPS[key]?.[value] ?? "";
          return (
            <div key={key} className="flex items-baseline justify-between gap-3 border-t border-border py-2">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="text-sm font-medium capitalize text-foreground">
                {tip ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="cursor-help underline decoration-dotted decoration-muted-foreground/50 underline-offset-4">
                        {value}
                        <span className="sr-only">: {tip}</span>
                      </span>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="max-w-[200px] text-center">
                      <p>{tip}</p>
                    </TooltipContent>
                  </Tooltip>
                ) : (
                  value
                )}
              </dd>
            </div>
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
