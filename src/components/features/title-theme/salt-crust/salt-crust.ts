/** Star Wars: The Last Jedi: white salt over deep red earth. What crosses it tears a long red trail and throws up its powder. */
import { clamp } from "../kit/geometry";
import { between } from "../kit/rng";
import type { Play, Stage, SurfaceSpec } from "../kit/surface";
import { MATERIAL, MOST_TRAILS } from "./salt.glsl";

/** The horizon and the point all trails run to, in shares of the still. */
const FAR = { x: 0.27, y: 0.115 };
/** Seconds until the salt has closed over a trail. */
const HEALS_S = 8;

/** A point of the plain on the screen: `x` css px beside the vanishing point at the lower edge, `z` 1 there and more the farther away. */
export const onPlain = (cam: { x: number; y: number; deep: number }, x: number, z: number) => ({ x: cam.x + x / z, y: cam.y + cam.deep / z });

function play({ scene: s, field, bits, time, rng }: Stage): Play {
  const k = clamp(s.ink.width / 480, 0.62, 1.35);
  const cam = { x: s.still.left + FAR.x * s.still.width, y: s.still.top + FAR.y * s.still.height, deep: 0 };
  cam.deep = s.height - cam.y;
  const below = s.texts.filter((r) => r.top > s.ink.top + s.ink.height * 0.5);
  const all = below.length ? below : [s.ink];
  const [l, t0] = [Math.min(...all.map((r) => r.left)), Math.min(...all.map((r) => r.top))];
  const [r0, b0] = [Math.max(...all.map((r) => r.left + r.width)), Math.max(...all.map((r) => r.top + r.height))];
  const block = [(l + r0) / 2, (t0 + b0) / 2, (r0 - l) / 2, (b0 - t0) / 2];
  // Old trails: x at the lower edge, half width, how far it swings, how strong. They leave the title alone.
  const past = s.ink.left + s.ink.width - cam.x;
  /** The trail that leads through this point of the screen, as its x at the lower edge. */
  const via = (x: number, y: number) => ((x - cam.x) * cam.deep) / Math.max(8, y - cam.y);
  // Where the picture reaches under the title they leave the screen above it, clear of the two people.
  const high = s.ink.top - cam.y;
  const right = s.ink.left + s.ink.width;
  const under = s.phone || s.still.left + 0.3 * s.still.width < right;
  const trails = under
    ? [[via(right, cam.y + high * 0.9), 26, 16, 1], [via(right, cam.y + high * 0.5), 19, 10, 0.9], [via(s.ink.left, cam.y + high * 0.95), 24, 14, 1], [via(0, cam.y + high * 0.55), 13, 12, 0.9]]
    : [[past + 0.02 * s.width, 13 * k, 20, 1], [past + 0.09 * s.width, 9 * k, 12, 0.9], [-0.02 * s.width, 15 * k, 26, 1], [0.12 * s.width, 8 * k, 16, 0.8]];
  const trail = Array.from({ length: MOST_TRAILS }, (_, i) => trails[i] ?? [0, 0, 0, 0]).flat();
  const flood = { x: 0, y: 0, r: 0 };
  let back = 1e5;
  bits.floor = () => Infinity;

  /** How big things are at this height of the picture: 1 at the lower edge. */
  const size = (y: number) => clamp((y - cam.y) / cam.deep, 0.04, 1);
  const tear = (ax: number, ay: number, bx: number, by: number, much: number) => {
    if (Math.max(ay, by) < cam.y + 5) return;
    field.stroke(ax, ay, bx, by, (3 + 21 * size((ay + by) / 2)) * k * much, 10);
  };
  /** Red powder and white crumbs, thrown up at a point. */
  const spray = (x: number, y: number, n: number, angle = -Math.PI / 2, speed = 1) => {
    const big = (0.25 + 0.95 * size(y)) * k;
    if (y < cam.y + 6) return;
    bits.throw({ kind: "puff", n, x, y, wide: 12 * big, size: [7 * big, 46 * big], speed: 210 * big * speed, angle, spread: 0.8, color: [0.62, 0.13, 0.09], life: 1.7 });
    bits.throw({ kind: "crumb", n: Math.ceil(n * 0.7), x, y, wide: 9 * big, size: [0.7, 3.4 * big + 0.6], speed: 420 * big * speed, angle, spread: 0.85, color: rng() < 0.5 ? [0.92, 0.88, 0.78] : [0.55, 0.06, 0.05] });
  };
  /** Something too fast to be seen crosses the plain; only its wake is there. */
  const race = (x: number, z0: number, z1: number, seconds: number, much: number, delay = 0, bow = 0) => {
    let last = onPlain(cam, x, z0);
    let owed = 0;
    time.over(seconds, (t) => {
      const z = z0 + (z1 - z0) * t;
      const p = onPlain(cam, x + bow * Math.sin(t * Math.PI), z);
      if (t === 0) last = p;
      const long = Math.hypot(p.x - last.x, p.y - last.y);
      const n = Math.max(1, Math.ceil(long / 26));
      for (let i = 0; i < n; i++) {
        const at = (j: number) => ({ x: last.x + ((p.x - last.x) * j) / n, y: last.y + ((p.y - last.y) * j) / n });
        const [a, b] = [at(i), at(i + 1)];
        tear(a.x, a.y, b.x, b.y, much);
      }
      owed += long;
      if (owed > 30 * k) {
        owed = 0;
        spray(p.x, p.y, 4);
      }
      last = p;
    }, delay);
  };
  /** Which trail of the plain leads through a point of the screen. */
  const through = (x: number, y: number) => {
    const z = cam.deep / Math.max(8, y - cam.y);
    return { x: (x - cam.x) * z, z };
  };
  let owed = 0;

  return {
    stroke: ({ from, to, speed }) => {
      const fast = Math.min(1, speed / 1700);
      tear(from.x, from.y, to.x, to.y, 0.62 + 0.4 * fast);
      owed += Math.hypot(to.x - from.x, to.y - from.y);
      if (owed < 34 * k) return;
      owed = 0;
      const angle = Math.atan2(to.y - from.y, to.x - from.x);
      // It flies up and on in the hand's direction.
      spray(to.x, to.y, 2 + Math.round(3 * fast), Math.atan2(Math.sin(angle) * 0.4 - 1, Math.cos(angle) * (0.3 + fast)), 0.55 + 0.6 * fast);
    },
    click: (go, x, y0) => {
      const y = Math.max(y0, cam.y + 30);
      if (go === 1) {
        // The crust bursts, and a column of red stands over it.
        const r = (14 + 30 * size(y)) * k;
        time.over(0.1, (t) => field.press(x, y, r * (0.4 + 0.6 * t), 10));
        for (let i = 0; i < 7; i++) {
          const a = i * 0.9 + rng() * 0.5;
          const far = r * between(rng, 1.7, 3.1);
          time.after(0.05, () => field.stroke(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.45, x + Math.cos(a) * far, y + Math.sin(a) * far * 0.6, 4.6 * k, 8));
        }
        for (let i = 0; i < 4; i++) time.after(i * 0.06, () => spray(x, y - i * 6 * k, 14 - 2 * i, -Math.PI / 2, 1.7 - 0.2 * i));
      } else if (go === 2) {
        // Three at once, out of the haze towards us, one through this very place.
        const at = through(x, y);
        for (let i = -1; i <= 1; i++) race(at.x + i * 0.34 * s.width * Math.max(1, at.z * 0.55), 9, 0.8, 1.1, 0.75, 0.05 + Math.abs(i) * 0.16, i * 50 * k);
        spray(x, y, 14, -Math.PI / 2, 1.3);
      } else {
        // Two wakes run into each other: all the salt goes up, the plain is red and the letters are white. Then the wind lays it down again.
        const at = through(x, y);
        race(at.x - 260 * k, Math.max(0.9, at.z * 0.55), at.z, 0.42, 1, 0, -120 * k);
        race(at.x + 120 * k * at.z, Math.max(9, at.z + 6), at.z, 0.42, 1);
        const far = Math.hypot(Math.max(x, s.width - x), (s.height - cam.y) * 1.25) + 200 * k;
        time.after(0.4, () => {
          Object.assign(flood, { x, y, r: 1 });
          back = 1e5;
          for (let i = 0; i < 3; i++) time.after(i * 0.07, () => spray(x, y, 16, -Math.PI / 2, 2 - 0.4 * i));
        });
        time.over(0.85, (t) => (flood.r = 1 + far * (1 - (1 - t) ** 1.7)), 0.42);
        time.over(1.7, (t) => (back = s.width + 80 * k - (s.width + 200 * k) * (t * t * (3 - 2 * t))), 2.7);
        for (let i = 0; i < 12; i++) time.after(2.8 + i * 0.12, () => {
          if (back > 0) bits.throw({ kind: "puff", n: 5, x: back, y: between(rng, cam.y + 40, s.height * 0.9), wide: 60 * k, size: [10 * k, 54 * k], speed: 150 * k, angle: Math.PI, spread: 0.5, color: [0.86, 0.82, 0.72], life: 1.3 });
        });
        time.after(4.5, () => ((flood.r = 0), (back = 1e5)));
      }
    },
    alone: (turn) => {
      // From close to us out to the horizon, just right of the title.
      const x = under ? (turn % 2 ? via(s.ink.left, cam.y + high * 0.75) : via(right, cam.y + high * 0.72)) : past + between(rng, 0.03, 0.12) * s.width;
      // It comes in from outside the screen.
      const from = Math.max(0.93, (0.95 * x) / ((x > 0 ? s.width : 0) - cam.x));
      race(x, from, 9, 1.5, 0.7, 0, (turn % 2 ? 50 : -40) * k);
    },
    values: () => ({ uK: k, uCam: [cam.x, cam.y, cam.deep, 520 * k], uBlock: block, uTrail: trail, uFlood: [flood.x, flood.y, flood.r], uBack: back }),
  };
}

export const SALT_CRUST: SurfaceSpec = {
  id: "salt-crust", picture: "yMGnWNdbGOQH453NeTnLJzwG83t",
  people: [[0.395, 0.46], [0.445, 0.46], [0.45, 0.5], [0.43, 0.56], [0.4, 0.56], [0.54, 0.55], [0.555, 0.545], [0.585, 0.6], [0.59, 0.7], [0.55, 0.7], [0.548, 0.63], [0.4, 0.565], [0.396, 0.53]],
  material: MATERIAL,
  uniforms: { uK: "float", uCam: "vec4", uBlock: "vec4", uTrail: `vec4[${MOST_TRAILS}]`, uFlood: "vec3", uBack: "float" },
  letters: "mine", heal: HEALS_S, rim: 0.42, alone: [0.4, 27, 38], play,
};
