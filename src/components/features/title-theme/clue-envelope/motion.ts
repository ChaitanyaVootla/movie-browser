/** The envelope's little ritual, pure: flap, card, and which clue is on it. */
import { clamp, stepSpring, type Spring } from "../kit";

export type Step = { do: "flap" | "card"; to: 0 | 1; s: number } | { do: "wait"; s: number } | { do: "label" | "line"; clue: number };
export interface Hunt {
  /** 0 = shut, 1 = open; a paper flap flops a little past it. */
  flap: Spring;
  /** 0 = in the pocket, 1 = out as far as it comes. */
  card: Spring;
  flapTo: number;
  cardTo: number;
  /** Which label is on the flap, which line on the card. */
  label: number;
  line: number;
  queue: Step[];
  t: number;
  /** Seconds the card has been out. */
  out: number;
  /** The corner under a finger, 0..1. */
  lift: Spring;
  liftTo: number;
}
export const createHunt = (): Hunt => ({ flap: { x: 0, v: 0 }, card: { x: 0, v: 0 }, flapTo: 0, cardTo: 0, label: 0, line: 0, queue: [], t: 0, out: 0, lift: { x: 0, v: 0 }, liftTo: 0 });

const opening: Step[] = [{ do: "flap", to: 1, s: 0.78 }, { do: "card", to: 1, s: 0.95 }];
const closing = (next: number): Step[] => [{ do: "card", to: 0, s: 0.5 }, { do: "label", clue: next }, { do: "flap", to: 0, s: 0.62 }, { do: "line", clue: next }];

/** A click: opens this clue; when it is out already, puts it away and opens the next one. False while it is busy. */
export function next(h: Hunt, clues: number): boolean {
  if (h.queue.length) return false;
  h.t = 0;
  h.out = 0;
  h.queue = h.cardTo ? [...closing((h.label + 1) % clues), { do: "wait", s: 0.28 }, ...opening] : [...opening];
  return true;
}
/** Nobody took it: it goes back, and the next label is on the flap. */
export function putAway(h: Hunt, clues: number): void {
  if (h.queue.length || !h.cardTo) return;
  h.t = 0;
  h.queue = closing((h.label + 1) % clues);
}
const near = (s: Spring, to: number) => Math.abs(s.x - to) < 0.004 && Math.abs(s.v) < 0.03;

/** One step; returns true while anything moves. */
export function stepHunt(h: Hunt, dt: number): boolean {
  h.t += dt;
  while (h.queue.length) {
    const q = h.queue[0];
    if ("clue" in q) {
      if (q.do === "label") h.label = q.clue;
      else h.line = q.clue;
    } else {
      if (q.do === "flap") h.flapTo = q.to;
      if (q.do === "card") h.cardTo = q.to;
      if (h.t < q.s) break;
      h.t -= q.s;
    }
    h.queue.shift();
  }
  h.out = h.cardTo && !h.queue.length ? h.out + dt : 0;
  // Paper falls open and flops; shut, it stops against the envelope.
  stepSpring(h.flap, h.flapTo, dt, h.flapTo ? 0.78 : 1.15, h.flapTo ? 0.64 : 0.9);
  if (h.flap.x < 0) h.flap = { x: 0, v: Math.abs(h.flap.v) * 0.2 };
  stepSpring(h.card, h.cardTo, dt, h.cardTo ? 0.85 : 1.5, 0.95);
  h.card.x = clamp(h.card.x, 0, 1.05);
  stepSpring(h.lift, h.liftTo, dt, 2.1, 0.62);
  return h.queue.length > 0 || !near(h.flap, h.flapTo) || !near(h.card, h.cardTo) || !near(h.lift, h.liftTo);
}
