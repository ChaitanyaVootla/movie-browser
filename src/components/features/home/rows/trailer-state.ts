/**
 * The trailer theater's selection, as a pure reducer (DESIGN.md -> Home page ->
 * Trailers). There is deliberately NO hover action: only a click, a tap or the
 * keyboard (Enter / Space on a queue item) changes what is selected, and arrow
 * keys only move focus through the queue (the listbox's manual-selection model),
 * so nothing the viewer is watching changes while the pointer or focus travels.
 */

export interface TheaterState {
  /** The trailer on the stage. */
  selected: number;
  /** The queue item that holds the roving tab stop. */
  focused: number;
  /** The real player (with sound) is on. Kept across a switch: see `select`. */
  sound: boolean;
  /** How many times the viewer has switched trailers; 0 means the first render's. */
  switches: number;
}

export type TheaterAction =
  | { type: "select"; index: number }
  | { type: "focus"; index: number }
  | { type: "move"; to: QueueMove }
  | { type: "sound"; on: boolean };

export type QueueMove = "next" | "prev" | "first" | "last";

export function initialTheater(): TheaterState {
  return { selected: 0, focused: 0, sound: false, switches: 0 };
}

function clamp(i: number, count: number): number {
  return Math.min(Math.max(i, 0), Math.max(count - 1, 0));
}

/**
 * `count` is the number of trailers (the queue never wraps: an arrow at either
 * end stays put, as the listbox pattern does).
 *
 * Selecting another trailer while the player has sound KEEPS the sound on: the
 * viewer asked to watch, so the trailer they pick next plays the same way (a
 * playlist's behaviour). The old player unmounts because the player is keyed by
 * the video. "Close the player" is the one way back to the muted previews.
 */
export function theaterReducer(count: number) {
  return (state: TheaterState, action: TheaterAction): TheaterState => {
    switch (action.type) {
      case "select": {
        const index = clamp(action.index, count);
        if (index === state.selected) return state.focused === index ? state : { ...state, focused: index };
        return { ...state, selected: index, focused: index, switches: state.switches + 1 };
      }
      case "focus": {
        const index = clamp(action.index, count);
        return index === state.focused ? state : { ...state, focused: index };
      }
      case "move": {
        const index =
          action.to === "first"
            ? 0
            : action.to === "last"
              ? count - 1
              : clamp(state.focused + (action.to === "next" ? 1 : -1), count);
        return index === state.focused ? state : { ...state, focused: clamp(index, count) };
      }
      case "sound":
        return state.sound === action.on ? state : { ...state, sound: action.on };
    }
  };
}

/**
 * The queue's keys. Both arrow axes work at every width, because the queue is a
 * horizontal strip on narrower screens and a vertical list on the widest.
 */
export function queueMoveForKey(key: string): QueueMove | null {
  switch (key) {
    case "ArrowRight":
    case "ArrowDown":
      return "next";
    case "ArrowLeft":
    case "ArrowUp":
      return "prev";
    case "Home":
      return "first";
    case "End":
      return "last";
    default:
      return null;
  }
}

/** A trailer published this many days ago or fewer counts as new. */
export const NEW_TRAILER_DAYS = 14;

/**
 * Whether a trailer is new, by calendar day: `publishedAt` (an ISO timestamp,
 * may be "") against `today` ("YYYY-MM-DD", from `useToday`, never the clock
 * in render). Null `today` (before mount) is never new.
 */
export function isNewTrailer(publishedAt: string | undefined, today: string | null): boolean {
  const day = /^(\d{4}-\d{2}-\d{2})/.exec(publishedAt ?? "")?.[1];
  if (!day || !today || !/^\d{4}-\d{2}-\d{2}$/.test(today)) return false;
  const age = (Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10)) -
    Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10))) / 864e5;
  return age >= 0 && age <= NEW_TRAILER_DAYS;
}

/**
 * The video's own name without the film's ("Dune: Part Three | Official Teaser 2"
 * → "Official Teaser 2"); the trailer type when nothing is left.
 */
export function trailerLabel(trailerTitle: string | undefined, filmTitle: string, type: string): string {
  let label = (trailerTitle ?? "").trim();
  const film = filmTitle.trim();
  if (film && label.toLowerCase().startsWith(film.toLowerCase())) label = label.slice(film.length);
  label = label.replace(/^[\s|:–—-]+|[\s|:–—-]+$/g, "").trim();
  return label || type;
}
