import { clamp, type Point } from "../kit/geometry";
import { between, type Rng } from "../kit/rng";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { CHANNELS, type Field } from "../kit/surface/field";
import { BILLS, FLAPS, FRONDS, MATERIAL, POSTS } from "./material";
import { Falling, Tear, type Flap, type Rip } from "./strips";

export const PICTURE = "kKTPv9LKKs5L3oO1y5FNObxAPWI";
/** His sleeve, the nearest thing to the title, in shares of the still. */
export const SLEEVE = 0.42;

/** Room between the title and his sleeve: 1 = plenty; the wound along the photo gets narrower with it. */
const roomOf = (s: SurfaceScene): number => clamp((s.still.left + SLEEVE * s.still.width - s.ink.left - s.ink.width) / 210, 0.42, 1);

/** Where the photo is torn off: x at the top and at the foot of the hero; on a phone the height of its lower edge. */
export function seamOf(s: SurfaceScene): readonly [number, number, number] {
  const [sleeve, room] = [s.still.left + SLEEVE * s.still.width, roomOf(s)];
  return [sleeve - 78 * room, sleeve - 208 * room + 85 * (1 - room), Math.min(s.still.top + s.still.height * 0.9, s.ink.top - 24)];
}

/** The band over the title where the old bills show: its middle and half its height. */
const bandOf = (s: SurfaceScene): readonly [number, number] => {
  const foot = clamp(s.ink.top - 26, 84, 210);
  return [foot * 0.42, foot * 0.62];
};

/** Which bill hangs where in the oldest layer (x, y, size, kind + 10 * colours), so that one can tell them in what is torn open. */
function bills(s: SurfaceScene): number[] {
  const [top, foot, low] = seamOf(s);
  const { width: w, height: h, ink } = s;
  if (s.phone) return [[w * 0.21, low - 13, 0.43, 0], [w * 0.5, low, 0.3, 1], [w * 0.7, low - 6, 0.34, 2], [w * 0.93, low + 2, 0.32, 11], [w - 6, h * 0.62, 0.4, 3], [4, h * 0.84, 0.4, 14]].flat();
  const at = (y: number) => top + ((foot - top) * y) / h;
  const [mid, half] = bandOf(s);
  // The road of the car lies a little above the lower edge of the band.
  const car = clamp((half * 2) / 170, 0.55, 1.15);
  const m = roomOf(s);
  return [
    [ink.left + 4, h * 0.82, 0.8, 11], [w * 0.36, mid - 14, 0.9, 2], [at(h * 0.5) - 26 * m, h * 0.53, 0.8 * m, 14], [w * 0.142, mid + half * 0.62 - 58 * car, car, 0],
    [at(h * 0.86) - 26 * m, h * 0.845, 0.92 * m, 3], [at(h * 0.2) - 30 * m, h * 0.215, 0.98 * m, 1],
  ].flat();
}

/** The strips that were torn off before anybody came. */
function tornBefore(s: SurfaceScene, field: Field): void {
  const line = (points: readonly (readonly [number, number, number, number])[]) => {
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]];
      field.stroke(a[0], a[1], b[0], b[1], (a[2] + b[2]) / 2, (a[3] + b[3]) / 2);
    }
  };
  const [top, foot, low] = seamOf(s);
  const { ink, width: w, height: h } = s;
  if (s.phone) {
    line([[-20, low - 2, 32, 2.7], [w * 0.17, low - 4, 30, 2.75], [w * 0.36, low - 7, 25, 2.7], [w * 0.64, low - 7, 24, 2.7], [w * 0.86, low - 2, 30, 2.7], [w + 20, low + 2, 32, 2.7]]);
    line([[w - 2, low + 20, 24, 2.4], [w - 4, h * 0.6, 17, 1.8], [w + 6, h * 0.86, 16, 1.5]]);
    line([[2, h * 0.66, 16, 1.6], [4, h * 0.84, 22, 2.4], [-4, h, 24, 2.4]]);
    return;
  }
  const m = roomOf(s);
  const at = (y: number) => top + ((foot - top) * y) / h;
  // Along the photo: a long ragged wound, now into the photo, now into the title's sheet.
  const wound = [[0, 10, 104, 2.6], [0.2, -34, 122, 2.75], [0.38, -14, 92, 2.65], [0.56, -30, 78, 2.6], [0.8, -14, 122, 2.75], [1, -60, 130, 2.7]] as const;
  const right = ink.left + ink.width + 16;
  line(Array.from({ length: 21 }, (_, n) => {
    const y = n / 20;
    const i = Math.max(1, wound.findIndex((p) => p[0] >= y));
    const [a, b] = [wound[i - 1], wound[i]];
    const [, dx, wide, deep] = a.map((v, c) => v + ((b[c] - v) * (y - a[0])) / (b[0] - a[0]));
    let [x, half] = [at(h * y) + dx * m, wide * m];
    // Never into the title.
    if (h * y > ink.top - 46 && h * y < ink.top + ink.height + 46 && x - half < right) {
      half = Math.max(24, (x + half - right) / 2);
      x = right + half;
    }
    return [x, n === 0 ? -40 : n === 20 ? h + 20 : h * y, half, deep] as const;
  }));
  // Over the title, from the left edge: strips somebody pulled sideways.
  const [mid, half] = bandOf(s);
  line([[-40, mid, half, 2.7], [w * 0.1, mid + 4, half, 2.75], [w * 0.22, mid - 2, half, 2.75], [w * 0.31, mid - 16, half * 0.86, 2.7], [w * 0.39, mid - 40, half * 0.62, 2.3], [w * 0.44, mid - 54, 20, 1.5]]);
  // And low down in the corner.
  line([[-20, h * 0.63, 20, 1.6], [4, h * 0.76, 30, 2.5], [-10, h * 0.93, 38, 2.8]]);
}

/** Pieces that hang by their upper end since long ago; none of them over the title. */
function hanging(s: SurfaceScene, rng: Rng): Flap[] {
  const [top, foot, low] = seamOf(s);
  const { ink, width: w, height: h } = s;
  const piece = (x: number, y: number, turn: number, long: number, half: number): Flap => {
    const over = x + half > ink.left - 10 && x + Math.cos(turn) * long - half < ink.left + ink.width + 10 && y < ink.top + ink.height;
    return { x, y, turn, long: over ? Math.min(long, ink.top - 8 - y) : long, half, lift: 14, side: 1, seed: rng() };
  };
  const m = roomOf(s);
  const at = (y: number) => top + ((foot - top) * y) / h;
  const [mid, half] = bandOf(s);
  const all = s.phone
    ? [piece(ink.left + ink.width + 26, low + 14, 1.62, 58, 12), piece(ink.left - 26, low + 16, 1.5, 44, 11)]
    : [piece(at(h * 0.42) - 92 * m, h * 0.4, 1.8, 120 * m, 22 * m), piece(w * 0.262, mid + half - 14, 1.4, 70, 17), piece(at(h * 0.6) - 88 * m, h * 0.585, 2.0, 74 * m, 16 * m)];
  return all.filter((f) => f.long > 30);
}

/** Three leaves of a palm that stands beside the wall, seen only by their shade: foot, direction, length. */
function fronds(s: SurfaceScene): number[][] {
  const { width: w, height: h, phone, ink } = s;
  if (phone) return [[w + 30, ink.top - 34, 2.62, 230], [w + 24, ink.top + 30, 2.2, 210], [w + 40, h * 0.62, 2.5, 190]];
  const long = clamp(h * 0.94, 420, 640);
  return [[-70, h * 0.02, 0.3, long], [-90, h * 0.2, 0.52, long * 0.92], [w * 0.05, -90, 1.0, long * 0.8]];
}

function play({ scene: s, field, bits, time, rng }: Stage): Play {
  const { width: w, height: h, phone } = s;
  tornBefore(s, field);
  for (let i = 1; i < field.data.length; i++) if (i % CHANNELS) field.data[i] = 0;
  const before = field.data.slice();
  const box = field.used;
  const hung = hanging(s, rng);
  const crown = fronds(s);
  const walls = bills(s);
  while (walls.length < BILLS * 4) walls.push(0);
  const [seamTop, seamFoot, low] = seamOf(s);
  const strip = phone ? 25 : 45;

  let tears: Tear[] = [];
  let falling: Falling[] = [];
  let hand: Tear | null = null;
  let clock = 0;
  let gust = 0;
  /** The finale: 1 = the pack comes off, 2 = the new bills go up. */
  let act = 0;
  /** How far the shade under the texts has grown for the bright bills (0 to 0.4, on top of act 2). */
  let shade = 0;
  let fold = -60;
  let years = 1;
  const wet = { fresh: 0, all: 0 };
  const posts = [[-30, 0.54], [0.47, 1.1], [-30, 1.1]].map(([a, b]) => ({ from: a < 0 ? a : a * (phone ? w : seamTop), to: b * (phone ? w : seamTop) + (b > 1 ? 60 : 0), y: -1e4, on: 0 }));
  const broom = { x: 0, y: 0, tilt: 0, on: 0, post: 0 };
  const [thick, reel, brush] = phone ? [24, 11, 34] : [clamp(h * 0.085, 36, 56), 19, 62];
  let busy = false;

  /** Writes heights by hand: every cell, or up to a column. */
  const set = (value: (o: number, x: number) => number, columns = field.cols) => {
    for (let j = 0; j < field.rows; j++) for (let i = 0; i < columns; i++) {
      const o = (j * field.cols + i) * CHANNELS;
      field.data[o] = value(o, i * field.cell);
    }
    field.used = { x0: 0, y0: 0, x1: field.cols - 1, y1: field.rows - 1 };
    field.dirty = { from: 0, to: field.rows - 1 };
  };
  const settle = () => {
    set((o) => before[o]);
    field.used = box;
  };
  const scraps = (x: number, y: number, n: number, wideAt: number, speed = 90) => {
    for (const color of [[0.93, 0.87, 0.75], [0.82, 0.4, 0.16], [0.1, 0.32, 0.31]] as const)
      bits.throw({ kind: "crumb", n: Math.ceil(n / 3), x, y, wide: wideAt, size: [1.4, phone ? 3 : 4.6], speed, angle: -Math.PI / 2, spread: 1.5, color, life: 2 });
  };
  const blow = (strength: number, seconds: number) => time.over(seconds, (k) => (gust = Math.max(k < 1 ? strength * Math.sin(Math.PI * Math.sqrt(k)) : 0, 0)));

  const rip: Rip = (ax, ay, bx, by, half, layers) => {
    const now = -field.at((ax + bx) / 2, (ay + by) / 2);
    field.stroke(ax, ay, bx, by, half, Math.max(now, layers));
  };
  const begin = (x: number, y: number): Tear => {
    // Where the paper is off already it takes the next one.
    const there = Math.floor(clamp(-field.at(x, y), 0, 2.6));
    const t = new Tear(strip * between(rng, 0.9, 1.15), there + 1.62, rng());
    t.pull(x, y);
    tears.push(t);
    if (tears.length > 3) tears[0].letGo();
    return t;
  };
  /** A strip somebody one cannot see pulls off. */
  const pull = (x: number, y: number, turn: number, long: number, seconds: number, delay = 0) => {
    let t: Tear | null = null;
    const bend = between(rng, -0.25, 0.25);
    time.over(seconds, (k) => {
      t ??= begin(x, y);
      const e = k * k * (3 - 2 * k);
      const a = turn + bend * e;
      t.pull(x + Math.cos(a) * long * e, y + Math.sin(a) * long * e);
      if (k === 1) t.letGo();
    }, delay);
  };

  const everything = (x: number) => {
    busy = true;
    blow(1.1, 6.5);
    tears = [];
    hand = null;
    [act, shade] = [1, 0];
    fold = -60;
    scraps(x, 30, 21, w * 0.2);
    const smooth = (k: number) => k * k * (3 - 2 * k);
    const top = phone ? low * 0.8 : -40;
    // A tug, then it hangs there with all its weight, then the paste gives way.
    const [a, b] = phone ? [low + (h - low) * 0.34, low + (h - low) * 0.5] : [h * 0.44, h * 0.62];
    time.over(0.5, (k) => (fold = top + (a - top) * (1 - (1 - k) ** 2.4)));
    time.over(1.25, (k) => (fold = a + (b - a) * k), 0.5);
    time.over(0.5, (k) => (fold = b + (h + thick * 2 + 80 - b) * k * k), 1.75);
    time.after(1.9, () => scraps(w * 0.24, h * 0.8, 27, w * 0.2, 170));
    time.after(2.25, () => {
      act = 2;
      settle();
      for (const one of posts) [one.y, one.on] = [-1e4, 0];
    });
    // The poster man: one bill after the other, and the broom goes to and fro behind the roll.
    const from = phone ? low - 40 : -30;
    const starts = [2.75, 3.6, 4.45];
    time.over(0.5, (k) => (shade = 0.4 * smooth(k)), 2.3);
    posts.forEach((one, i) => {
      const seconds = i === 2 ? 1.2 : 0.8;
      const [left, right] = [Math.max(one.from, 0) + brush * 0.7, Math.min(one.to, phone ? w : seamFoot + 40) - brush * 0.7];
      time.over(seconds, (k) => {
        const e = 0.55 * k + 0.45 * smooth(k);
        [one.y, one.on] = [from + (h + brush * 2.6 - from) * e, k < 1 ? 1 : 0];
        const swing = Math.sin(k * Math.PI * (i === 2 ? 5 : 4) - 0.6);
        broom.post = i;
        broom.x = (left + right) / 2 + ((right - left) / 2) * swing;
        broom.y = one.y - brush * 1.25;
        broom.tilt = 0.3 * Math.cos(k * Math.PI * (i === 2 ? 5 : 4) - 0.6);
        broom.on = k < 1 ? 1 : 0;
        wet.fresh = 1;
        if (k === 1) one.y = 1e4;
      }, starts[i]);
    });
    const done = 4.45 + 1.2;
    time.after(done, () => {
      [act, years, wet.fresh, wet.all] = [0, 0, 0, 0.55];
      scraps(w * 0.2, h * 0.9, 6, w * 0.1);
    });
    time.over(1.5, (k) => (wet.all = 0.55 * (1 - k)), done);
    // And the years begin to pull at it again.
    time.over(1.5, (k) => {
      years = smooth(k);
      if (k === 1) busy = false;
    }, done + 0.7);
    for (let i = 0; i < 3; i++) time.after(done + 1 + i * 0.3, () => falling.push(new Falling({ ...(hung[i % hung.length]), lift: 10, seed: rng() }, rng)));
  };

  /** Nobody pulls any more: after a while somebody has pasted it over. */
  let turn = 0;
  const later = () => {
    const mine = ++turn;
    time.after(9, () => {
      if (mine !== turn || busy) return;
      const from = field.data.slice();
      const e = (k: number) => k * k * (3 - 2 * k);
      time.over(1.6, (k) => {
        if (mine !== turn || busy) return;
        if (k < 1) set((o) => from[o] + (before[o] - from[o]) * e(k));
        else settle();
      });
    });
  };

  return {
    stroke: ({ from, to, way }) => {
      if (busy) return;
      if (!hand || way < hand.way - 4 || hand.idle > 0.4) {
        hand?.letGo();
        hand = begin(from.x, from.y);
        gust = Math.max(gust, 0.25);
      }
      hand.pull(to.x, to.y);
      later();
    },
    click: (go, x, y) => {
      if (busy) return;
      if (go === 3) return everything(x);
      later();
      scraps(x, y, go * 6, 12);
      if (go === 1) {
        blow(0.7, 2.2);
        pull(x - 6, y - (phone ? 18 : 34), 1.45, phone ? 110 : 190, 0.42);
      } else {
        blow(1, 2.6);
        pull(x, y, -0.62, phone ? 100 : 210, 0.4);
        pull(x - 4, y + 4, 2.62, phone ? 90 : 190, 0.42, 0.1);
      }
    },
    alone: (n) => {
      blow(n === 1 ? 1 : 0.85, 4.2);
      if (busy) return;
      const old = hung[n % hung.length];
      time.after(1.1, () => falling.push(new Falling({ ...old, half: old.half * 0.6, long: old.long * 0.6, lift: 20, seed: rng() }, rng)));
    },
    step: (dt) => {
      clock += dt;
      if (hand && hand.idle > 0.16) {
        hand.letGo();
        hand = null;
      }
      const off = tears.filter((t) => t.step(dt, rip));
      for (const t of off) {
        const f = t.flap();
        if (f) falling.push(new Falling(f, rng, 1.4));
        const end: Point | null = f && { x: f.x, y: f.y };
        if (end) scraps(end.x, end.y, 6, 10);
      }
      tears = tears.filter((t) => !off.includes(t));
      falling = falling.filter((f) => f.step(dt, h)).slice(-5);
      return tears.length > 0 || falling.length > 0 || gust > 0;
    },
    values: () => {
      const wind = (i: number) => gust * (0.55 + 0.45 * Math.sin(clock * (6.2 + i) + i * 2)) + gust * 0.25 * Math.sin(clock * 17 + i * 3);
      const loose = act || years < 0.3 ? [] : hung.map((f, i): Flap => {
        const v = wind(i);
        return { ...f, turn: f.turn - v * 0.34, long: f.long * (1 - 0.24 * v) * years, half: f.half * Math.min(1, years * 1.3), lift: f.lift + 34 * Math.max(0, v) };
      });
      const all = [...loose, ...tears.map((t) => t.flap()), ...falling.map((f) => f.shape())].filter((f): f is Flap => f !== null).slice(-FLAPS);
      const [a, b] = [new Array<number>(FLAPS * 4).fill(0), new Array<number>(FLAPS * 4).fill(0)];
      all.forEach((f, i) => {
        a.splice(i * 4, 4, f.x, f.y, f.turn, f.long);
        b.splice(i * 4, 4, f.half, f.lift, f.seed, f.side);
      });
      return {
        uFlapA: a, uFlapB: b,
        uFrond: crown.flatMap(([x, y, t, long], i) => [x, y, t + 0.05 * gust * Math.sin(clock * 1.15 + i * 1.3) + 0.03 * gust, long]),
        uSeam: [seamTop, seamFoot, low, 0], uPeel: [fold, thick, phone ? low * 0.6 : -46, act === 2 ? act + shade : act], uYears: years,
        uPost: posts.flatMap((o) => [o.from, o.to, o.y, o.on]), uRoll: reel, uBroom: [broom.x, broom.y, act === 2 ? broom.on : 0, brush], uTilt: broom.tilt,
        uWet: [wet.fresh, wet.all, posts[broom.post].from, posts[broom.post].to], uLine: 0.44, uOld: phone ? 0.45 : 0.95, uBill: walls,
      };
    },
  };
}

/** Once Upon a Time in... Hollywood: a wall of old film posters in the evening sun, with the shade of a palm on it. */
export const TORN_POSTERS: SurfaceSpec = {
  id: "torn-posters",
  picture: PICTURE,
  people: [
    [0.482, 0.1], [0.56, 0.1], [0.562, 0.23], [0.612, 0.29], [0.62, 0.45], [0.735, 0.47], [0.805, 0.42], [0.81, 0.34], [0.85, 0.33], [0.895, 0.38],
    [0.885, 0.47], [0.935, 0.53], [0.948, 0.61], [0.92, 0.63], [0.83, 0.58], [0.73, 0.57], [0.61, 0.57], [0.594, 0.66], [0.575, 0.72], [0.53, 1], [0.432, 1], [0.442, 0.63], [0.43, 0.5], [0.47, 0.3],
  ],
  letters: "mine",
  heal: 0,
  rim: 0,
  alone: [0.4, 21, 32],
  uniforms: {
    uFlapA: `vec4[${FLAPS}]`, uFlapB: `vec4[${FLAPS}]`, uFrond: `vec4[${FRONDS}]`, uSeam: "vec4", uPeel: "vec4", uYears: "float",
    uPost: `vec4[${POSTS}]`, uRoll: "float", uBroom: "vec4", uTilt: "float", uWet: "vec4", uLine: "float", uOld: "float", uBill: `vec4[${BILLS}]`,
  },
  material: MATERIAL,
  play,
};
