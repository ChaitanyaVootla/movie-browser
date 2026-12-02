/**
 * SPIKE (branch spike/universe-pages): curated "universe" definitions.
 *
 * A universe joins movies AND series that TMDB collections cannot join
 * (collections are movie-only). Everything a person could argue about — order,
 * what counts as essential, the in-story year — is curated here and reviewed in
 * git. Everything a machine knows better (runtime, score, cast, artwork, where
 * to watch) is hydrated from TMDB at render time.
 */

export type UniverseMediaType = "movie" | "series";

export interface UniverseEntry {
  /** Stable key; also the view-transition name suffix. */
  key: string;
  mediaType: UniverseMediaType;
  tmdbId: number;
  /** Curated title, used until TMDB answers and as the alt text. */
  title: string;
  releaseYear: number;
  /** In-story date label, e.g. "10,191 AG". */
  storyDate: string;
  /** Position in story order (ties broken by release year). */
  storyOrder: number;
  /** Needed to follow the main story. */
  essential: boolean;
  /** Which continuity it belongs to; entries in different ones do not connect. */
  continuity: string;
  /** Total runtime override in minutes (series: TMDB has no reliable total). */
  runtimeMinutes?: number;
  /** One spoiler-free line: what it is and why you would watch it. */
  note: string;
}

export interface UniverseFaq {
  question: string;
  answer: string;
}

export interface UpcomingRelease {
  entryKey: string;
  /** ISO date (UTC) of the theatrical/streaming release. */
  date: string;
  label: string;
}

interface UniverseBase {
  slug: string;
  name: string;
  /** <title> and h1 supporting line. */
  headline: string;
  description: string;
  entries: UniverseEntry[];
}

/** Data-led guide: tools built on the entries. */
export interface GuideUniverse extends UniverseBase {
  template: "guide";
  upcoming?: UpcomingRelease;
  /** The short answer shown first: what to watch before the upcoming release. */
  primer: { lead: string; entryKeys: string[] };
  /**
   * Separate adaptations of the same story (e.g. three tellings of the first
   * novel). Drives "same role, different face" and "how long each takes".
   */
  tellings?: { label: string; entryKeys: string[] }[];
  /** Characters to line up across the tellings; `match` is tested against credits. */
  roles?: { name: string; match: string[] }[];
  /** Source books, and which entries adapt each. */
  books?: { title: string; year: number; entryKeys: string[] }[];
  /** Sand stage, stop 1: the entries that put a sandworm on screen. */
  worm?: { entryKeys: string[] };
  /**
   * Sand stage, stop 2: the characters in the duels, lined up across `tellings`
   * like `roles`. Kept apart from `roles` so the faces section does not change.
   */
  duel?: { roles: { name: string; match: string[] }[] };
  faqs: UniverseFaq[];
}

/** One stop on the object's journey: who held it, for how long, and where to see it. */
export interface JourneyScene {
  id: string;
  bearer: string;
  /** In-story date range, e.g. "Second Age 1600 to 3441". */
  when: string;
  /** Years held, used for the to-scale bar and the running year counter. */
  years: number;
  /** The big number and its unit, e.g. "2,461" + "years". */
  figure: string;
  unit: string;
  /** One or two sentences. This is all the prose a scene gets. */
  line: string;
  /** Which backdrop to show: the entry's Nth backdrop on TMDB. */
  still: { entryKey: string; index: number };
  watch: { entryKey: string; note: string }[];
}

export interface RecastRole {
  character: string;
  note: string;
  actors: { personId: number; name: string; entryKey: string }[];
}

/** Extras for one journey scene (kept beside the scenes, keyed by scene id). */
export interface JourneyDetail {
  /** Hand-picked TMDB backdrop file path; overrides the scene's `still`. */
  stillPath?: string;
  facts: { label: string; value: string }[];
  playedBy: { personId: number; name: string; note: string }[];
}

/** Lore-first page: a pinned scroll journey that follows one object through the story. */
export interface LoreUniverse extends UniverseBase {
  template: "lore";
  /** The object the journey follows, e.g. "The One Ring". */
  subject: string;
  /** Three short beats under the title. */
  tagline: string;
  journey: JourneyScene[];
  /** Facts, actors and a chosen still per scene id. */
  details?: Record<string, JourneyDetail>;
  /** The closing fact: how little of the story the main films cover. */
  scale: { filmsFromYear: number; filmsYears: number; caption: string };
  /** What gets shared. */
  shareText: string;
  recasts: RecastRole[];
}

/**
 * One film universe that feeds a prep page. A title belongs to the FIRST
 * continuity in the list that claims it, so order the list from most to least
 * specific claim.
 */
export interface PrepContinuity {
  key: string;
  /** Full name, e.g. "Fox X-Men films". */
  label: string;
  /** Chip text, e.g. "Fox X-Men". */
  short: string;
  /** TMDB keyword ids: every film and series tagged with one. */
  keywordIds?: number[];
  /** TMDB movie collection ids. */
  collectionIds?: number[];
  /** Single films that no keyword or collection covers. */
  movieIds?: number[];
  /** Single series that no keyword covers. */
  showIds?: number[];
}

/**
 * Prep helper for one upcoming release: its cast, and each cast member's earlier
 * appearances in the same franchise. Nothing but the catalogue scope is curated;
 * the journeys are computed from credits.
 */
export interface PrepUniverse extends UniverseBase {
  template: "prep";
  /** Short display name for the big title, e.g. "Doomsday". */
  wordmark: string;
  target: { tmdbId: number; date: string; label: string };
  /** What counts as "the franchise": TMDB keyword ids and movie collection ids. */
  catalogue: { keywordIds: number[]; collectionIds: number[] };
  /**
   * The separate film universes the cast comes from, in claim order. When set,
   * the catalogue is the union of these and `catalogue` is not read.
   */
  continuities?: PrepContinuity[];
  /** How far down the billing to go. */
  castDepth: number;
  intro: string;
}

export type Universe = GuideUniverse | LoreUniverse | PrepUniverse;
