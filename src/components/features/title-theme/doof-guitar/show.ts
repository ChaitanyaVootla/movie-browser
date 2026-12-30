/** Who plays when: by itself at uneven times, by click, by strumming; and the third go, when the title is sprayed shiny and chrome. Pure. */
import { between, clamp, smoothstep } from "../kit";
import { compose, endOf, levelAt, ownChoice, ownGap, type Kind, type Note } from "./riff";

export interface Show {
  notes: Note[];
  last: Kind | null;
  /** 0..1: how much it has been played lately. */
  fuel: number;
  plays: number;
  lastPlayed: number;
  nextOwn: number;
  /** When the spraying began. */
  chromeAt: number | null;
  strums: number;
}
export const newShow = (): Show => ({ notes: [], last: null, fuel: 0, plays: 0, lastPlayed: 0, nextOwn: 2.6, chromeAt: null, strums: 0 });

/** The spray runs over the letters, the desert scours it off again (seconds after it began). */
export const CHROME = { spray: [0.35, 1.45], scour: [4.4, 6], end: 6.6 } as const;

const add = (s: Show, notes: Note[], clock: number) => {
  s.notes = [...s.notes.filter((n) => n.at + n.len + 0.3 > clock), ...notes];
};
/** After anything it is quiet for a while. */
const rest = (s: Show, clock: number, mean: number, rng: () => number) => {
  s.nextOwn = Math.max(clock, endOf(s.notes)) + ownGap(mean, clock, s.lastPlayed, rng);
};

/** Its own turn; what it played, or null. */
export function ownTurn(s: Show, clock: number, mean: number, rng: () => number): Kind | null {
  if (clock < s.nextOwn) return null;
  const kind = s.last === null ? "stutter" : ownChoice(s.last, rng);
  s.last = kind;
  add(s, compose(kind, clock, s.fuel, rng), clock);
  rest(s, clock, mean, rng);
  return kind;
}

/** A click: a riff, then a roar, then the roar with the chrome. Returns true on every third. */
export function play(s: Show, clock: number, mean: number, rng: () => number): boolean {
  const turn = s.plays++ % 3;
  s.lastPlayed = clock;
  add(s, compose(turn === 0 ? "riff" : "roar", clock + 0.03, s.fuel, rng), clock);
  s.fuel = clamp(s.fuel + 0.34, 0, 1);
  if (turn === 2) s.chromeAt = clock;
  rest(s, clock, mean, rng);
  return turn === 2;
}

/** The strings under the visitor's hand: every stroke a lick, the faster the longer. True when it makes the third go. */
export function strum(s: Show, clock: number, k: number, mean: number, rng: () => number): boolean {
  s.lastPlayed = clock;
  add(s, [{ at: clock, len: between(rng, 0.08, 0.13) + 0.22 * k * (0.5 + s.fuel), power: 0.5 + 0.55 * k + 0.25 * s.fuel }], clock);
  s.fuel = clamp(s.fuel + 0.07 * (0.4 + k), 0, 1);
  rest(s, clock, mean, rng);
  s.strums++;
  if (s.strums % 4 !== 1) return false;
  const third = s.plays++ % 3 === 2;
  if (third) s.chromeAt = clock;
  return third;
}

export function settle(s: Show, clock: number, dt: number): void {
  s.fuel *= Math.exp(-dt / 22);
  if (s.chromeAt !== null && clock - s.chromeAt > CHROME.end) s.chromeAt = null;
}
export const flameAt = (s: Show, clock: number): number => levelAt(s.notes, clock);

/** Sprayed up to x, scoured up to x (both run to the left), how much. `left`, `right` = the letters. */
export function chromeAt(s: Show, clock: number, left: number, right: number): readonly [number, number, number, number] {
  if (s.chromeAt === null) return [0, 0, 0, 0];
  const t = clock - s.chromeAt;
  const run = ([a, b]: readonly [number, number]) => right + 70 - (right - left + 150) * smoothstep(a, b, t);
  return [run(CHROME.spray), run(CHROME.scour), t < CHROME.scour[1] ? 1 : 0, 0];
}
