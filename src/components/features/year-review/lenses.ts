/*
 * SPIKE: the year in review is a hub (`/year/2026`) plus one page per lens
 * (`/year/2026/box-office` and so on). The hub is one long page with a section
 * per lens (`/year/2026#box-office`); the lens page is the deep version and the
 * one search engines index. Plain data, safe to import from client components.
 */

/** Every year with a review, newest first. Each one is its own set of pages. */
export const YEARS: readonly number[] = [2026, 2025, 2024];

/**
 * The year of a route param, or null. Only the four digits of a listed year
 * pass: `Number()` alone would also take "2025.0", " 2025" and "0x7E9", and
 * each would be a second URL for the same page.
 */
export function parseYear(value: string): number | null {
  if (!/^\d{4}$/.test(value)) return null;
  const year = Number(value);
  return YEARS.includes(year) ? year : null;
}

/** The listed year before `year` and the one after it, when there is one. */
export function adjacentYears(year: number): { earlier: number | null; later: number | null } {
  const ascending = [...YEARS].sort((a, b) => a - b);
  const index = ascending.indexOf(year);
  if (index === -1) return { earlier: null, later: null };
  return { earlier: ascending[index - 1] ?? null, later: ascending[index + 1] ?? null };
}

/** The other listed years, newest first. */
export function otherYears(year: number): number[] {
  return YEARS.filter((other) => other !== year);
}

/**
 * True once the calendar year has ended (UTC). A finished year has nothing
 * still to open and no grosses still climbing, and its pages say so. Call it
 * on the server only: these pages are ISR, re-rendered at most a day late.
 */
export function isYearOver(year: number, now: Date = new Date()): boolean {
  return now.getUTCFullYear() > year;
}

/** "in 2025" for a finished year, "in 2026 so far" for the one still running. Server only, like `isYearOver`. */
export function yearSpan(year: number, now: Date = new Date()): string {
  return isYearOver(year, now) ? `in ${year}` : `in ${year} so far`;
}

export const LENS_SLUGS = [
  "box-office",
  "best",
  "countries",
  "people",
  "streaming",
  "calendar",
  "genres",
] as const;

export type LensSlug = (typeof LENS_SLUGS)[number];

export interface LensDef {
  slug: LensSlug;
  /** Short name on the pill dock. */
  label: string;
  /** The page's h1 and the hub section's h2: the phrase people search for. */
  heading: (year: number) => string;
  /** One line for the "More of the year" cards. */
  blurb: string;
}

export const LENSES: readonly LensDef[] = [
  {
    slug: "box-office",
    label: "Box office",
    heading: (year) => `Highest-grossing films of ${year}`,
    blurb: "The top 25 by worldwide gross, with budgets, returns, hits and misses.",
  },
  {
    slug: "best",
    label: "Best",
    heading: (year) => `Best films and series of ${year}`,
    blurb:
      "The 20 films and series with the highest TMDB user score, and the top film in each genre.",
  },
  {
    slug: "countries",
    label: "Countries",
    heading: (year) => `Films of ${year} by country`,
    blurb: "Each country's own cinema releases on a globe, and its five most voted films on TMDB.",
  },
  {
    slug: "people",
    label: "People",
    heading: (year) => `Busiest actors and directors of ${year}`,
    blurb: "Who turned up in the most of the year's popular films on TMDB, and who directed them.",
  },
  {
    slug: "streaming",
    label: "Streaming",
    heading: (year) => `New series of ${year} by streaming service`,
    blurb: "How many new series TMDB lists for each service, with its eight most popular.",
  },
  {
    slug: "calendar",
    label: "Calendar",
    heading: (year) => `${year} film release calendar`,
    blurb: "Every month with its six most voted films on TMDB, and the weekday films opened on.",
  },
  {
    slug: "genres",
    label: "Genres",
    heading: (year) => `Most popular film genres of ${year}`,
    blurb: "The genre mix, languages, runtimes and franchise ties of the popular films on TMDB.",
  },
];

export function getLens(slug: string): LensDef | undefined {
  return LENSES.find((lens) => lens.slug === slug);
}

export function hubPath(year: number): string {
  return `/year/${year}`;
}

export function lensPath(year: number, slug: LensSlug): string {
  return `/year/${year}/${slug}`;
}

/** A lens section on the hub, as a URL: the hub path plus the section's anchor. */
export function hubSectionPath(year: number, slug: LensSlug): string {
  return `${hubPath(year)}#${slug}`;
}

/**
 * How much of a lens a body component renders: everything on its own page, or
 * the medium cut that sits in the hub's long scroll.
 */
export type LensDepth = "full" | "hub";

export type LensPart = "title" | "figure";

/**
 * Shared-element name for one part of a lens. The hub section header and the
 * lens page header carry the same name, so the browser morphs one into the
 * other when the section's permalink is followed. A name must be unique in a document: use
 * each one once per page.
 */
export function lensTransitionName(slug: LensSlug, part: LensPart): string {
  return `lens-${slug}-${part}`;
}

export const BAR_TRANSITION_NAME = "year-lens-bar";
