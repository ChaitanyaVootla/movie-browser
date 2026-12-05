/**
 * The choices the /browse filters offer. Pure data, shared by the filter panel,
 * the active-filter chips, the page title and the options endpoint.
 */

export type MediaKind = "movie" | "tv";

export interface Choice<T extends string | number = string> {
  value: T;
  label: string;
}

/** Score floors (TMDB 0-10 average). */
export const SCORE_CHOICES: Choice<number>[] = [
  { value: 5, label: "5+" },
  { value: 6, label: "6+" },
  { value: 7, label: "7+" },
  { value: 8, label: "8+" },
];

/** Vote-count floors: how well known a title is. */
export const VOTE_CHOICES: Choice<number>[] = [
  { value: 100, label: "100+" },
  { value: 1000, label: "1,000+" },
  { value: 10000, label: "10,000+" },
];

export interface RuntimeChoice {
  key: string;
  label: string;
  gte?: number;
  lte?: number;
}

/** Film length. */
export const MOVIE_RUNTIME_CHOICES: RuntimeChoice[] = [
  { key: "short", label: "Under 90 min", lte: 89 },
  { key: "standard", label: "90 to 120 min", gte: 90, lte: 120 },
  { key: "long", label: "2 to 2½ hours", gte: 121, lte: 150 },
  { key: "epic", label: "Over 2½ hours", gte: 151 },
];

/** Episode length. */
export const TV_RUNTIME_CHOICES: RuntimeChoice[] = [
  { key: "short", label: "Under 30 min", lte: 30 },
  { key: "standard", label: "30 to 60 min", gte: 31, lte: 60 },
  { key: "long", label: "Over an hour", gte: 61 },
];

export function runtimeChoices(media: MediaKind): RuntimeChoice[] {
  return media === "tv" ? TV_RUNTIME_CHOICES : MOVIE_RUNTIME_CHOICES;
}

export interface DecadeChoice {
  key: string;
  label: string;
  gte?: number;
  lte?: number;
}

export const DECADE_CHOICES: DecadeChoice[] = [
  { key: "2020s", label: "2020s", gte: 2020, lte: 2029 },
  { key: "2010s", label: "2010s", gte: 2010, lte: 2019 },
  { key: "2000s", label: "2000s", gte: 2000, lte: 2009 },
  { key: "1990s", label: "1990s", gte: 1990, lte: 1999 },
  { key: "1980s", label: "1980s", gte: 1980, lte: 1989 },
  { key: "1970s", label: "1970s", gte: 1970, lte: 1979 },
  { key: "classic", label: "Before 1970", lte: 1969 },
];

/** How a title can be watched (TMDB monetization types). */
export const AVAILABILITY_CHOICES: Choice[] = [
  { value: "flatrate", label: "Subscription" },
  { value: "free", label: "Free" },
  { value: "ads", label: "Free with ads" },
  { value: "rent", label: "Rent" },
  { value: "buy", label: "Buy" },
];

/** TV status (TMDB codes). Planned and Pilot are left out: almost nothing to browse. */
export const TV_STATUS_CHOICES: Choice[] = [
  { value: "0", label: "Still airing" },
  { value: "3", label: "Ended" },
  { value: "4", label: "Canceled" },
  { value: "2", label: "In production" },
];

/** TV format (TMDB type codes). */
export const TV_TYPE_CHOICES: Choice[] = [
  { value: "4", label: "Scripted" },
  { value: "2", label: "Miniseries" },
  { value: "3", label: "Reality" },
  { value: "0", label: "Documentary" },
  { value: "5", label: "Talk show" },
  { value: "1", label: "News" },
];

/** US age ratings; TMDB filters on one country's certificates at a time. */
export const MOVIE_CERT_CHOICES: Choice[] = [
  { value: "G", label: "G" },
  { value: "PG", label: "PG" },
  { value: "PG-13", label: "PG-13" },
  { value: "R", label: "R" },
  { value: "NC-17", label: "NC-17" },
];

export const TV_CERT_CHOICES: Choice[] = [
  { value: "TV-Y", label: "TV-Y" },
  { value: "TV-Y7", label: "TV-Y7" },
  { value: "TV-G", label: "TV-G" },
  { value: "TV-PG", label: "TV-PG" },
  { value: "TV-14", label: "TV-14" },
  { value: "TV-MA", label: "TV-MA" },
];

export function certChoices(media: MediaKind): Choice[] {
  return media === "tv" ? TV_CERT_CHOICES : MOVIE_CERT_CHOICES;
}

/** Original languages offered as one-tap chips before the full list. */
export const QUICK_LANGUAGES = ["en", "ko", "ja", "hi", "es", "fr"] as const;

/**
 * Studios offered as one-tap picks (TMDB company ids). Names and logos come
 * from TMDB through /browse/options, so a wrong id shows its real name.
 */
export const STUDIO_IDS: number[] = [
  41077, // A24
  420, // Marvel Studios
  3, // Pixar
  10342, // Studio Ghibli
  3172, // Blumhouse
  90733, // Neon
  1, // Lucasfilm
  2, // Walt Disney Pictures
  174, // Warner Bros. Pictures
  33, // Universal Pictures
  4, // Paramount
  5, // Columbia Pictures
  521, // DreamWorks Animation
  923, // Legendary
  1632, // Lionsgate
  43, // Fox Searchlight Pictures
  127928, // 20th Century Studios
];

/** TV networks offered as one-tap picks (TMDB network ids). */
export const NETWORK_IDS: number[] = [
  213, // Netflix
  49, // HBO
  3186, // HBO Max
  2552, // Apple TV
  1024, // Prime Video
  2739, // Disney+
  453, // Hulu
  174, // AMC
  88, // FX
  67, // Showtime
  318, // Starz
  4, // BBC One
  6, // NBC
  2, // ABC
  16, // CBS
  19, // FOX
  80, // Adult Swim
  866, // tvN
  885, // JTBC
  4330, // Paramount+
  3353, // Peacock
  332, // BBC Two
  1112, // Crunchyroll
];

/** How many services show before "Show all". */
export const SERVICES_SHOWN = 12;
