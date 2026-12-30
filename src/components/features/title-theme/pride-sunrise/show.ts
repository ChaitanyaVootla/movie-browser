/** What the sun does by itself while nobody has touched it: a try, a whole sunrise, a few more tries, then peace. Pure. */
import { REST, type Sun } from "./sun";

export type Turn = { kind: "heave"; peak: number } | { kind: "rise" };

/** Seconds of rest before each turn; the first comes from the params. */
const TURNS: readonly (readonly [number, Turn])[] = [
  [0, { kind: "heave", peak: 0.62 }],
  [6.5, { kind: "rise" }],
  [14, { kind: "heave", peak: 0.2 }],
  [16, { kind: "heave", peak: 0.55 }],
  [18, { kind: "heave", peak: 0.1 }],
];

export interface Show {
  turn: number;
  rested: number;
  over: boolean;
}
export const newShow = (first: number): Show => ({ turn: 0, rested: -first, over: first <= 0 });

/** Feed it the time at rest; returns the turn that starts now. */
export function nextTurn(show: Show, sun: Sun, dt: number): Turn | null {
  if (show.over || sun.mode !== "rest" || Math.abs(sun.c - REST) > 0.02) return null;
  show.rested += dt;
  const [wait, turn] = TURNS[show.turn];
  if (show.rested < wait) return null;
  show.rested = 0;
  show.turn++;
  if (show.turn >= TURNS.length) show.over = true;
  return turn;
}
