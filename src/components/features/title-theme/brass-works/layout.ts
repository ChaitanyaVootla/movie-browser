/** Where the works stand: the arbors of the movement (works units, y up, the centre wheel's arbor is 0,0) and how they lie in the hero. Pure. */
import { clamp, type Rect } from "../kit";
import { ESCAPE, TEETH } from "./train";
import type { Vec2 } from "./mesh";

/** Pitch radii. Meshing pairs share the size of their teeth. */
const M1 = 3.28;
const M2 = 3.34;
const M3 = 3.4;
export const R = {
  barrel: (TEETH.barrel * M1) / 2,
  leaf1: (TEETH.leaf * M1) / 2,
  hour: (TEETH.hour * M1) / 2,
  centre: (TEETH.centre * M2) / 2,
  leaf2: (TEETH.leaf * M2) / 2,
  third: (TEETH.third * M2) / 2,
  far: (TEETH.far * M3) / 2,
  farLeaf: (TEETH.farLeaf * M3) / 2,
  escape: 57,
  balance: 66,
  ratchet: 45,
  /** Lever arbor to the middle of the balance; the fork ends `fork` from the arbor, the roller's pin runs at `roller`. */
  lever: 64,
  fork: 51,
  roller: 13.5,
} as const;

export const ARBORS = ["centre", "barrel", "third", "escape", "lever", "balance", "hour", "far"] as const;
export type Arbor = (typeof ARBORS)[number];
/** Direction (degrees, y up) from one arbor to the next one down the train. */
export type Directions = Record<Exclude<Arbor, "centre">, number>;

export interface Arrangement {
  at: Record<Arbor, Vec2>;
  dirs: Directions;
  /** Feet of the front fingers. */
  feet: Record<"bridge" | "third" | "escape" | "lever" | "balance" | "hour" | "far", Vec2>;
}

const along = (from: Vec2, deg: number, by: number): Vec2 => [from[0] + Math.cos((deg * Math.PI) / 180) * by, from[1] + Math.sin((deg * Math.PI) / 180) * by];

export function arrange(dirs: Directions, feet: Record<keyof Arrangement["feet"], number>): Arrangement {
  const centre: Vec2 = [0, 0];
  const barrel = along(centre, dirs.barrel, R.barrel + R.leaf1);
  const third = along(centre, dirs.third, R.centre + R.leaf2);
  const escape = along(third, dirs.escape, R.third + R.leaf2);
  const lever = along(escape, dirs.lever, R.escape * ESCAPE.reach);
  const balance = along(lever, dirs.balance, R.lever);
  const hour = along(centre, dirs.hour, R.hour + R.leaf1);
  const far = along(hour, dirs.far, R.far + R.farLeaf);
  return {
    at: { centre, barrel, third, escape, lever, balance, hour, far },
    dirs,
    feet: {
      bridge: along(barrel, feet.bridge, 131),
      third: along(third, feet.third, 104),
      escape: along(escape, feet.escape, 82),
      lever: along(lever, feet.lever, 50),
      balance: along(balance, feet.balance, 95),
      hour: along(hour, feet.hour, 92),
      far: along(far, feet.far, 104),
    },
  };
}

export type Kind = "wide" | "close" | "tall";
/** wide: beside and behind a title with room on its right. close: huddled in the little room between title and face. tall: up in the dark corner over a phone's title. */
export const PLANS: Record<Kind, Arrangement> = {
  wide: arrange({ barrel: 32, third: -45, escape: -24, lever: -75, balance: -18, hour: 172, far: 168 }, { bridge: 62, third: -112, escape: 52, lever: -160, balance: -148, hour: 100, far: 66 }),
  close: arrange({ barrel: 75, third: 35, escape: -25, lever: -110, balance: -150, hour: 190, far: 168 }, { bridge: 90, third: -95, escape: 70, lever: -20, balance: 190, hour: 100, far: 66 }),
  tall: arrange({ barrel: 118, third: 20, escape: 62, lever: 100, balance: 160, hour: -62, far: -10 }, { bridge: 170, third: -60, escape: -20, lever: 30, balance: 90, hour: 200, far: 120 }),
};
/** Ball round the works for the shadow map, and the strip the dust drifts in (works units). */
export const ROOM: Record<Kind, { mid: readonly [number, number, number]; r: number; dust: { x: number; width: number } }> = {
  wide: { mid: [10, -40, 30], r: 400, dust: { x: -330, width: 760 } },
  close: { mid: [-90, 20, 30], r: 390, dust: { x: -330, width: 620 } },
  tall: { mid: [0, 40, 30], r: 330, dust: { x: -200, width: 460 } },
};

export interface Scene {
  /** The hero in layer space. */
  dx: number;
  dy: number;
  width: number;
  height: number;
  phone: boolean;
  ink: Rect;
  /** Part of the hero the canvas covers. */
  canvas: { width: number; height: number };
  kind: Kind;
  /** Px per works unit and where the middle of the works (their `pivot`) stands on screen. */
  scale: number;
  cx: number;
  cy: number;
  pivot: Vec2;
  /** The words under the title: the works fade out before them. */
  words: Rect;
}

export interface Measured {
  dx: number;
  dy: number;
  width: number;
  height: number;
  phone: boolean;
  ink: Rect;
  words: Rect;
  /** Where the man's sleeve begins, and his hair: the works end at the one, or, without room, before the other. */
  sleeve: number;
  hair: number;
}

/** From the middle of the wide works to their right end, and from the title's end to that middle (works units). */
const REACH = 245;
const BESIDE = 119;

export function placeWorks(m: Measured): Scene {
  const { ink } = m;
  const end = ink.left + ink.width;
  const { sleeve, hair, ...rest } = m;
  const room = sleeve - end;
  if (m.phone || (room < 225 && ink.top > 200)) {
    const scale = m.phone ? 0.46 * clamp(ink.width / 260, 0.8, 1.15) : clamp((hair - 40) / 400, 0.46, 0.72);
    const k = scale / 0.46;
    return { ...rest, kind: "tall", scale, pivot: [0, 0], cx: m.phone ? ink.left + 34 : 82 * k, cy: ink.top - 62 * k, canvas: { width: m.width, height: m.height } };
  }
  if (room < 225) {
    const scale = 0.55 * clamp((hair - 12 - end) / 136, 0.75, 1.3);
    return { ...rest, kind: "close", scale, pivot: [0, 0], cx: end - 5 * scale, cy: ink.top + ink.height * 0.56, canvas: { width: Math.min(m.width, Math.round(hair + 40)), height: m.height } };
  }
  // As big as the title and the hero ask for, but its bright end must fit between the title and the man.
  const scale = clamp(Math.min((ink.width / 500) * clamp(m.height / 540, 1, 1.25), (room + 14) / (REACH + BESIDE)), 0.6, 1.5);
  return {
    ...rest,
    kind: "wide",
    scale,
    pivot: [70, -40],
    cx: end + BESIDE * scale,
    // Lifted where its foot would run out of the picture.
    cy: Math.min(ink.top + ink.height * 0.5 + 40 * scale, m.height - 14 - 246 * scale),
    canvas: { width: Math.min(m.width, Math.round(sleeve + 34)), height: m.height },
  };
}
