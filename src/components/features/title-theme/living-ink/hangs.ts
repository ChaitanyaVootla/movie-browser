/**
 * Heavy drops. Three hang from the letters' lowest points for good. One or two more hang from an upper serif, at the
 * end of a thin wet run down the letter; when such a drop has fallen, the next one gathers somewhere else.
 */
import type { Pen } from "./pen";
import { clamp01, easeIn, FOOT, mix, POINTS, SERIFS, smooth, type Vec } from "./space";

export interface Hang {
  x: number;
  y: number;
  r: number;
  falls: boolean;
  /** Which serif, for those that fall; -1 = none, the place stays empty. */
  site: number;
  /** 0 = nothing there, 1 = its resting size. */
  full: number;
  /** Seconds into a drip; -1 = just hanging. */
  drip: number;
  /** After the drop has gone: the thread running back, seconds; -1 = none. */
  back: number;
  /** The run it left behind at another serif, drying up: 1..0. */
  old: number;
  left: number;
  sway: number;
  swayV: number;
}

const SWELL = 1.15;
const STRETCH = 0.52;
const SPRING_BACK = 0.24;
/** Two that hang at once keep this far apart. */
const APART = 105;

const at = (site: number): Vec => SERIFS[site][2];

/** Two serif drops, far apart, and one under each point. */
export function createHangs(scale: number, random: () => number): Hang[] {
  const make = (p: Vec, r: number, falls: boolean, site: number): Hang => ({ x: p.x, y: p.y, r: r * scale, falls, site, full: 0, drip: -1, back: -1, old: -1, left: 0, sway: 0, swayV: 0 });
  const hangs = POINTS.map(([x, y, r]) => make({ x, y }, r, false, -1));
  for (let i = 0; i < 2; i++) {
    const h = make({ x: 0, y: 0 }, 6.2, true, -1);
    hangs.push(h);
    settle(h, hangs, random);
  }
  return hangs;
}

/** Finds the next serif for a drop: not the last one, not close to its neighbour. */
export function settle(h: Hang, hangs: readonly Hang[], random: () => number): void {
  const taken = hangs.filter((o) => o !== h && o.falls && o.site >= 0);
  const free = SERIFS.map((_, i) => i).filter((i) => i !== h.site && i !== h.old && taken.every((o) => Math.abs(o.x - at(i).x) > APART));
  if (!free.length) return;
  h.site = free[Math.min(free.length - 1, Math.floor(random() * free.length))];
  h.x = at(h.site).x;
  h.y = at(h.site).y;
  h.full = 0;
}

/** Its ink is torn off: a serif drop will gather elsewhere. */
export function shake(h: Hang): void {
  h.full = 0;
  h.drip = h.back = -1;
  if (h.falls && h.site >= 0) {
    h.old = h.site;
    h.left = 0.35;
    h.site = -1;
  }
}

/** One step. `gone` hears where and how fast a drop let go; `next` finds an empty place its new serif. True while any of them moves. */
export function stepHangs(hangs: Hang[], dt: number, refill: boolean, gone: (h: Hang, y: number, vy: number, r: number) => void, next: (h: Hang) => void): boolean {
  let moving = false;
  for (const h of hangs) {
    if (h.left > 0) {
      h.left = Math.max(0, h.left - dt * 0.9);
      moving = true;
    }
    if (h.back >= 0) {
      h.back += dt;
      if (h.back > SPRING_BACK) {
        h.back = -1;
        if (h.falls) {
          h.old = h.site;
          h.left = 1;
          h.site = -1;
        }
      }
      moving = true;
    } else if (h.drip >= 0) {
      h.drip += dt;
      moving = true;
      if (h.drip >= SWELL + STRETCH) {
        const len = lengthOf(h);
        h.drip = -1;
        h.back = 0;
        h.full = 0;
        gone(h, h.y + len, 210, h.r * 1.22);
      }
    } else if (refill && h.full < 1) {
      if (h.falls && h.site < 0) next(h);
      if (!h.falls || h.site >= 0) {
        h.full = Math.min(1, h.full + dt * 0.58);
        moving = true;
      }
    }
    if (h.sway || h.swayV) {
      h.swayV += (-h.sway * 190 - h.swayV * 5) * dt;
      h.sway += h.swayV * dt;
      if (Math.abs(h.sway) < 0.05 && Math.abs(h.swayV) < 0.6) h.sway = h.swayV = 0;
      else moving = true;
    }
  }
  return moving;
}

const swollen = (h: Hang) => smooth(h.falls ? 0.35 : 0, 1, h.full);
function lengthOf(h: Hang): number {
  const rest = h.r * (h.falls ? 1.95 : 1.35) * swollen(h);
  if (h.drip < 0) return rest;
  const swell = clamp01(h.drip / SWELL);
  const pull = clamp01((h.drip - SWELL) / STRETCH);
  return rest * (1 + 0.4 * smooth(0, 1, swell)) + easeIn(pull) * (h.falls ? 40 : 10);
}

/** The wet run on the letter that feeds a serif drop, from `s0` to `s1` of its way. */
function drawRun(site: number, s0: number, s1: number, thick: number, pen: Pen): void {
  const [a, b, c] = SERIFS[site];
  const N = 7;
  const p = (s: number): Vec => ({ x: (1 - s) ** 2 * a.x + 2 * s * (1 - s) * b.x + s * s * c.x, y: (1 - s) ** 2 * a.y + 2 * s * (1 - s) * b.y + s * s * c.y });
  // A run is never one width: it beads a little where it has stood.
  const r = (s: number) => thick * (0.85 + 1.65 * s ** 1.2 + 0.28 * Math.sin(s * 9 + site * 2) * (1 - s));
  for (let i = 0; i < N; i++) {
    const [u, v] = [mix(s0, s1, i / N), mix(s0, s1, (i + 1) / N)];
    const [P, Q] = [p(u), p(v)];
    pen.seg(P.x, P.y, r(u), Q.x, Q.y, r(v));
  }
}

export function drawHangs(hangs: readonly Hang[], pen: Pen): void {
  for (const h of hangs) {
    if (h.left > 0 && h.old >= 0) drawRun(h.old, 1 - h.left, 1, 0.45 + 0.55 * h.left, pen);
    if (h.falls && h.site >= 0 && (h.full > 0.02 || h.back >= 0)) drawRun(h.site, 0, h.back >= 0 ? 1 : smooth(0, 0.42, h.full), 1, pen);
    if (h.back >= 0) {
      const k = h.back / SPRING_BACK;
      const len = (h.falls ? 46 : 14) * (1 - k) ** 2;
      pen.seg(h.x, h.y - 1.5, 2.4, h.x, h.y + len * 0.4, 0.8);
      pen.seg(h.x, h.y + len * 0.4, 0.8, h.x, h.y + len, 1.5);
      continue;
    }
    const k = swollen(h);
    if (k <= 0.02) continue;
    const pull = h.drip < 0 ? 0 : clamp01((h.drip - SWELL) / STRETCH);
    const r = h.r * mix(0.3, 1, k) * (h.drip < 0 ? 1 : 1 + 0.22 * smooth(0, SWELL, h.drip));
    const len = lengthOf(h);
    const [bx, by] = [h.x + h.sway, h.y + len];
    if (h.falls) {
      // The run flows over the edge and widens into the drop in one line; the neck gives way before it breaks.
      const top = mix(2.5, 1.5, pull);
      const neck = mix(r * 0.46, 0.55, smooth(0, 0.75, pull));
      pen.seg(h.x, h.y - 1, top, h.x + h.sway * 0.15, h.y + len * 0.3, mix(top, neck, 0.7));
      pen.seg(h.x + h.sway * 0.15, h.y + len * 0.3, mix(top, neck, 0.7), mix(h.x, bx, 0.6), h.y + len * 0.66, mix(neck, r * 0.74, 0.55 * (1 - pull)));
      pen.seg(mix(h.x, bx, 0.6), h.y + len * 0.66, mix(neck, r * 0.74, 0.55 * (1 - pull)), bx, by, r * 0.86);
    } else {
      const neck = mix(r * 0.62, 0.55, smooth(0, 0.75, pull));
      pen.seg(h.x, h.y - 2.5, r * 0.5, h.x + h.sway * 0.2, h.y + len * 0.36, neck);
      pen.seg(h.x + h.sway * 0.2, h.y + len * 0.36, neck, bx, by, Math.max(neck, r * 0.55));
    }
    pen.bead(bx, by, h.falls ? r * 0.9 : r, 0, 1, (h.falls ? 1.25 : 1.18) + pull * 0.3);
  }
}

export const landing = (h: Hang) => ({ x: h.x, y: FOOT - 3 });
