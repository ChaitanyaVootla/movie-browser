import { YEARS } from "@/components/features/year-review/lenses";

/**
 * "A country in a year" and "a language in a year": `/country/india/2026`,
 * `/language/telugu/2019`. One template, two scopes. This file is the fixed
 * tables and the pure rules (which slugs and years exist, which pages render,
 * which are indexed, which go in the sitemap). Plain data: safe to import from
 * client components and from scripts. The TMDB side is
 * `src/server/services/scope-year.ts`.
 */

export type ScopeType = "country" | "language";

export interface Scope {
  type: ScopeType;
  /** ISO 3166-1 country code, or TMDB's `original_language` code. */
  code: string;
  /** Display name: "South Korea", "Mandarin". */
  name: string;
  /** URL segment: lowercase ASCII, words joined by hyphens. Fixed, never derived at runtime. */
  slug: string;
  /** What its films are called in a title: "South Korean", "Mandarin". */
  adjective: string;
}

type Row = readonly [code: string, name: string, slug: string, adjective: string];

/**
 * The 47 countries the year review covers, in its order: sixteen of the larger
 * film industries, then the rest by region. Every code must exist in
 * public/data/world-ind.json (world-ind.test.ts checks this list).
 */
const COUNTRY_ROWS: readonly Row[] = [
  ["US", "United States", "united-states", "American"],
  ["IN", "India", "india", "Indian"],
  ["JP", "Japan", "japan", "Japanese"],
  ["KR", "South Korea", "south-korea", "South Korean"],
  ["GB", "United Kingdom", "united-kingdom", "British"],
  ["FR", "France", "france", "French"],
  ["CN", "China", "china", "Chinese"],
  ["ES", "Spain", "spain", "Spanish"],
  ["DE", "Germany", "germany", "German"],
  ["IT", "Italy", "italy", "Italian"],
  ["BR", "Brazil", "brazil", "Brazilian"],
  ["MX", "Mexico", "mexico", "Mexican"],
  ["TH", "Thailand", "thailand", "Thai"],
  ["ID", "Indonesia", "indonesia", "Indonesian"],
  ["PH", "Philippines", "philippines", "Filipino"],
  ["NG", "Nigeria", "nigeria", "Nigerian"],
  // Americas and Oceania
  ["CA", "Canada", "canada", "Canadian"],
  ["AR", "Argentina", "argentina", "Argentine"],
  ["CO", "Colombia", "colombia", "Colombian"],
  ["CL", "Chile", "chile", "Chilean"],
  ["AU", "Australia", "australia", "Australian"],
  ["NZ", "New Zealand", "new-zealand", "New Zealand"],
  // Europe
  ["RU", "Russia", "russia", "Russian"],
  ["SE", "Sweden", "sweden", "Swedish"],
  ["DK", "Denmark", "denmark", "Danish"],
  ["NO", "Norway", "norway", "Norwegian"],
  ["FI", "Finland", "finland", "Finnish"],
  ["NL", "Netherlands", "netherlands", "Dutch"],
  ["BE", "Belgium", "belgium", "Belgian"],
  ["PL", "Poland", "poland", "Polish"],
  ["PT", "Portugal", "portugal", "Portuguese"],
  ["GR", "Greece", "greece", "Greek"],
  ["IE", "Ireland", "ireland", "Irish"],
  // Middle East and Africa
  ["TR", "Türkiye", "turkey", "Turkish"],
  ["IR", "Iran", "iran", "Iranian"],
  ["EG", "Egypt", "egypt", "Egyptian"],
  ["SA", "Saudi Arabia", "saudi-arabia", "Saudi"],
  ["AE", "United Arab Emirates", "united-arab-emirates", "Emirati"],
  ["IL", "Israel", "israel", "Israeli"],
  ["ZA", "South Africa", "south-africa", "South African"],
  ["KE", "Kenya", "kenya", "Kenyan"],
  // Asia
  ["HK", "Hong Kong", "hong-kong", "Hong Kong"],
  ["TW", "Taiwan", "taiwan", "Taiwanese"],
  ["VN", "Vietnam", "vietnam", "Vietnamese"],
  ["MY", "Malaysia", "malaysia", "Malaysian"],
  ["BD", "Bangladesh", "bangladesh", "Bangladeshi"],
  ["PK", "Pakistan", "pakistan", "Pakistani"],
];

/**
 * Languages by TMDB `original_language`. TMDB's codes are its own: `zh` is
 * Mandarin and `cn` is Cantonese (the same naming as the year review's
 * languages chart). A language with too few films in a year simply has no page
 * for that year (`SCOPE_MIN_FILMS`).
 */
const LANGUAGE_ROWS: readonly Row[] = [
  ["en", "English", "english", "English"],
  ["hi", "Hindi", "hindi", "Hindi"],
  ["te", "Telugu", "telugu", "Telugu"],
  ["ta", "Tamil", "tamil", "Tamil"],
  ["ml", "Malayalam", "malayalam", "Malayalam"],
  ["kn", "Kannada", "kannada", "Kannada"],
  ["bn", "Bengali", "bengali", "Bengali"],
  ["mr", "Marathi", "marathi", "Marathi"],
  ["pa", "Punjabi", "punjabi", "Punjabi"],
  ["ja", "Japanese", "japanese", "Japanese"],
  ["ko", "Korean", "korean", "Korean"],
  ["zh", "Mandarin", "mandarin", "Mandarin"],
  ["cn", "Cantonese", "cantonese", "Cantonese"],
  ["fr", "French", "french", "French"],
  ["es", "Spanish", "spanish", "Spanish"],
  ["de", "German", "german", "German"],
  ["it", "Italian", "italian", "Italian"],
  ["pt", "Portuguese", "portuguese", "Portuguese"],
  ["ru", "Russian", "russian", "Russian"],
  ["tr", "Turkish", "turkish", "Turkish"],
  ["ar", "Arabic", "arabic", "Arabic"],
  ["fa", "Persian", "persian", "Persian"],
  ["id", "Indonesian", "indonesian", "Indonesian"],
  ["th", "Thai", "thai", "Thai"],
  ["tl", "Tagalog", "tagalog", "Tagalog"],
  ["vi", "Vietnamese", "vietnamese", "Vietnamese"],
  ["pl", "Polish", "polish", "Polish"],
  ["nl", "Dutch", "dutch", "Dutch"],
  ["sv", "Swedish", "swedish", "Swedish"],
  ["da", "Danish", "danish", "Danish"],
];

function toScopes(type: ScopeType, rows: readonly Row[]): readonly Scope[] {
  return rows.map(([code, name, slug, adjective]) => ({ type, code, name, slug, adjective }));
}

export const COUNTRY_SCOPES: readonly Scope[] = toScopes("country", COUNTRY_ROWS);
export const LANGUAGE_SCOPES: readonly Scope[] = toScopes("language", LANGUAGE_ROWS);

export function scopesOf(type: ScopeType): readonly Scope[] {
  return type === "country" ? COUNTRY_SCOPES : LANGUAGE_SCOPES;
}

/** The scope for a URL slug, or undefined. Only the exact slug matches: one URL per page. */
export function findScope(type: ScopeType, slug: string): Scope | undefined {
  return scopesOf(type).find((scope) => scope.slug === slug);
}

/** The scope for a country or language code, or undefined when it has no page. */
export function scopeByCode(type: ScopeType, code: string): Scope | undefined {
  return scopesOf(type).find((scope) => scope.code === code);
}

/**
 * Where each language's films mostly come from, largest first, at most five:
 * the countries a language page asks TMDB about for its "where they came from"
 * section (one call each). Only countries that have a page.
 */
export const LANGUAGE_HOMES: Readonly<Record<string, readonly string[]>> = {
  en: ["US", "GB", "CA", "AU", "IE"],
  hi: ["IN"],
  te: ["IN"],
  ta: ["IN", "MY"],
  ml: ["IN"],
  kn: ["IN"],
  bn: ["IN", "BD"],
  mr: ["IN"],
  pa: ["IN", "PK"],
  ja: ["JP"],
  ko: ["KR"],
  zh: ["CN", "TW", "HK", "MY"],
  cn: ["HK", "CN"],
  fr: ["FR", "BE", "CA"],
  es: ["ES", "MX", "AR", "CO", "CL"],
  de: ["DE"],
  it: ["IT"],
  pt: ["BR", "PT"],
  ru: ["RU"],
  tr: ["TR"],
  ar: ["EG", "SA", "AE"],
  fa: ["IR"],
  id: ["ID"],
  th: ["TH"],
  tl: ["PH"],
  vi: ["VN"],
  pl: ["PL"],
  nl: ["NL", "BE"],
  sv: ["SE", "FI"],
  da: ["DK"],
};

/* ───────────── Wording ───────────── */

const COUNTRY_ADJECTIVES = new Set(COUNTRY_SCOPES.map((scope) => scope.adjective));

/**
 * "Indian films", "Telugu films", "French-language films". A language whose
 * name is also a country's adjective says "-language", so `/language/french`
 * and `/country/france` never share a title.
 */
export function scopeFilmsPhrase(scope: Scope): string {
  if (scope.type === "language" && COUNTRY_ADJECTIVES.has(scope.adjective)) {
    return `${scope.adjective}-language films`;
  }
  return `${scope.adjective} films`;
}

/** "Indian films of 2026": the page's h1 and the lead of its title. */
export function scopeHeading(scope: Scope, year: number): string {
  return `${scopeFilmsPhrase(scope)} of ${year}`;
}

/* ───────────── Years ───────────── */

/** The earliest year with a page. One constant: widen or narrow it here. */
export const SCOPE_FIRST_YEAR = 1970;

/** The latest year with a page: the calendar year (UTC). */
export function latestScopeYear(now: Date = new Date()): number {
  return now.getUTCFullYear();
}

/**
 * The year of a route param, or null. Only four digits in range pass:
 * `Number()` alone would also take "2025.0", " 2025" and "0x7E9", and each
 * would be a second URL for the same page.
 */
export function parseScopeYear(value: string, now: Date = new Date()): number | null {
  if (!/^\d{4}$/.test(value)) return null;
  const year = Number(value);
  return year >= SCOPE_FIRST_YEAR && year <= latestScopeYear(now) ? year : null;
}

/** True when the year has a year-in-review hub to link up to. */
export function hasYearReview(year: number): boolean {
  return YEARS.includes(year);
}

/* ───────────── Paths ───────────── */

export function scopePath(scope: Scope, year: number): string {
  return `/${scope.type}/${scope.slug}/${year}`;
}

/** The scope without a year: it redirects to its latest year with a page. */
export function scopeLatestPath(scope: Scope): string {
  return `/${scope.type}/${scope.slug}`;
}

/* ───────────── Which pages exist, and which are indexed ───────────── */

/** Fewer counted films than this and there is no page: the route answers 404. */
export const SCOPE_MIN_FILMS = 5;

/**
 * Fewer counted films than this and the page is `noindex, follow`, and it is
 * left out of the sitemap. A page about a dozen films is a thin page, and thin
 * pages are what cost this site Google's trust (seo-search-console.md).
 */
export const SCOPE_INDEX_MIN_FILMS = 20;

export type ScopeStanding = "missing" | "noindex" | "indexed";

export function scopeStanding(filmCount: number): ScopeStanding {
  if (filmCount < SCOPE_MIN_FILMS) return "missing";
  return filmCount < SCOPE_INDEX_MIN_FILMS ? "noindex" : "indexed";
}

/**
 * The years whose scope pages go in the sitemap: the review years. Every other
 * year is reachable through the year switcher and stays out for now. One
 * constant: widen it here (the snapshot script makes one TMDB call per scope
 * per year listed).
 */
export const SCOPE_SITEMAP_YEARS: readonly number[] = YEARS;

/** Counted films per scope for one year, keyed `country:IN` / `language:te`. */
export type ScopeCounts = Readonly<Record<string, number>>;

export function scopeKey(scope: Scope): string {
  return `${scope.type}:${scope.code}`;
}

/** The scopes with a page in a year whose counts are known, in table order. */
export function scopesWithPage(type: ScopeType, counts: ScopeCounts | undefined): Scope[] {
  if (!counts) return [];
  return scopesOf(type).filter(
    (scope) => scopeStanding(counts[scopeKey(scope)] ?? 0) !== "missing"
  );
}

/* ───────────── Links between these pages: none may lead to a 404 ───────────── */

/**
 * The year before and the year after, when they are inside the range of years
 * that can have a page. Whether each one HAS a page is a TMDB count the caller
 * looks up (`yearHasPage`).
 */
export function neighbourYears(
  year: number,
  now: Date = new Date()
): { earlier: number | null; later: number | null } {
  return {
    earlier: year - 1 >= SCOPE_FIRST_YEAR ? year - 1 : null,
    later: year + 1 <= latestScopeYear(now) ? year + 1 : null,
  };
}

/**
 * True when a year's count is known and is enough for a page. An unknown count
 * (TMDB did not answer) is not a page: the year switcher leaves the pill out
 * rather than risk a dead link.
 */
export function yearHasPage(filmCount: number | null): boolean {
  return filmCount !== null && scopeStanding(filmCount) !== "missing";
}

/**
 * A cross-cut row (a country's language, a language's country) links to that
 * scope's own page only when the row counts at least this many films here. The
 * other page counts its films its own way, so a row with a handful could point
 * at a page that does not exist.
 */
export const SCOPE_CROSS_LINK_MIN_FILMS = SCOPE_INDEX_MIN_FILMS;

/**
 * Whether a cross-cut row links to `target`'s page. `yearCounts` is the
 * snapshot for the year, when there is one: then the target must also be known
 * to have a page.
 */
export function crossRowHasLink(
  filmCount: number,
  target: Scope | undefined,
  yearCounts: ScopeCounts | undefined
): boolean {
  if (!target || filmCount < SCOPE_CROSS_LINK_MIN_FILMS) return false;
  if (!yearCounts) return true;
  return scopeStanding(yearCounts[scopeKey(target)] ?? 0) !== "missing";
}

/**
 * What a page offers under "another country / language" for a year the
 * snapshot does not cover: the larger film industries and languages only. Each
 * listed at least 14 counted films in every year sampled on TMDB on 3 Dec 2026
 * (1970, 1980 and 1995 for all; 1975, 1985, 1991, 1992, 2005 and 2015 as well
 * for the weaker ones), against a floor of 5 for a page. Left out on purpose:
 * Brazil and Argentina (11 and 9 in 1992), China and Russia (3 and 0 in 1970),
 * Tamil (6 in 1975), Telugu and Cantonese (4 in 1970).
 */
const MAJOR_COUNTRY_CODES = "US IN JP KR GB FR ES DE IT MX HK CA SE TW".split(" ");
const MAJOR_LANGUAGE_CODES = "en hi ja ko zh fr es de it pt ru".split(" ");

function majorScopes(type: ScopeType): Scope[] {
  const codes = type === "country" ? MAJOR_COUNTRY_CODES : MAJOR_LANGUAGE_CODES;
  return scopesOf(type).filter((scope) => codes.includes(scope.code));
}

/**
 * The scopes a page offers to jump to for the same year. With the year's
 * snapshot: every scope known to have a page. Without one: the fixed list of
 * major scopes above.
 */
export function jumpScopes(type: ScopeType, yearCounts: ScopeCounts | undefined): Scope[] {
  return yearCounts ? scopesWithPage(type, yearCounts) : majorScopes(type);
}

/**
 * Sitemap paths: every sitemap year x scope whose count clears the index
 * floor, years in the order given, countries before languages.
 */
export function scopeSitemapPaths(countsByYear: Readonly<Record<number, ScopeCounts>>): string[] {
  const paths: string[] = [];
  for (const year of SCOPE_SITEMAP_YEARS) {
    const counts = countsByYear[year];
    if (!counts) continue;
    for (const scope of [...COUNTRY_SCOPES, ...LANGUAGE_SCOPES]) {
      if (scopeStanding(counts[scopeKey(scope)] ?? 0) === "indexed") {
        paths.push(scopePath(scope, year));
      }
    }
  }
  return paths;
}
