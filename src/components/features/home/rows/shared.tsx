import { TMDB_IMAGE_BASE } from "@/lib/constants";
import { cn } from "@/lib/utils";

/** Pieces the home page sections share. No clock, no locale APIs: safe under ISR. */

export function tmdbImg(path: string | null, size: string): string {
  return path ? `${TMDB_IMAGE_BASE}/${size}${path}` : "";
}

export function yearOf(date: string): string {
  return date ? date.slice(0, 4) : "";
}

export function runtimeLabel(minutes: number | null): string {
  if (!minutes) return "";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/**
 * A calendar day taken apart, with no timezone in play: "2026-12-16" is
 * { day: 16, weekday: "Wed", month: "December", year: 2026 } for every reader.
 */
export function dayParts(date: string): { day: number; weekday: string; month: string; year: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  return {
    day,
    weekday: WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()],
    month: MONTHS[month - 1] ?? "",
    year,
  };
}

/** Neutral vote chip, the same recipe as the poster cards (over imagery). */
export function VoteChip({ rating, className }: { rating: number; className?: string }) {
  if (!(rating > 0)) return null;
  return (
    <span
      className={cn(
        "rounded-full bg-black/70 px-2 py-0.5 text-xs font-semibold tabular-nums text-white",
        className
      )}
    >
      {rating.toFixed(1)}
    </span>
  );
}
