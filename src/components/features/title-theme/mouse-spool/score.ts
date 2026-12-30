/** Writes one move: keys for the body, swings for the feet. Everything starts from how the mouse is now. Pure. */
import { clamp } from "../kit";
import { track, type Key } from "./curve";
import type { Floor } from "./ground";
import type { Posture } from "./posture";
import { CH, CHANNELS, type Channel, type Move, type Rig, type Swing } from "./rig";
import type { V3 } from "./vec";

/** The point between the hind feet, and which way it looks. */
export interface Stand {
  x: number;
  z: number;
  yaw: number;
}
export type FootNo = 0 | 1 | 2 | 3;
export const FEET = [0, 1, 2, 3] as const;
/** Half the distance between the hind feet, and between the front ones. */
const WIDE = [9.2, 5.8] as const;
export interface Aim {
  /** Turn of the head against the body. */
  look?: number;
  /** Raise or lower the head. */
  nod?: number;
  tilt?: number;
  /** Turn of the chest against the hips. */
  bend?: number;
  up?: number;
}

export const standOf = (r: Rig): Stand => ({ x: (r.feet[0].at[0] + r.feet[1].at[0]) / 2, z: (r.feet[0].at[2] + r.feet[1].at[2]) / 2, yaw: r.v[CH.yp] });
/** From a stand, `along` its way and `side` to its left, units. */
export const from = (s: Stand, along: number, side: number, u: number): [x: number, z: number] => [
  s.x + (along * Math.cos(s.yaw) + side * Math.sin(s.yaw)) * u,
  s.z + (side * Math.cos(s.yaw) - along * Math.sin(s.yaw)) * u,
];
/** Turns towards us first: -PI/2 looks at us, 0 right, -PI left. */
export const wayOf = (yaw: number): 1 | -1 => (Math.cos(yaw) >= 0 ? 1 : -1);

export class Score {
  private readonly keys: Key[][] = Array.from({ length: CHANNELS }, () => []);
  private readonly swings: Swing[] = [];
  constructor(
    readonly rig: Rig,
    readonly floor: Floor
  ) {}
  key(c: Channel, t: number, v: number, slope?: number): this {
    this.keys[CH[c]].push(slope === undefined ? [t, v] : [t, v, slope]);
    return this;
  }
  /** The whole body at a time; feet are not touched. */
  body(t: number, s: Stand, p: Posture, aim: Aim = {}): this {
    const { u } = this.rig;
    const [px, pz] = from(s, p.hips[0], 0, u);
    const [cx, cz] = from({ ...s, yaw: s.yaw + (aim.bend ?? 0) * 0.4 }, p.chest[0], 0, u);
    const up = (aim.up ?? 0) * u;
    this.key("px", t, px).key("pz", t, pz).key("py", t, this.floor.body(px) + p.hips[1] * u + up);
    this.key("cx", t, cx).key("cz", t, cz).key("cy", t, this.floor.body(cx) + p.chest[1] * u + up);
    this.key("yp", t, s.yaw).key("yc", t, s.yaw + (aim.bend ?? 0)).key("yh", t, s.yaw + (aim.bend ?? 0) + (aim.look ?? 0));
    this.key("cp", t, p.cp).key("np", t, p.np + (aim.nod ?? 0) * 0.5).key("hp", t, p.hp + (aim.nod ?? 0)).key("tilt", t, aim.tilt ?? 0);
    return this.key("ears", t, p.ears).key("lift", t, p.lift);
  }
  /** The stand its hind feet can really have near this one. */
  seat(s: Stand): Stand {
    const [a, b] = [this.hold(0, s, 0).at, this.hold(1, s, 0).at];
    return { ...s, x: (a[0] + b[0]) / 2 };
  }
  /** Where foot `i` stands for a stand: on ink, never past the edge. A front foot comes back to the body rather than reach over a gap. */
  hold(i: FootNo, s: Stand, along: number, way = along > 0 ? -wayOf(s.yaw) : 0, wide = 1): { at: V3; yaw: number } {
    const m = i % 2 ? -1 : 1;
    const [x, z] = from(s, along, m * WIDE[i < 2 ? 0 : 1] * wide, this.rig.u);
    const [hx, hy] = this.floor.hold(x, way);
    return { at: [hx, hy, this.floor.middle(z)], yaw: s.yaw - 0.13 * m };
  }
  swing(s: Swing): this {
    this.swings.push(s);
    return this;
  }
  step(foot: FootNo, t0: number, t1: number, to: { at: V3; yaw: number; lean?: number }, high: number, flex?: number): this {
    return this.swing({ foot, t0, t1, to: to.at, yaw: to.yaw, lean: to.lean, high: high * this.rig.u, flex });
  }
  /** Puts down what is in the air, takes small steps where a foot stands more than `slack` from where the posture wants it. */
  feet(t0: number, t1: number, s: Stand, p: Posture, slack = 3.5): this {
    const { rig } = this;
    let late = 0;
    for (const i of FEET) {
      const f = rig.feet[i];
      if (i > 1 && p.front === null) continue;
      const to = this.hold(i, s, i < 2 ? 0 : (p.front ?? 0));
      const far = Math.hypot(to.at[0] - f.at[0], to.at[2] - f.at[2]) / rig.u;
      const low = f.at[1] < to.at[1] - 6 * rig.u;
      if (!f.up && !low && far < slack && Math.abs(f.yaw - to.yaw) < 0.5) continue;
      const [a, b] = [t0 + late, Math.max(t0 + late + 0.07, t1)];
      this.step(i, a, b, to, clamp(far * 0.14, 0.8, 4));
      late += 0.03;
    }
    return this;
  }
  paws(t: number, up: number, grip?: number, late = 0.03): this {
    this.key("left", t, up).key("right", t + late, up);
    if (grip !== undefined) this.key("grip", t, grip);
    return this;
  }
  done(name: string, dur: number): Move {
    const { v, d } = this.rig;
    const tracks: [number, ReturnType<typeof track>][] = [];
    this.keys.forEach((k, c) => {
      const moving = Math.abs(d[c]) > 1e-3;
      if (!k.length && !moving) return;
      // What no key mentions runs out gently.
      const list = k.length ? [...k].sort((a, b) => a[0] - b[0]) : [[0.13, v[c] + d[c] * 0.045] as Key];
      tracks.push([c, track(v[c], d[c], list)]);
    });
    return { name, dur, tracks, swings: this.swings };
  }
}
