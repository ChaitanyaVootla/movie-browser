/**
 * Words for /browse: the page title that reads back the filters ("Top-rated
 * horror movies from the 1980s on Netflix") and the removable chips under it.
 * Pure: names the client looked up (people, keywords, services…) come in.
 */
import { getName as countryListName } from "country-list";
import { getGenreById } from "@/lib/discover";
import { ALL_LANGUAGES, POPULAR_COUNTRIES } from "@/lib/topics";
import { formatShortDate } from "@/lib/release-state";
import {
  AVAILABILITY_CHOICES,
  SCORE_CHOICES,
  TV_STATUS_CHOICES,
  TV_TYPE_CHOICES,
  certChoices,
  runtimeChoices,
  DECADE_CHOICES,
} from "./options";
import {
  clean,
  dateWindow,
  runtimeKey,
  setYears,
  toCodes,
  toIds,
  toggleCode,
  yearRange,
  type BrowseParams,
} from "./state";

export type NameMap = Record<number, string>;

export interface BrowseNames {
  cast: NameMap;
  crew: NameMap;
  keywords: NameMap;
  companies: NameMap;
  networks: NameMap;
  providers: NameMap;
}

export const EMPTY_NAMES: BrowseNames = {
  cast: {},
  crew: {},
  keywords: {},
  companies: {},
  networks: {},
  providers: {},
};

const SHORT_COUNTRY: Record<string, string> = Object.fromEntries(
  POPULAR_COUNTRIES.map((c) => [c.code, c.name])
);

/** "South Korea" (not "Korea, Republic of"). */
export function countryName(code: string): string {
  return SHORT_COUNTRY[code] ?? countryListName(code) ?? code;
}

export function languageName(code: string): string {
  return ALL_LANGUAGES.find((l) => l.iso_639_1 === code)?.english_name ?? code;
}

function genreName(id: number, media: BrowseParams["media_type"]): string {
  return getGenreById(id, media)?.name ?? `Genre ${id}`;
}

/** "a", "a and b", "a, b and c" (or "or"). */
function joinWords(words: string[], conj: "and" | "or"): string {
  if (words.length <= 1) return words.join("");
  return `${words.slice(0, -1).join(", ")} ${conj} ${words[words.length - 1]}`;
}

/** A genre inside a sentence: "horror", "sci-fi & fantasy", but "TV movie". */
function lowerGenre(name: string): string {
  return name
    .split(" ")
    .map((w) => (/^[A-Z]{2,}$/.test(w) ? w : w.toLowerCase()))
    .join(" ");
}

function namesOrCount(ids: number[], names: NameMap, noun: string, conj: "and" | "or"): string {
  const known = ids.map((id) => names[id]).filter(Boolean);
  if (known.length === ids.length && ids.length <= 2) return joinWords(known, conj);
  return `${ids.length} ${noun}${ids.length === 1 ? "" : "s"}`;
}

const STATUS_PHRASE: Record<string, string> = {
  "0": "still airing",
  "2": "in production",
  "3": "that have ended",
  "4": "that were canceled",
};

const SORT_WORD: Record<string, string> = {
  "popularity.desc": "popular",
  "popularity.asc": "least popular",
  "vote_average.desc": "top-rated",
  "vote_average.asc": "lowest-rated",
  "vote_count.desc": "most-voted",
  "revenue.desc": "highest-grossing",
  "primary_release_date.desc": "newest",
  "primary_release_date.asc": "oldest",
  "first_air_date.desc": "newest",
  "first_air_date.asc": "oldest",
};

export function yearsPhrase(params: BrowseParams, today: string | null): string | null {
  const { from, to } = dateWindow(params);
  if (from || to) {
    if (from && to) return `out ${formatShortDate(from, today)} to ${formatShortDate(to, today)}`;
    if (from) return `out since ${formatShortDate(from, today)}`;
    return `out before ${formatShortDate(to, today)}`;
  }
  const { gte, lte } = yearRange(params);
  if (gte === undefined && lte === undefined) return null;
  if (gte !== undefined && gte === lte) return `from ${gte}`;
  const decade = DECADE_CHOICES.find((d) => d.gte === gte && d.lte === lte);
  if (decade?.gte !== undefined) return `from the ${decade.label}`;
  if (gte === undefined) return `from before ${(lte ?? 0) + 1}`;
  if (lte === undefined) return `since ${gte}`;
  return `from ${gte} to ${lte}`;
}

/** The page title, read back from the filters. */
export function browseTitle(
  params: BrowseParams,
  names: BrowseNames,
  today: string | null
): string {
  const media = params.media_type;
  const noun = media === "tv" ? "series" : "movies";
  const genres = toIds(params.with_genres);
  const sortWord = SORT_WORD[params.sort_by ?? "popularity.desc"] ?? "popular";

  let genrePart = "";
  if (genres.length > 0 && genres.length <= 3) {
    genrePart = joinWords(
      genres.map((g) => lowerGenre(genreName(g, media))),
      params.genre_mode === "any" ? "or" : "and"
    );
  }

  const types = toCodes(params.with_type);
  const nounWord = media === "tv" && types.length === 1 && types[0] === "2" ? "miniseries" : noun;
  const parts = [sortWord, genrePart, nounWord].filter(Boolean);
  if (genres.length > 3) parts.push(`in ${genres.length} genres`);
  const statuses = toCodes(params.with_status);
  if (media === "tv" && statuses.length === 1) {
    const phrase = STATUS_PHRASE[statuses[0] ?? ""];
    if (phrase) parts.push(phrase);
  }

  if (params.with_original_language)
    parts.push(`in ${languageName(params.with_original_language)}`);
  if (params.with_origin_country) parts.push(`from ${countryName(params.with_origin_country)}`);
  const companies = params.with_companies ?? [];
  if (companies.length > 0)
    parts.push(`by ${namesOrCount(companies, names.companies, "studio", "or")}`);
  const years = yearsPhrase(params, today);
  if (years) parts.push(years);
  const cast = params.with_cast ?? [];
  if (cast.length > 0) parts.push(`with ${namesOrCount(cast, names.cast, "actor", "or")}`);
  const crew = params.with_crew ?? [];
  if (crew.length > 0) parts.push(`by ${namesOrCount(crew, names.crew, "filmmaker", "or")}`);
  const networks = params.with_networks ?? [];
  if (networks.length > 0)
    parts.push(`on ${namesOrCount(networks, names.networks, "network", "or")}`);
  const providers = params.with_watch_providers ?? [];
  if (providers.length > 0) {
    parts.push(`on ${namesOrCount(providers, names.providers, "service", "or")}`);
  }

  const text = parts.join(" ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export interface FilterChip {
  key: string;
  label: string;
  /** The params with this one filter removed. */
  remove: (params: BrowseParams) => BrowseParams;
}

function labelOf<T extends string | number>(choices: { value: T; label: string }[], v: T): string {
  return choices.find((c) => c.value === v)?.label ?? String(v);
}

/** One removable chip per active filter value, in panel order. */
export function filterChips(
  params: BrowseParams,
  names: BrowseNames,
  today: string | null
): FilterChip[] {
  const chips: FilterChip[] = [];
  const media = params.media_type;
  const drop = (patch: Partial<BrowseParams>) => (p: BrowseParams) => clean({ ...p, ...patch });

  for (const id of params.with_watch_providers ?? []) {
    chips.push({
      key: `provider-${id}`,
      label: names.providers[id] ?? "Streaming service",
      remove: (p) =>
        clean({
          ...p,
          with_watch_providers: (p.with_watch_providers ?? []).filter((x) => x !== id),
        }),
    });
  }
  for (const code of toCodes(params.with_watch_monetization_types)) {
    chips.push({
      key: `avail-${code}`,
      label: labelOf(AVAILABILITY_CHOICES, code),
      remove: (p) =>
        clean({
          ...p,
          with_watch_monetization_types: toggleCode(p.with_watch_monetization_types, code),
        }),
    });
  }
  for (const id of toIds(params.with_genres)) {
    chips.push({
      key: `genre-${id}`,
      label: genreName(id, media),
      remove: (p) => clean({ ...p, with_genres: toIds(p.with_genres).filter((g) => g !== id) }),
    });
  }
  for (const id of toIds(params.without_genres)) {
    chips.push({
      key: `not-genre-${id}`,
      label: `No ${lowerGenre(genreName(id, media))}`,
      remove: (p) =>
        clean({ ...p, without_genres: toIds(p.without_genres).filter((g) => g !== id) }),
    });
  }
  const years = yearsPhrase(params, today);
  if (years) {
    chips.push({
      key: "years",
      label: years.charAt(0).toUpperCase() + years.slice(1),
      remove: (p) => setYears(p),
    });
  }
  const score = params["vote_average.gte"];
  const scoreMax = params["vote_average.lte"];
  if (score || scoreMax !== undefined) {
    const label =
      score && scoreMax !== undefined
        ? `${score} to ${scoreMax}`
        : scoreMax !== undefined
          ? `up to ${scoreMax}`
          : (SCORE_CHOICES.find((c) => c.value === score)?.label ?? `${score}+`);
    chips.push({
      key: "score",
      label: `Score ${label}`,
      remove: drop({ "vote_average.gte": undefined, "vote_average.lte": undefined }),
    });
  }
  const minVotes = params["vote_count.gte"];
  if (minVotes) {
    chips.push({
      key: "min-votes",
      label: `${minVotes.toLocaleString("en-US")}+ votes`,
      remove: drop({ "vote_count.gte": undefined }),
    });
  }
  const maxVotes = params["vote_count.lte"];
  if (maxVotes) {
    chips.push({
      key: "max-votes",
      label: `Under ${maxVotes.toLocaleString("en-US")} votes`,
      remove: drop({ "vote_count.lte": undefined }),
    });
  }
  if (params["with_runtime.gte"] || params["with_runtime.lte"]) {
    const key = runtimeKey(params);
    const gte = params["with_runtime.gte"];
    const lte = params["with_runtime.lte"];
    const label =
      runtimeChoices(media).find((c) => c.key === key)?.label ??
      (gte && lte ? `${gte} to ${lte} min` : gte ? `Over ${gte} min` : `Under ${lte} min`);
    chips.push({
      key: "runtime",
      label,
      remove: drop({ "with_runtime.gte": undefined, "with_runtime.lte": undefined }),
    });
  }
  if (params.with_original_language) {
    chips.push({
      key: "language",
      label: languageName(params.with_original_language),
      remove: drop({ with_original_language: undefined }),
    });
  }
  if (params.with_origin_country) {
    const code = params.with_origin_country;
    chips.push({
      key: "country",
      label: countryName(code),
      remove: drop({ with_origin_country: undefined }),
    });
  }
  for (const code of toCodes(params.certification)) {
    chips.push({
      key: `cert-${code}`,
      label: `Rated ${labelOf(certChoices(media), code)}`,
      remove: (p) => clean({ ...p, certification: toggleCode(p.certification, code) }),
    });
  }
  for (const code of toCodes(params.with_status)) {
    chips.push({
      key: `status-${code}`,
      label: labelOf(TV_STATUS_CHOICES, code),
      remove: (p) => clean({ ...p, with_status: toggleCode(p.with_status, code) }),
    });
  }
  for (const code of toCodes(params.with_type)) {
    chips.push({
      key: `type-${code}`,
      label: labelOf(TV_TYPE_CHOICES, code),
      remove: (p) => clean({ ...p, with_type: toggleCode(p.with_type, code) }),
    });
  }
  const idChips = (
    key: "with_networks" | "with_companies" | "with_cast" | "with_crew",
    map: NameMap,
    fallback: string,
    prefix = ""
  ) => {
    for (const id of params[key] ?? []) {
      chips.push({
        key: `${key}-${id}`,
        label: map[id] ? `${prefix}${map[id]}` : fallback,
        remove: (p) => clean({ ...p, [key]: (p[key] ?? []).filter((x) => x !== id) }),
      });
    }
  };
  idChips("with_networks", names.networks, "Network");
  idChips("with_companies", names.companies, "Studio");
  for (const id of toIds(params.with_keywords)) {
    chips.push({
      key: `keyword-${id}`,
      label: names.keywords[id] ?? "Keyword",
      remove: (p) => clean({ ...p, with_keywords: toIds(p.with_keywords).filter((k) => k !== id) }),
    });
  }
  idChips("with_cast", names.cast, "Actor", "With ");
  idChips("with_crew", names.crew, "Filmmaker", "By ");
  if (params.hideWatched) {
    chips.push({
      key: "hide-watched",
      label: "Hiding watched",
      remove: drop({ hideWatched: undefined }),
    });
  }
  if (params.hideWatchlist) {
    chips.push({
      key: "hide-watchlist",
      label: "Hiding watchlist",
      remove: drop({ hideWatchlist: undefined }),
    });
  }
  if (params.hideDisliked) {
    chips.push({
      key: "hide-disliked",
      label: "Hiding disliked",
      remove: drop({ hideDisliked: undefined }),
    });
  }
  return chips;
}
