/** From the state of the play to what the two canvases draw. Pure. */
import { clamp, type Rect } from "../kit";
import { BONE, PIVOT } from "./bones";
import type { Crumb } from "./crumb";
import { BULB_DROP, type HeroScene } from "./layout";
import type { Lights } from "./lamp";
import { carry, createSkeleton, morselOf, solve, type Skeleton } from "./pose";
import { CH, type Rig } from "./rig";
import type { RoomLight } from "./room";
import type { CrumbDraw, MouseDraw, StageFrame } from "./stage-gl";
import { LAMP_TILT } from "./tilt";
import { add, apply, mix3, mul, rotX, rotZ, times, type M3, type V3 } from "./vec";

const WARM: V3 = [3.1, 2.3, 1.45];
const SKY: V3 = [0.075, 0.095, 0.062];
const BOUNCE: V3 = [0.15, 0.125, 0.085];

/** What there is to be seen. The first mouse is the grown one. */
export interface Cast {
  mice: readonly Rig[];
  crumbs: readonly Crumb[];
  lights: Lights;
}
export interface View {
  frame: (s: HeroScene, c: Cast, win: Rect, px: number) => StageFrame;
  room: (s: HeroScene, l: Lights) => RoomLight;
  /** The bones as last drawn, one set for each mouse. */
  bones: readonly Skeleton[];
}
/** A point as the lens sees it, layer px. */
export function seen(s: HeroScene, p: V3, foot: V3, tilt: number): [number, number] {
  const [c, t] = [Math.cos(tilt), Math.sin(tilt)];
  const [y, z] = [p[1] - foot[1], p[2] - foot[2]];
  const depth = z * c + y * t + foot[2];
  const up = foot[1] + y * c - z * t - foot[2] * t;
  const k = s.lens[2] / (s.lens[2] - depth);
  return [s.lens[0] + (p[0] - s.lens[0]) * k, -(s.lens[1] + (up - s.lens[1]) * k)];
}
export const footOf = (s: HeroScene, r: Rig): V3 => {
  const x = (r.v[0] + r.v[3]) / 2;
  return [x, s.floor.body(x), s.floor.mid];
};

export function createView(): View {
  const bones: Skeleton[] = [];
  const hang = (s: HeroScene, l: Lights) => {
    const at: V3 = [s.lamp.x, -s.lamp.y, 0];
    const turn: M3 = times(rotZ(l.swing), rotX(l.swing * 0.35));
    return { at, turn, bulb: add(at, mul(apply(turn, [0, -BULB_DROP, 0]), s.lamp.size)) };
  };
  return {
    bones,
    frame(s, { mice, crumbs, lights }, win, px) {
      const list: number[] = [];
      const drawn: MouseDraw[] = [];
      const held: CrumbDraw[] = [];
      mice.forEach((r, n) => {
        const b = (bones[n] ??= createSkeleton());
        solve(b, r);
        const { u } = r;
        const mid = (bone: number, up = 0) => add(carry(b, bone, PIVOT[bone], u), [0, up * u, 0]);
        const ball = (at: V3, size: number) => list.push(...at, size * u);
        if (n === 0) {
          ball(mid(BONE.pelvis), 12.6);
          ball(mid(BONE.loin, -1), 11.8);
          ball(mid(BONE.chest, -1), 9.4);
          ball(mid(BONE.head), 8.2);
          ball(add(r.feet[0].at, [0, 3 * u, 0]), 4.4);
          ball(add(r.feet[1].at, [0, 3 * u, 0]), 4.4);
        } else if (list.length < 32) ball(mid(BONE.loin, -1), 15);
        const wide = r.headSize > 1 ? 1.5 : 1;
        // Hanging behind the letters, all of it but its paws on the edge is behind them.
        const over = clamp((s.floor.back - r.v[CH.pz]) / (8 * u), 0, 1);
        // Lower than that not even the tip of its nose is before them.
        const low = clamp((s.floor.body(r.v[CH.cx]) - 20 * u - Math.max(r.v[CH.cy], r.v[CH.py] - 6 * u)) / (6 * u), 0, 1);
        drawn.push({ back: s.floor.back + over * (3.2 + low * 90) * u, rows: b.rows, foot: footOf(s, r), wild: r.wild, share: wide > 1 ? 0.4 : 1, full: wide });
      });
      for (const c of crumbs) {
        const by = c.state === "held" ? c.by : null;
        // From the floor to its mouth it does not jump.
        if (by) c.at = mix3(c.at, carry(bones[Math.max(0, mice.indexOf(by))], BONE.head, morselOf(by), by.u), clamp(c.age / 0.12, 0.15, 1));
        const floor: V3 = by ? footOf(s, by) : [c.at[0], s.floor.body(c.at[0]), s.floor.mid];
        if (!c.fleck && list.length < 32) list.push(...c.at, c.r * 0.9 * s.u);
        held.push({ at: c.at, size: c.r * s.u, turn: c.turn, seed: c.seed, bites: c.bites, floor });
      }
      const { at, turn, bulb } = hang(s, lights);
      const near = lights.glow > 1 ? 1 + (lights.glow - 1) * 0.42 : lights.glow;
      return {
        win, px, lens: s.lens, deep: s.deep, ink: s.ink, balls: Float32Array.from(list), mice: drawn, crumbs: held,
        light: { lamp: [bulb[0], bulb[1], 34 * s.unit], color: mul(WARM, near), reach: 215 * s.unit, sky: SKY, bounce: mul(BOUNCE, 0.55 + 0.45 * near), glint: [0.35, 0.42, 0.34] },
        lamp: { at, size: s.lamp.size, turn, glow: lights.glow },
      };
    },
    room(s, l) {
      const { bulb, at } = hang(s, l);
      const [bx, by] = seen(s, bulb, at, LAMP_TILT);
      return { bulb: [bx, by], lean: clamp(Math.sin(l.swing), -0.5, 0.5), glow: l.glow, answer: l.answer, time: l.time };
    },
  };
}
