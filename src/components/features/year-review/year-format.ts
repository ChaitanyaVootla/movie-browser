import { cn } from "@/lib/utils";

/* SPIKE: formatters and link classes shared by the year-in-review pages. */

export const number = new Intl.NumberFormat("en-US");

export const compactMoney = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

const shortDate = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

/** "Mar 14" for an ISO date, or null when TMDB has none. */
export function formatDay(date: string | null): string | null {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  return shortDate.format(new Date(`${date}T00:00:00Z`));
}

/** "Mar 14, TMDB 7.9": a series' premiere and its score, whichever TMDB has. */
export function premiereCaption(title: {
  date: string | null;
  score: number | null;
}): string | null {
  const day = formatDay(title.date);
  const score = title.score !== null ? `TMDB ${title.score.toFixed(1)}` : null;
  if (day && score) return `${day}, ${score}`;
  return day ?? score;
}

export function formatRuntime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest}m`;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

export function formatMultiple(multiple: number): string {
  if (multiple >= 10) return `${multiple.toFixed(0)}×`;
  if (multiple >= 1) return `${multiple.toFixed(1)}×`;
  return `${multiple.toFixed(2)}×`;
}

export function percent(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

export const focusRing =
  "rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

/** An inline text link with a 40px touch target. */
export const textLink = cn(
  focusRing,
  "inline-flex min-h-10 items-center text-foreground/85 underline-offset-4 hover:underline"
);
