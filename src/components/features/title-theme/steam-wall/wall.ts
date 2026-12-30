/** A wall something heavy walks behind. What the steps, the hand and the clicks do; how it looks is in wall.glsl.ts. */
import { clamp } from "../kit/geometry";
import { between } from "../kit/rng";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { WALL_MATERIAL } from "./wall.glsl";

/** The crest in the still: v = AT + RISE * u, from its left edge to the giant's hand. */
const AT = 0.103;
const RISE = 0.125;

/** Where the wall stands and how it runs towards us. Exported for the test. */
export function wallOf(s: SurfaceScene) {
  const { left, top, width, height } = s.still;
  const flat = s.phone;
  // An upright tablet shows the picture's wall over its whole width: ours stays away, only what happens to it is drawn.
  const theirs = !flat && left < -0.15 * width;
  const x0 = flat ? s.width : Math.min(Math.max(left + 0.15 * width, s.ink.left + s.ink.width + 70), left + 0.33 * width);
  const y0 = flat ? s.ink.top - 10 : top + height * (AT + (RISE * (x0 - left)) / width);
  const slope = flat ? 0.02 : (RISE * height) / width;
  // To the left the crest climbs out of the hero, half way to the edge.
  const out = Math.max(120, x0 * 0.47);
  const curve = flat ? 0.00006 : Math.max(0.0002, (y0 - slope * out) / (out * out));
  const ground = flat ? s.height + 160 : Math.max(top + 0.92 * height, y0 + 300);
  const high = ground - y0;
  const crest = (x: number) => y0 - slope * (x0 - x) - curve * Math.max(0, x0 - x) ** 2;
  // Px along the wall for px on the screen: a wall that runs towards us gets higher, its stones hardly wider.
  const reach = Math.max(200, x0 + 40);
  const pace = (d: number) => {
    const tall = high + slope * d + curve * d * d;
    const lean = (slope + 2 * curve * d) / tall;
    return (high / tall) * Math.hypot(1 + (x0 - d - left - width / 2) * lean, 1.35 * height * 1.8 * lean);
  };
  const run = (to: number) => Array.from({ length: 24 }, (_, i) => (pace(((i + 0.5) / 24) * to) * to) / 24).reduce((a, b) => a + b, 0);
  const [q1, q2, q3] = [3 * run(reach / 3), 1.5 * run((2 * reach) / 3), run(reach)];
  const c = 4.5 * (q1 - 2 * q2 + q3);
  const b = 3 * (q2 - q1) - c;
  const a = q1 - b / 3 - c / 9;
  const along = (x: number) => {
    const z = (x0 - x) / reach;
    return z < 0 ? a * z : z * (a + b * z + c * z * z);
  };
  const size = flat ? 0.8 : clamp(height / 540, 0.8, 1.5);
  const rows = Math.round(high / (13.5 * size));
  const row = (x: number, y: number) => ((y - crest(x)) / (ground - crest(x))) * rows;
  return { flat, theirs, x0, y0, slope, curve, ground, high, crest, along, row, rows, size, across: [a, b, c, reach] };
}

/** Nothing of ours goes further right than this: there he stands, and the giant looks over the crest. */
const endOf = (s: SurfaceScene) => s.still.left + 0.42 * s.still.width;

function play({ scene: s, field, bits, time, rng }: Stage): Play {
  const w = wallOf(s);
  const { size, flat, theirs, crest } = w;
  const giant = { x: s.still.left + 0.475 * s.still.width, y: s.still.top + 0.09 * s.still.height, r: 0.085 * s.still.width };
  const limit = flat || theirs ? s.width - 20 : clamp(s.still.left + 0.33 * s.still.width, 120, s.width - 40);
  const shake = { x: 0, y: 0 };
  const dusts = Array.from({ length: 6 }, () => ({ x: 0, y: 0, age: 1, much: 0 }));
  const bulge = { x: 0, y: 0, r: 1, much: 0 };
  const wave = { x: 0, y: 0, r: 0, much: 0 };
  const crack = { u: 0, row: 0, reach: 0, open: 0 };
  const blow = { x: 0, y: 0, r: 0, much: 0 };
  let [glow, hot, veil, nextDust, quake] = [0, 0, 0, 0, 0];
  bits.floor = () => Infinity;
  const smooth = (k: number) => k * k * (3 - 2 * k);
  const crumbs = (x: number, y: number, n: number, speed: number) =>
    bits.throw({ kind: "crumb", n, x, y, wide: 20 * size, size: [1.3 * size, 5.5 * size], speed, angle: -0.6, spread: 2.2, color: [0.42, 0.3, 0.21] });
  const dustAt = (x: number, y: number, much: number, long = 1.9) => {
    const v = dusts[nextDust++ % 6];
    Object.assign(v, { x, y });
    time.over(long, (k) => Object.assign(v, { age: k, much: k < 1 ? much * Math.min(1, k * 12) : 0 }));
  };
  /** One step of something enormous on the other side. */
  const stomp = (much: number, spots = 3) => {
    const me = ++quake;
    time.over(0.85, (k) => {
      if (me !== quake) return;
      const now = much * (1 - k) ** 2.4;
      Object.assign(shake, { x: now * 0.55 * Math.sin(k * 41), y: now * Math.cos(k * 34) });
    });
    time.over(1.3, (k) => (glow = Math.max(0, Math.min(1, much / 5) * Math.sin(Math.PI * Math.min(1, k * 1.05)) ** 0.7)));
    for (let i = 0; i < spots; i++) {
      const x = limit * ((i + between(rng, 0.15, 0.85)) / spots);
      const y = Math.max(4, crest(x) + 8) + (i % 2 ? between(rng, 30, 150) * size : 0);
      time.after(0.05 + 0.1 * rng(), () => {
        dustAt(x, y, between(rng, 1, 1.5));
        crumbs(x, y, 6, 70);
      });
    }
  };
  const ringAt = (x: number, y: number, much: number, far: number) => {
    Object.assign(wave, { x, y });
    time.over(0.95, (k) => Object.assign(wave, { r: far * (1 - (1 - k) ** 1.6), much: much * (1 - k) }));
  };
  // Only the last click closes the wall again, or an earlier one would open it anew.
  let last = 0;
  const heal = (delay: number, long: number) => {
    const me = ++last;
    let [wasOut, wasOpen] = [-1, -1];
    time.over(long, (k) => {
      if (me !== last) return;
      if (wasOut < 0) [wasOut, wasOpen] = [bulge.much, crack.open];
      bulge.much = wasOut * (1 - smooth(k));
      crack.open = wasOpen * (1 - smooth(k));
    }, delay);
  };

  return {
    stroke: ({ from, to, speed }) => {
      if (to.x > limit + 160 || to.y < crest(to.x) - 10) return;
      field.stroke(from.x, from.y, to.x, to.y, (17 + 9 * Math.min(1, speed / 2000)) * size, 10);
      if (rng() < 0.35) crumbs(to.x, to.y, 2, 90);
    },
    click: (go, x, y) => {
      const cx = Math.min(x, limit);
      const cy = clamp(y, Math.max(20, crest(cx) + 34), theirs ? s.still.top + 0.46 * s.still.height : s.height - 80);
      if (go === 1) {
        // Something hits it from behind: blocks stand out of the wall, dust jumps out of the joints.
        Object.assign(bulge, { x: cx, y: cy, r: 92 * size });
        time.over(0.13, (k) => (bulge.much = k));
        heal(4.6, 2);
        ringAt(cx, cy, 1, 330 * size);
        crumbs(cx, cy, 26, 260);
        stomp(5, 2);
      } else if (go === 2) {
        // It cracks from there to the crest and to the ground, in steps along the joints.
        Object.assign(crack, { u: w.along(cx), row: Math.floor(w.row(cx, cy)), open: 1 });
        time.over(0.55, (k) => (crack.reach = 9 + (w.rows + 6) * k));
        heal(4.4, 2.4);
        for (let i = 0; i < 6; i++) time.after(0.05 + i * 0.07, () => crumbs(cx + between(rng, -30, 30), clamp(cy + (i % 2 ? -1 : 1) * i * 32, 20, s.height - 60), 7, 180));
        stomp(6, 3);
      } else {
        // Two steps, and it blows off through every joint. Behind the steam the wall is whole again.
        Object.assign(blow, { x: cx, y: cy });
        const far = Math.hypot(s.width, s.height) + 200;
        time.over(0.8, (k) => (blow.r = 60 + far * k ** 1.5));
        time.over(0.3, (k) => (blow.much = k));
        time.over(2.3, (k) => (blow.much = (1 - k) ** 1.4), 1.05);
        time.over(0.35, (k) => (veil = smooth(k)), 0.25);
        time.over(0.45, (k) => (veil = 1 - smooth(k)), 1.05);
        time.over(3, (k) => (hot = 0.55 * (1 - k)), 1);
        heal(0.75, 0.3);
        stomp(8, 4);
        time.after(0.55, () => stomp(7, 2));
        crumbs(cx, cy, 36, 420);
      }
    },
    alone: (turn) => {
      stomp(turn === 1 ? 4 : 3.4, 3);
      time.after(1.05, () => stomp(turn === 1 ? 5 : 4, 3));
    },
    values: () => ({
      uTop: [w.x0, w.y0, w.slope, w.curve], uWall: [w.ground, w.high, w.rows, 33 * size], uAcross: w.across, uFlat: flat ? 1 : 0,
      uRib: [(flat ? 104 : 128) * size, 0.5 + (flat ? 0.4 : 0.02), 7.5 * size], uCap: 11 * size,
      uJoin: theirs ? [-900, -800] : flat ? [s.width + 200, s.width + 300] : [w.x0 - 40, w.x0 + 62],
      uSky: [s.still.left, 0, 1, s.still.top], uStillH: s.still.height, uLow: theirs ? s.still.top + 0.56 * s.still.height : 1e5, uEnd: flat || theirs ? s.width + 400 : endOf(s), uShake: [shake.x, shake.y], uGlow: glow, uHot: hot, uVeil: veil, uMist: flat || theirs ? 0 : 1, uSmoke: (flat ? 110 : 165) * size,
      uDust: dusts.flatMap((v) => [v.x, v.y, v.age, v.much]), uBulge: [bulge.x, bulge.y, bulge.r, bulge.much], uWave: [wave.x, wave.y, wave.r, wave.much],
      uCrack: [crack.u, crack.row, crack.reach, crack.open], uBlow: [blow.x, blow.y, blow.r, blow.much], uGiant: [giant.x, giant.y, giant.r],
    }),
  };
}

export const WALL: SurfaceSpec = {
  id: "steam-wall",
  picture: "5rITFkmOr19TfgT7UcMQ95XsIOi",
  people: [[0.41, 0.93], [0.47, 0.8], [0.475, 0.69], [0.495, 0.605], [0.52, 0.605], [0.54, 0.69], [0.545, 0.8], [0.65, 0.97], [0.55, 1], [0.45, 1]],
  material: WALL_MATERIAL,
  uniforms: {
    uTop: "vec4", uWall: "vec4", uAcross: "vec4", uFlat: "float", uRib: "vec3", uCap: "float", uJoin: "vec2", uSky: "vec4", uStillH: "float", uLow: "float", uEnd: "float", uShake: "vec2", uGlow: "float", uHot: "float", uVeil: "float", uMist: "float", uSmoke: "float",
    uDust: "vec4[6]", uBulge: "vec4", uWave: "vec4", uCrack: "vec4", uBlow: "vec4", uGiant: "vec3",
  },
  letters: "mine",
  heal: 5,
  rim: 0,
  alone: [0.7, 9, 17],
  area: (s) => {
    const { flat, theirs, crest } = wallOf(s);
    if (flat) return { left: 0, top: crest(0) - 60, width: s.width, height: s.height - crest(0) + 60 };
    return { left: 0, top: 0, width: Math.min(s.width, Math.max(theirs ? s.width : endOf(s), s.ink.left + s.ink.width + 40)), height: s.height };
  },
  play,
};
