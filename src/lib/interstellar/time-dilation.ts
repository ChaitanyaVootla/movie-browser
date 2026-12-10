/**
 * Time on Miller's planet, and what a non-spinning black hole could do instead.
 * Pure, so the calculator and its tests share one set of numbers.
 */

/** A Julian year, the astronomer's year: 365.25 days. */
export const HOURS_PER_YEAR = 365.25 * 24;

/** How many Earth hours pass per hour on the planet, for a ratio given as "1 hour = N years". */
export function dilationFactor(yearsPerHour: number): number {
  return yearsPerHour * HOURS_PER_YEAR;
}

/** Earth hours that pass while `planetHours` pass on the planet. */
export function earthHoursFor(planetHours: number, yearsPerHour: number): number {
  return planetHours * dilationFactor(yearsPerHour);
}

/** Planet hours that pass while `earthHours` pass on Earth. */
export function planetHoursFor(earthHours: number, yearsPerHour: number): number {
  return earthHours / dilationFactor(yearsPerHour);
}

/** Innermost stable circular orbit of a non-spinning hole, in horizon radii. */
export const ISCO_RS = 3;

/**
 * How many times slower a clock on a circular orbit at `rRs` horizon radii
 * ticks than one far away, around a NON-spinning hole: 1 / sqrt(1 - 3 r_s / 2r).
 * It counts gravity and the orbital speed together. Below the photon sphere
 * (1.5 r_s) there is no circular orbit at all; null there.
 */
export function orbitSlowdown(rRs: number): number | null {
  if (!(rRs > 1.5)) return null;
  return 1 / Math.sqrt(1 - 3 / (2 * rRs));
}

export interface Span {
  years: number;
  days: number;
  hours: number;
  minutes: number;
}

/** Splits a number of hours into whole years (Julian), days, hours and minutes. */
export function splitHours(totalHours: number): Span {
  const safe = Number.isFinite(totalHours) && totalHours > 0 ? totalHours : 0;
  let minutes = Math.round(safe * 60);
  const perYear = HOURS_PER_YEAR * 60;
  const years = Math.floor(minutes / perYear);
  minutes -= Math.round(years * perYear);
  const days = Math.floor(minutes / (24 * 60));
  minutes -= days * 24 * 60;
  const hours = Math.floor(minutes / 60);
  minutes -= hours * 60;
  return { years, days, hours, minutes: Math.max(0, minutes) };
}

const number = new Intl.NumberFormat("en-US");

function unit(count: number, one: string, many: string): string {
  return `${number.format(count)} ${count === 1 ? one : many}`;
}

/**
 * A span in words, largest units first, at most `parts` of them, zero parts
 * left out: "23 years, 0 days" never appears; "23 years" does.
 */
export function formatSpan(totalHours: number, parts = 2): string {
  const span = splitHours(totalHours);
  const all: [number, string, string][] = [
    [span.years, "year", "years"],
    [span.days, "day", "days"],
    [span.hours, "hour", "hours"],
    [span.minutes, "minute", "minutes"],
  ];
  const first = all.findIndex(([count]) => count > 0);
  if (first < 0) return "less than a minute";
  return all
    .slice(first, first + parts)
    .filter(([count]) => count > 0)
    .map(([count, one, many]) => unit(count, one, many))
    .join(", ");
}

/** "61,362" for the film's ratio. */
export function formatFactor(factor: number): string {
  if (factor >= 100) return number.format(Math.round(factor));
  return factor.toFixed(2);
}

/** A stretch of time as people say it: "23 years, 4 months, 8 days". */
export interface SpanParts {
  years?: number;
  /** A twelfth of a Julian year each. */
  months?: number;
  days?: number;
  hours?: number;
  minutes?: number;
}

/** The length of a span in hours. */
export function hoursOf(span: SpanParts): number {
  return (
    (span.years ?? 0) * HOURS_PER_YEAR +
    ((span.months ?? 0) * HOURS_PER_YEAR) / 12 +
    (span.days ?? 0) * 24 +
    (span.hours ?? 0) +
    (span.minutes ?? 0) / 60
  );
}
