/** How the photograph answers: the gust through its grass, the sky behind the two men, the shot. Pure clockwork. */
import { clamp } from "../kit";
import { MUZZLE, type Layout } from "./layout";
import type { Mood } from "./still";
import type { V } from "./view";
import { onScreen } from "./view";

export interface Answer {
  break: (at: V, l: Layout) => void;
  /** The new chain comes tight: a thump, no flare. */
  jolt: (l: Layout) => void;
  shoot: () => void;
  /** A shot hits iron that lies about. */
  hit: (at: V) => void;
  /** True while something is still to be seen. */
  step: (dt: number) => boolean;
  mood: (strain: number, wind: number) => Mood;
  /** Where the gust's front is now: from which share of the picture, how far (picture heights), how strong. */
  front: () => { from: number; way: number; strong: number } | null;
  flash: (l: Layout, muzzle: V) => [number, number, number, number];
}

export function createAnswer(): Answer {
  let gust = -1;
  let strong = 1;
  let origin = 0.4;
  let flare = -1;
  let shot = -1;
  let light = -1;
  let glow = 0;
  let where: V = { x: 0, y: 0, z: 0 };
  let time = 0;
  const share = (l: Layout, at: V) => clamp((onScreen(l.view, at).x - l.view.still[0]) / l.view.still[2], -0.2, 1.1);
  return {
    break(at, l) {
      gust = flare = light = 0;
      strong = 1;
      glow = 3.4;
      origin = share(l, at);
      where = { x: at.x, y: at.y, z: at.z + 40 };
    },
    jolt(l) {
      gust = 0;
      strong = 0.35;
      origin = share(l, l.foot);
    },
    shoot() {
      shot = 0;
    },
    hit(at) {
      light = 0;
      glow = 1.8;
      where = { x: at.x, y: at.y, z: at.z + 30 };
    },
    step(dt) {
      time += dt;
      if (gust >= 0) gust = gust + dt > 4.2 ? -1 : gust + dt;
      if (flare >= 0) flare = flare + dt > 4 ? -1 : flare + dt;
      if (shot >= 0) shot = shot + dt > 0.3 ? -1 : shot + dt;
      if (light >= 0) light = light + dt > 0.5 ? -1 : light + dt;
      return gust >= 0 || flare >= 0 || shot >= 0 || light >= 0;
    },
    mood(strain, wind) {
      const f = flare < 0 ? 0 : Math.min(1, flare / 0.14) * Math.exp(-Math.max(0, flare - 0.3) * 1.35) * (1 - clamp((flare - 3.2) / 0.8, 0, 1));
      const bang = shot < 0 ? 0 : Math.exp(-shot * 17);
      const g: Mood["gust"] =
        gust >= 0
          ? [strong * Math.min(1, gust / 0.1) * (1 - clamp((gust - 2.8) / 1.4, 0, 1)), origin, gust, 0.5 * Math.exp(-gust * 0.8)]
          : wind !== 0
            ? [0.3 * Math.abs(wind), -999, time, 1]
            : [0, 0, 0, 0];
      return { strain: strain * strain * (3 - 2 * strain), flare: 1.25 * f + 0.22 * bang, muzzle: [MUZZLE[0], MUZZLE[1], bang], gust: g };
    },
    front: () => (gust >= 0 && gust < 1.1 ? { from: origin, way: gust * 1.5, strong } : null),
    flash(l, muzzle) {
      if (light >= 0) return [where.x, where.y, where.z, glow * Math.exp(-light * 11)];
      if (shot >= 0) return [muzzle.x, muzzle.y, muzzle.z + 0.1 * l.view.still[3], 2.6 * Math.exp(-shot * 17)];
      return [0, 0, 0, 0];
    },
  };
}
