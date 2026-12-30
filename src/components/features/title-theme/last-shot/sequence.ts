/**
 * When things happen: which building has been falling since when, the light and the trembling the
 * falls bring into the room, and the film slipping in the gate once nothing is left. Pure.
 */
import { BUILDINGS } from "./buildings";
import { fallTime } from "./collapse";

/** Seconds of the slip, from its first cue mark. The odd frame lasts one frame of film. */
export const SLIP = { cue1: 0, cue2: 0.95, cueLasts: 0.17, jump: 1.32, splice: 1.62, other: 1.75, back: 1.7917, end: 2.35 } as const;
/** Once everything is down, the slip waits this long after the last tower and after the last building of all (s). */
const AFTER_TOWER = 5.4;
const AFTER_LAST = 3.2;
/** With something down and nobody touching anything, the city comes back after this long (s). */
export const HOLD = 24;
/** Once both towers are gone and nobody picks another one for `after` seconds, the rest of the skyline goes in a row, `apart` seconds apart. */
const FOLLOW = { after: 2.6, apart: 0.55 };

export interface Show {
  /** Clock time each building was hit at; NaN while it stands. */
  hit: number[];
  lastHit: number;
  /** The rest is going down by itself. */
  row: boolean;
  /** Start of the slip; NaN when none runs. */
  slip: number;
  /** The city already stands again within this slip. */
  reset: boolean;
  /** How often the city has come back. */
  rounds: number;
}

export const newShow = (): Show => ({ hit: BUILDINGS.map(() => NaN), lastHit: NaN, row: false, slip: NaN, reset: false, rounds: 0 });

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export const slipping = (s: Show): boolean => !Number.isNaN(s.slip);
export const stands = (s: Show, i: number): boolean => Number.isNaN(s.hit[i]);
export const allDown = (s: Show): boolean => s.hit.every((h) => !Number.isNaN(h));

/** Brings building `i` down. False when it is down already or the film is slipping. */
export function strike(s: Show, i: number, now: number): boolean {
  if (slipping(s) || i < 0 || !stands(s, i)) return false;
  s.hit[i] = now;
  s.lastHit = now;
  return true;
}

/** Seconds since building `i` was hit; -1 while it stands. */
export const since = (s: Show, i: number, now: number): number => (stands(s, i) ? -1 : now - s.hit[i]);

/** Moves the show on. Returns true once, on the frame the city is back. */
export function advance(s: Show, now: number): boolean {
  if (!slipping(s)) {
    if (Number.isNaN(s.lastHit)) return false;
    const idle = now - s.lastHit;
    if (!allDown(s) && !stands(s, 0) && !stands(s, 1) && idle > (s.row ? FOLLOW.apart : FOLLOW.after)) {
      s.row = true;
      strike(s, s.hit.findIndex((h) => Number.isNaN(h)), now);
    } else if (allDown(s) ? idle > AFTER_LAST && now - Math.max(s.hit[0], s.hit[1]) > AFTER_TOWER : idle > HOLD) {
      s.slip = now;
      s.reset = false;
    }
    return false;
  }
  const t = now - s.slip;
  if (t >= SLIP.end) s.slip = NaN;
  if (t < SLIP.other || s.reset) return false;
  Object.assign(s, { hit: BUILDINGS.map(() => NaN), lastHit: NaN, row: false, reset: true, rounds: s.rounds + 1 });
  return true;
}

/** From the second reel on, each hit has one frame with somebody else in it, as the film itself does. */
export const GUEST_AT = 0.75;
export function guest(s: Show, before: number, now: number): boolean {
  return s.rounds > 0 && !slipping(s) && before - s.lastHit < GUEST_AT && now - s.lastHit >= GUEST_AT;
}

export interface Gate {
  /** Cue mark in the corner, 0..1. */
  cue: number;
  /** How far the picture hangs between two frames (share of a frame) and sideways (px). */
  shift: number;
  weave: number;
  /** Height of the splice in the picture (0 = none). */
  splice: number;
  /** The one frame that does not belong. */
  other: boolean;
}

const JUMPS = [0.06, 0.31, 0.58, 0.44, 0.82, 0.96, 0.98];

export function gate(s: Show, now: number): Gate {
  const g: Gate = { cue: 0, shift: 0, weave: 0, splice: 0, other: false };
  if (!slipping(s)) return g;
  const t = now - s.slip;
  const on = (at: number) => t >= at && t < at + SLIP.cueLasts;
  g.cue = on(SLIP.cue1) || on(SLIP.cue2) ? 1 : 0;
  if (t >= SLIP.jump && t < SLIP.splice) {
    const i = Math.min(JUMPS.length - 1, Math.floor((t - SLIP.jump) * 24));
    g.shift = JUMPS[i];
    g.weave = i % 2 ? 14 : -11;
  } else if (t >= SLIP.splice && t < SLIP.other) g.splice = 0.46 + 0.05 * Math.floor((t - SLIP.splice) * 24);
  else if (t >= SLIP.other && t < SLIP.back) g.other = true;
  else if (t >= SLIP.back) {
    const k = Math.exp(-(t - SLIP.back) * 9);
    g.shift = k < 0.03 ? 0 : 0.035 * k * Math.cos((t - SLIP.back) * 38);
  }
  return g;
}

export interface Blow {
  /** Light of the charges in the room, one smooth swell per fall (0..1), and where it stands in the picture. */
  light: number;
  x: number;
  y: number;
  /** Trembling of the glass and of the camera (0..1). */
  shiver: number;
  /** Dust against the glass (0..1). */
  veil: number;
}

const middle = BUILDINGS.map((b) => {
  const [l, r] = [b.faces[0].quad, b.faces[b.faces.length - 1].quad];
  return { x: (l[0][0] + r[1][0]) / 2, y: (l[0][1] + l[3][1]) / 2, land: fallTime(b) };
});

/** What all falls together do to the room. The strongest one counts, so overlapping falls never blink. */
export function blow(s: Show, now: number): Blow {
  const out: Blow = { light: 0, x: 0, y: 0, shiver: 0, veil: 0 };
  let sum = 1e-6;
  BUILDINGS.forEach((b, i) => {
    const t = since(s, i, now);
    if (t < 0) return;
    const m = Math.min(1, b.mass);
    const { x, y, land } = middle[i];
    const light = m * smooth(0, 0.28, t) * (1 - smooth(1, 3.4, t));
    out.light = Math.max(out.light, light);
    out.x += x * light;
    out.y += y * light;
    sum += light;
    const first = 0.5 * smooth(0, 0.08, t) * Math.exp(-Math.max(0, t - 0.08) * 2.6);
    const ground = smooth(0.8, 1.5, t) * (1 - smooth(land - 0.2, land + 1.5, t));
    out.shiver = Math.max(out.shiver, m * Math.max(first, ground));
    if (b.mass >= 1) out.veil = Math.max(out.veil, smooth(1.9, 3.3, t) * (1 - smooth(3.7, 7.5, t)));
  });
  out.x /= sum;
  out.y /= sum;
  return out;
}

/** True while something moves fast enough to need film speed. */
export const busy = (s: Show, now: number): boolean => slipping(s) || (!Number.isNaN(s.lastHit) && now - s.lastHit < 9);
