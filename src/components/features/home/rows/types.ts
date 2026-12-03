import type { ExternalRating } from "@/types";

/** The slim shapes the home page sections render (see `src/server/services/home-rows.ts`). */

/** Every home card's title. Fits the card primitives' `TileTitle` (`rows/art.ts`). */
export interface HomeTitle {
  id: number;
  mediaType: "movie" | "tv";
  title: string;
  href: string;
  posterPath: string | null;
  backdropPath: string | null;
  /** ISO date (release or first air), may be "". */
  date: string;
  rating: number;
  votes: number;
  genres: string[];
  /** Our AI one-liner, when the section shows one and the title has one. */
  oneLiner?: string;
  /** The title's logo (TMDB file path), when the section shows one and it exists. */
  logoPath?: string | null;
}


export interface HomeCastMember {
  id: number;
  name: string;
  character: string;
  href: string;
  profilePath: string | null;
}

export interface HomeService {
  id: number;
  name: string;
  logoPath: string | null;
}

/** A film with enough on it to decide without opening its page. */
export interface HomeFeature extends HomeTitle {
  /** Our AI one-liner, else the studio tagline, else the overview's first sentence. */
  oneLiner: string;
  runtime: number | null;
  logoPath: string | null;
  director: string;
  cast: HomeCastMember[];
  /** Subscription, free and ad-supported services carrying it in the render country. */
  streaming: HomeService[];
  /** Stores that rent or sell it. */
  rentOrBuy: HomeService[];
  /** TMDB, IMDb, Rotten Tomatoes and the rest, as the hero shows them. */
  ratings: ExternalRating[];
}

/** A film's trailer, with the film's own details for the panel beside the stage. */
export interface HomeTrailer extends HomeFeature {
  youtubeKey: string;
  trailerType: string;
  /** The video's own name on YouTube ("Official Teaser 2"), may be "". */
  trailerTitle?: string;
  /** When the video was published (ISO timestamp), may be "". */
  publishedAt?: string;
}

export interface HomePerson {
  id: number;
  name: string;
  href: string;
  profilePath: string | null;
  knownFor: string[];
}

export interface HomeServiceList {
  service: HomeService;
  items: HomeTitle[];
}

export interface HomeAnniversary extends HomeTitle {
  years: number;
}

export interface HomeRowsData {
  /** The day the server rendered this, "YYYY-MM-DD" (see `useToday`). */
  day: string;
  pick: HomeFeature | null;
  /**
   * Up to four more films from the pick's pool: shown beside the pick on wide
   * screens, and the pick a signed-in viewer sees when they have watched it.
   */
  pickAlternates: HomeFeature[];
  topTen: HomeTitle[];
  trailers: HomeTrailer[];
  trendingSeries: HomeTitle[];
  theaterLead: HomeFeature | null;
  /** The films beside the lead, shown as picture tiles (as many as fit). */
  theaterRest: HomeTitle[];
  streamable: HomeFeature[];
  justAdded: HomeServiceList[];
  upcoming: HomeTitle[];
  trendingFilms: HomeFeature[];
  people: HomePerson[];
  anniversaries: HomeAnniversary[];
}
