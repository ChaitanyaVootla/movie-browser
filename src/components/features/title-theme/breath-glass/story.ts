/** What the pane does by itself, and what a click does on each go (pure). */
import { between, clamp, lerp, smoothstep, type Point, type Rng } from "../kit";
import type { Breath } from "./breath";
import { onPane, type GlassScene } from "./layout";

/** The unseen finger: one open, slow curve from beside the letters up over the huge shape. */
export function strokePoints(s: GlassScene, second = false): Point[] {
  const at = (u: number, v: number) => onPane(s, u, v);
  if (s.over) return second ? [at(0.78, 0.62), at(0.66, 0.36), at(0.56, 0.56), at(0.44, 0.34)] : [at(0.17, 0.74), at(0.25, 0.3), at(0.42, 0.24), at(0.63, 0.47)];
  if (second) return [at(0.7, 0.62), at(0.62, 0.3), at(0.5, 0.52), at(0.4, 0.26)];
  // It starts beside the last letter, or over it where the title reaches under the shape.
  const from = at(0.17, 0.52);
  if (s.ink && from.x < s.ink.left + s.ink.width + 30) from.y = Math.min(from.y, s.ink.top - 34);
  return [from, at(0.24, 0.2), at(0.38, 0.14), at(0.56, 0.36)];
}

const bend = (a: number, b: number, c: number, d: number, t: number) => {
  const k = 1 - t;
  return k * k * k * a + 3 * k * k * t * b + 3 * k * t * t * c + t * t * t * d;
};

/** A hand's way along the curve: it starts slowly, hesitates once, and lifts off at speed. */
export function strokeAt(p: readonly Point[], t: number): Point {
  const k = clamp(t, 0, 1);
  const g = k + 0.045 * Math.sin(k * Math.PI * 2) * (1 - k) - 0.03 * Math.sin(k * Math.PI * 4);
  const e = smoothstep(-0.12, 1.06, g) / smoothstep(-0.12, 1.06, 1);
  const from = smoothstep(-0.12, 1.06, 0) / smoothstep(-0.12, 1.06, 1);
  const q = (e - from) / (1 - from);
  return { x: bend(p[0].x, p[1].x, p[2].x, p[3].x, q), y: bend(p[0].y, p[1].y, p[2].y, p[3].y, q) };
}

/** Seconds from the glass being there. */
export const OPENING = { breath: 0.35, stroke: 2.2, lift: 4.9 } as const;

/** The first breath lies where the stroke will run. */
export function firstBreath(s: GlassScene, seed: number): Breath {
  const p = s.over ? onPane(s, 0.4, 0.46) : onPane(s, 0.33, 0.34);
  return { x: p.x, y: p.y, r: s.breath * (s.phone ? 1.25 : 1.4), force: 1.9, rise: 2.1, age: 0, seed };
}

/** A soft breath near the title, never twice in the same place. */
export function softBreath(s: GlassScene, rng: Rng): Breath {
  const ink = s.ink ?? { left: s.w * 0.1, top: s.h * 0.4, width: s.w * 0.3, height: 40 };
  const x = s.over ? between(rng, 0.2, 0.85) * s.w : lerp(ink.left + ink.width * 0.75, s.view.x + s.view.w * 0.62, rng());
  const y = s.over ? between(rng, 0.25, 0.72) * (ink.top || s.h * 0.4) : between(rng, 0.24, 0.62) * s.h;
  return { x, y, r: s.breath * between(rng, 0.85, 1.25), force: between(rng, 1.1, 1.5), rise: between(rng, 2.2, 3.2), age: 0, seed: rng() * 90 };
}

/** The first and the second go; the third is `RAIN`. */
export function clickBreaths(s: GlassScene, x: number, y: number, go: number, rng: Rng): Breath[] {
  const seed = rng() * 90;
  if (go % 3 === 1) return [{ x, y, r: s.breath * 1.15, force: 2.1, rise: 1.4, age: 0, seed }];
  // Twice, from closer by: two short breaths, the second beside the first and wetter, so that the glass begins to drip.
  const side = x > s.w * 0.6 ? -1 : 1;
  return [
    { x, y, r: s.breath * 0.95, force: 2, rise: 0.8, age: 0, seed },
    { x: x + side * s.breath * 0.62, y: y + s.breath * 0.16, r: s.breath * 1.3, force: 2.6, rise: 1.3, age: -0.75, seed: seed + 11 },
  ];
}

/** The third go, in seconds: one long breath over the whole pane, every trace comes out, runs, and all of it streams down. */
export const RAIN = { rise: 2.7, weep: 2.5, fall: 4.0, fallen: 6.3, clean: 12.5, end: 20 } as const;

export interface RainNow {
  /** The falling edge of the sheet, px from the top; under 0 it has not begun. */
  front: number;
  /** Length of its tongues, px. */
  tongue: number;
  /** 0..1: water still running over the clean glass behind it. */
  film: number;
  /** 0..1: how far the fog outside has thinned. */
  deep: number;
  /** 0..1: how much of the mist that lives here by itself may come back. */
  live: number;
}

export function rainAt(t: number, h: number): RainNow {
  const k = clamp((t - RAIN.fall) / (RAIN.fallen - RAIN.fall), 0, 1);
  const y = k ** 1.55 * (h + 330) - 40;
  return {
    front: t < RAIN.fall ? -400 : y,
    tongue: 30 + 150 * k,
    film: t < RAIN.fall ? 0 : 1 - smoothstep(RAIN.fallen - 0.5, RAIN.fallen + 1.9, t),
    deep: smoothstep(RAIN.fall + 0.5, RAIN.fallen + 1.4, t) * (1 - smoothstep(RAIN.clean, RAIN.end, t)),
    live: t < RAIN.fall ? 1 : smoothstep(RAIN.clean - 1, RAIN.end, t),
  };
}
