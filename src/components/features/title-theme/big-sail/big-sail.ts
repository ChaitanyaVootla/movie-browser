/** One Piece: a huge old sail with the title on it, a straw hat on its yard. The hand is the wind; the third click is the gale. */
import { clamp, type Rect } from "../kit/geometry";
import type { SurfaceScene } from "../kit/surface";
import type { MeshPlay, MeshSpec, Tools } from "../kit/mesh/run-mesh";
import { BIT } from "../kit/mesh/mesh-stage";
import type { Move } from "../nailed-door/aside";
import { about, Hat } from "./hat";
import { Body, CORNERS, order } from "./rig";
import { Sail, type Rig } from "./sail";
import { BIT_GLSL, ROOM, SKIN, UNIFORMS } from "./shaders";

const ease = (t: number) => t * t * (3 - 2 * t);
/** In the still they begin here; the one in the middle begins there. */
const CREW = 0.15;
const CAPTAIN = 0.365;

export function rigOf(s: SurfaceScene): Rig {
  const { ink } = s;
  const k = ink.width / 500;
  const right = ink.left + ink.width;
  const eye = [s.width * 0.42, s.height * 0.42, 1500] as const;
  if (s.phone) {
    const y = ink.top - 15 * k;
    return {
      k, yard: { left: -20, right: s.width + 20, y }, top: [Math.max(5, ink.left - 27 * k), Math.min(s.width - 5, right + 27 * k)], foot: [Math.max(3, ink.left - 31 * k), Math.min(s.width - 3, right + 31 * k)],
      long: ink.height + 21 * k, cleats: [[-24, ink.top + ink.height + 90, 20], [s.width + 24, ink.top + ink.height + 90, 20]], hat: { x: Math.min(s.width - 15, right + 33 * k), y: y + 2, rope: 6 * k, r: 23 * k }, eye,
    };
  }
  const y = Math.max(15, ink.top - 108 * k);
  const room = Math.min(58 * k, s.width - right - 24, s.still.left + CREW * s.still.width - right - 14 > 20 ? 88 * k : 24 * k);
  return {
    k, yard: { left: Math.max(-20, ink.left - 66 * k), right: right + room + 36 * k, y },
    top: [Math.max(12, ink.left - 36 * k), right + room - 6 * k], foot: [Math.max(8, ink.left - 40 * k), right + room],
    long: ink.top + ink.height + 23 * k - y, cleats: [[ink.left - 90 * k, s.height + 40, 20], [right + room + 44 * k, s.height + 40, 20]],
    hat: { x: right + room - 3 * k, y: y + 4 * k, rope: 22 * k, r: 35 * k }, eye,
  };
}

const SAME = about([0, 0, 0], 0, 0, 0);

function play({ scene: s, time, rng, now }: Tools): MeshPlay {
  const rig = rigOf(s);
  const { k } = rig;
  const sail = new Sail(rig);
  const body = new Body(rig);
  let points = body.build(sail, 0);
  let fresh = true;
  let [sea, busy, gale] = [0, 0, false];
  const hat = new Hat(rig, sail);
  const { swing, tip, lift, spin } = hat;
  const spray: { x: number; y: number; z: number; vx: number; vy: number; size: number; age: number; life: number }[] = [];

  const hold = (seconds: number) => {
    busy++;
    time.after(seconds, () => busy--);
  };
  const gust = (much: number, way: number) => {
    lift.v += much * 6;
    swing.v -= way * much * 2.4;
    tip.v += way * much * 4;
    spin.v += (rng() - 0.3) * much * 9;
  };
  const wet = (n: number, much: number) => {
    for (let i = 0; i < n; i++) spray.push({
      x: rig.foot[0] + rng() * (rig.foot[1] - rig.foot[0]), y: rig.yard.y + rig.long * (0.75 + 0.3 * rng()), z: 20 + rng() * 120,
      vx: (rng() - 0.35) * 190 * much, vy: -(120 + 330 * rng()) * much, size: (1.4 + 3.6 * rng() ** 2) * k, age: -rng() * 0.5, life: 0.7 + 0.7 * rng(),
    });
  };
  /** The wind comes over the sail from one side to the other. */
  const sweep = (much: number, long: number, way: number) => {
    let last = 0;
    time.over(long, (t) => {
      const step = Math.min(0.12, t - last);
      last = t;
      if (step > 0) sail.blow(way > 0 ? t * 1.1 - 0.05 : 1.05 - t * 1.1, 0.45 + 0.3 * Math.sin(t * 5), 105 * k, much * step * 9 * k);
    });
    time.over(long * 0.6, (t) => (sail.full.v += 0.32 * (1 - t) * (much / 300)));
  };

  /** The hat's place for its shadow on the cloth. */
  const shadow = () => {
    const { at, way } = hat.brim();
    return { uHat: [...at, rig.hat.r], uHatWay: way };
  };

  return {
    stroke: ({ from, to, speed }) => {
      const [dx, dy] = [to.x - from.x, to.y - from.y];
      const far = Math.hypot(dx, dy);
      const strong = clamp(speed / 1100, 0.15, 1);
      const steps = Math.min(8, Math.ceil(far / (34 * k)));
      let on = false;
      for (let i = 1; i <= steps; i++) {
        const [u, v] = sail.under(from.x + (dx * i) / steps, from.y + (dy * i) / steps);
        if (u < -0.06 || u > 1.06 || v < -0.05 || v > 1.12) continue;
        on = true;
        sail.blow(u, clamp(v, 0.12, 1), (44 + 34 * strong) * k, clamp((far / steps) * 13, 0, 420) * (0.4 + 0.9 * strong) * k);
      }
      const all = (on ? 1 : 0.55) * strong;
      sail.full.v = clamp(sail.full.v + (far / k) * 0.012 * all, -9, 7);
      sail.aside.v = clamp(sail.aside.v + dx * 1.5 * all, -230 * k, 210 * k);
      const near = Math.exp(-(((to.x - rig.hat.x) ** 2 + (to.y - rig.hat.y - rig.hat.r) ** 2) / (90 * k) ** 2));
      swing.v = clamp(swing.v - (dx / k) * (0.004 + 0.05 * near), -8, 8);
      tip.v = clamp(tip.v + (dx / k) * (0.004 + 0.05 * near), -11, 11);
      lift.v = clamp(lift.v + (far / k) * (0.006 + 0.03 * near) * strong, -8, 9);
      spin.v = clamp(spin.v + (dx / k) * 0.06 * near, -14, 14);
      sail.moving = true;
    },
    click: (go, x, y) => {
      const [u, v] = sail.under(x, y);
      const at = [clamp(u, 0.12, 0.88), clamp(v, 0.3, 0.85)] as const;
      if (go === 1) {
        // A blow right there: it bulges, and a ring runs out from it.
        sail.blow(at[0], at[1], 92 * k, 1100 * k);
        time.after(0.13, () => sail.blow(at[0], at[1], 70 * k, -800 * k));
        sail.full.v += s.phone ? 5.5 : 4.2;
        gust(1.05, u < 0.5 ? 1 : -1);
        spin.v += 13;
      } else if (go === 2) {
        if (busy) return sail.blow(at[0], at[1], 110 * k, 900 * k);
        // The right rope slips: that corner cracks in the wind until it is hauled in.
        hold(2.9);
        sail.full.v += 5;
        sail.blow(0.85, 0.85, 120 * k, 800 * k);
        time.over(0.26, (t) => (sail.loose[1] = ease(t)), 0.06);
        time.over(0.62, (t) => (sail.loose[1] = 1 - ease(t)), 1.75);
        time.after(0.1, () => { gust(1.1, 1); wet(44, 0.9); });
        time.after(0.9, () => gust(0.8, -1));
        time.after(2.3, () => { sail.blow(0.8, 0.8, 90 * k, -900 * k); sail.full.v += 5; });
      } else {
        if (gale) return;
        gale = true;
        hold(6.6);
        sail.full.v += 8;
        sweep(420, 0.45, 1);
        gust(1.3, 1);
        // Both ropes part: it streams up over the yard, and there is the sea.
        time.over(0.2, (t) => (sail.loose = [t, t]), 0.32);
        time.over(1.15, (t) => (sail.fly = t * t * (2.2 - 1.2 * t)), 0.42);
        time.over(0.9, (t) => (sea = ease(t)), 0.65);
        // The sail goes by before the hat, up and down again: the wind has the hat beside it then.
        for (const [when, long, a, b] of [[0.14, 0.3, 0, 1], [1.3, 0.7, 1, 0], [3.4, 0.4, 0, 1], [5.25, 0.8, 1, 0]]) time.over(long, (t) => (hat.away = a + (b - a) * ease(t)), when);
        for (const at_ of [0.4, 0.75, 1.3]) time.after(at_, () => wet(70, 1.15));
        for (const at_ of [0.9, 1.5, 2.1, 2.8, 3.3]) time.after(at_, () => gust(0.75, rng() - 0.4));
        // Hauled in again, in three pulls.
        const pulls = [[3.5, 1, 0.62], [4.05, 0.62, 0.3], [4.6, 0.3, 0]] as const;
        for (const [when, a, b] of pulls) time.over(0.5, (t) => (sail.fly = a + (b - a) * ease(t)), when);
        time.over(1.3, (t) => (sea = 1 - ease(t)), 3.95);
        time.over(0.5, (t) => (sail.loose = [1 - ease(t), 1 - ease(t)]), 4.75);
        time.after(5.15, () => {
          sail.full.v += 6;
          sail.blow(0.5, 0.7, 170 * k, 620 * k);
        });
        time.after(6.2, () => (gale = false));
      }
      sail.moving = true;
    },
    alone: (turn) => {
      if (busy) return;
      sweep(330, 1.05, turn % 2 ? 1 : -1);
      time.after(turn % 2 ? 0.75 : 0.2, () => gust(0.85, turn % 2 ? 1 : -1));
      sail.moving = true;
    },
    step: (dt) => {
      const wind = sail.fly > 0.15 ? 1 : 0;
      if (wind) for (const h of [lift, tip]) h.v += (Math.sin(now() * 13 + (h === tip ? 2 : 0)) * 14 + (h === lift ? 24 : 0)) * dt;
      const cloth = sail.step(dt);
      const hatMoves = hat.step(dt, sail);
      for (let i = spray.length - 1; i >= 0; i--) {
        const d = spray[i];
        d.age += dt;
        if (d.age < 0) continue;
        d.vy += 520 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.age > d.life) spray.splice(i, 1);
      }
      points = body.build(sail, now());
      fresh = true;
      return cloth || hatMoves || busy > 0 || spray.length > 0;
    },
    points: () => {
      const is = fresh;
      fresh = false;
      return is ? points : null;
    },
    bits: (out) => {
      let n = 0;
      for (const d of spray) if (d.age >= 0 && n < 240) out.set([d.x, d.y, d.z, d.size, 0, 0, 0, 0, 0, Math.min(1, d.age * 8) * (1 - d.age / d.life) * 0.8], n++ * BIT);
      return n;
    },
    values: () => ({ uLand: landOf(s, rig), uCloth: [rig.foot[1] - rig.foot[0], rig.long], uUnit: k, uSea: sea, uGlow: [s.ink.left + s.ink.width * 0.5, s.ink.top + s.ink.height * 0.3], ...shadow() }),
    bones: () => {
      const [cord, straw] = hat.bones();
      return [...SAME, ...cord, ...straw, ...SAME, ...SAME, ...SAME];
    },
    shade: () => ({ left: -40, top: -60, width: rig.yard.right + 260 * k, height: Math.max(s.height, rig.yard.y + rig.long + 200) + 90 }),
    middle: () => ({ x: (rig.foot[0] + rig.foot[1]) / 2, y: rig.yard.y + rig.long * 0.5 }),
  };
}

/** Between these the painted ground gives way to the still (phone: heights). */
function landOf(s: SurfaceScene, rig: Rig): [number, number] {
  const { still } = s;
  if (s.phone) return [still.top + still.height * 0.74, still.top + still.height * 0.96];
  const crew = still.left + CREW * still.width;
  return crew > rig.foot[1] ? [still.left + 6, crew - 24] : [rig.foot[1] - 60, rig.foot[1] + 6];
}

/** Narrow pages: the still moves so far aside that the crew, or at least its captain, stands free of the sail. */
export function crewBeside(hero: { width: number; height: number }, still: Rect, titleRight: number): Move {
  const w = still.width;
  const all = titleRight + 108 - CREW * w;
  const one = titleRight + 26 - CAPTAIN * w;
  return { left: Math.max(still.left, hero.width - all > 0.8 * w ? all : one), top: still.top, scale: 1 };
}

export const BIG_SAIL: MeshSpec = {
  id: "big-sail", picture: "iN5LKyvyWUWwqbjaQfKFXoo8mch",
  people: [[0.17, 0.13], [0.3, 0.1], [0.36, 0.23], [0.45, 0.23], [0.47, 0.08], [0.55, 0.1], [0.61, 0.3], [0.65, 0.33], [0.67, 0.12], [0.75, 0.1], [0.81, 0.3], [0.72, 0.4], [0.81, 0.83], [0.66, 0.86], [0.66, 0.92], [0.57, 0.92], [0.5, 0.65], [0.37, 0.76], [0.26, 0.88], [0.2, 0.86], [0.2, 0.7], [0.18, 0.6], [0.24, 0.42]],
  room: ROOM, skin: SKIN, bit: BIT_GLSL, uniforms: UNIFORMS, sun: [-0.4, -0.52, 0.755], alone: [0.4, 25, 36],
  mesh: () => ({ points: new Array<number>(CORNERS * 11).fill(0), order: order() }), play,
};
