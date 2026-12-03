/*
 * Every count the home sections use, in one place (server and client import
 * it; pure). The quality floors are in `viewer-filter.ts`.
 */

/** Tonight's pick card: the pick and up to four alternates ("Also tonight": two to four shown by width). */
export const PICK_CANDIDATES = 5;

/** Streaming now: films sent in the cached HTML (so watched ones can drop out). */
export const STREAMING_SEND = 16;
/** Streaming now: cards shown. */
export const STREAMING_SHOW = 10;
/** Streaming now: fewer unseen films than this asks the signed-in top-up for more. */
export const STREAMING_TOP_UP_BELOW = 6;
/** Streaming now: fewer than this even after the top-up hides the section. */
export const STREAMING_HIDE_BELOW = 4;

/** Just added: films sent per service, and shown per service. */
export const JUST_ADDED_SEND = 8;
export const JUST_ADDED_SHOW = 5;
/** Just added: a service needs this many films over the floor to be listed. */
export const JUST_ADDED_MIN = 4;

/** In theaters: films beside the lead (the mosaic shows what fits). */
export const THEATER_TILES = 10;

/** The signed-in top-up: films reserved for the pick card, and films asked for in all. */
export const TOP_UP_PICK_RESERVE = PICK_CANDIDATES;
export const TOP_UP_COUNT = PICK_CANDIDATES + STREAMING_SHOW;
