/**
 * How the cape lies on this hero (pure). ONE cloth: it begins at his shoulder inside the still, covers the still's own cape to the
 * pixel, and runs on over the still's left edge. Its lines of equal `q` are the folds: measured on the still (places in px of the
 * 1280 x 720 picture), they leave the edge with the direction they have there, so no fold gets a kink where the picture ends.
 */
import type { SurfaceScene } from "../kit/surface";
import { KNOTS, type Pose, type Spot } from "./cape";

const [WIDE, HIGH] = [1280, 720];
/** The hem of the still's cape every 32 px, from its left edge to the flare. */
export const HEM = [544, 561, 541, 513, 483, 445, 411, 392, 380, 380, 390, 400, 409, 416, 421, 423] as const;
const STEP = 32;
/** The still's own cape is taken over from here (a little inside its left edge, the outermost pixels are darker). */
const EDGE = 28;
/** Stations along the cape inside the still. */
const INSIDE = 7;

/** A fold: its share of the way from the upper edge (0) to the hem (1), where it leaves his shoulder, where and how steeply (down is more) it crosses the still's left edge, how soon that turn is spent, and its height at the far end. */
interface Fold {
  q: number;
  from: Spot;
  y: number;
  slope: number;
  spent: number;
  end: number;
}
const FOLDS: readonly Fold[] = [
  { q: 0, from: [680, -94], y: -94, slope: 0, spent: 100, end: 238 },
  { q: 0.18, from: [572, 143], y: 41, slope: -0.5, spent: 100, end: 300 },
  { q: 0.347, from: [522, 250], y: 144, slope: 0.03, spent: 100, end: 395 },
  { q: 0.384, from: [513, 268], y: 178, slope: -0.4, spent: 45, end: 418 },
  { q: 0.507, from: [492, 311], y: 265, slope: -0.36, spent: 60, end: 500 },
  { q: 0.718, from: [465, 369], y: 400, slope: 0.28, spent: 150, end: 640 },
  { q: 1, from: [441, 421], y: 578, slope: 0.84, spent: 150, end: 800 },
];

const HEM_LINE = HEM.map((y): Spot => [0, y]);
const smooth = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Catmull-Rom through places at equal steps; t = 0..1. */
function curve(line: readonly Spot[], t: number): Spot {
  const most = line.length - 1;
  const at = Math.min(1, Math.max(0, t)) * most;
  const i = Math.min(most - 1, Math.floor(at));
  const f = at - i;
  const w = [((2 - f) * f - 1) * f, (3 * f - 5) * f * f + 2, ((4 - 3 * f) * f + 1) * f, (f - 1) * f * f];
  let [x, y] = [0, 0];
  w.forEach((k, n) => {
    const p = line[Math.min(most, Math.max(0, i - 1 + n))];
    x += 0.5 * k * p[0];
    y += 0.5 * k * p[1];
  });
  return [x, y];
}

/** The still's hem at x. */
export const hemAt = (x: number): number => curve(HEM_LINE, x / STEP / (HEM.length - 1))[1];

/** Where our cloth ends there: a little below, so that the picture's own soft edge, wide by the flare, comes with it. */
const endAt = (x: number) => hemAt(x) + mix(4, 9, Math.min(1, Math.max(0, (x - 140) / 260))) + 4 * Math.min(1, Math.max(0, (140 - x) / 70));

/** The same for a cloth that stops being the still's at `seam`: there it ends with the picture's own hem. */
const endTo = (seam: number) => (x: number) => mix(hemAt(x) + 1, endAt(x), smooth(Math.min(1, Math.max(0, (x - seam) / 90))));

/** Smooth through values at uneven places. */
function across(qs: readonly number[], v: readonly number[], q: number): number {
  let i = 0;
  while (i < qs.length - 2 && q > qs[i + 1]) i++;
  const wide = qs[i + 1] - qs[i];
  const steep = (n: number) => {
    if (n === 0) return (v[1] - v[0]) / (qs[1] - qs[0]);
    if (n === qs.length - 1) return (v[n] - v[n - 1]) / (qs[n] - qs[n - 1]);
    const [a, b] = [qs[n] - qs[n - 1], qs[n + 1] - qs[n]];
    return (((v[n] - v[n - 1]) / a) * b + ((v[n + 1] - v[n]) / b) * a) / (a + b);
  };
  const t = Math.min(1, Math.max(0, (q - qs[i]) / wide));
  const [t2, t3] = [t * t, t * t * t];
  return (2 * t3 - 3 * t2 + 1) * v[i] + (t3 - 2 * t2 + t) * wide * steep(i) + (3 * t2 - 2 * t3) * v[i + 1] + (t3 - t2) * wide * steep(i + 1);
}

interface Lines {
  qs: readonly number[];
  /** Page px, as many stations in each. */
  at: readonly (readonly Spot[])[];
  /** The station at which the still's part ends. */
  seam: number;
}

export interface Cut {
  /** The folds' shares of the way across, and where they are at u. */
  qs: readonly number[];
  column(u: number): readonly Spot[];
  /** The cloth at rest, page px. */
  rest(u: number, q: number): Spot;
  /** u where the still's part ends. */
  seam: number;
  /** Length of the cloth, px. */
  long: number;
  home: Pose;
  /** Lift-off: whipped tight upwards. */
  up: Pose;
  /** Torn up out of the page. */
  gone: Pose;
  /** Phones: hanging down beside the picture; on its way home from `gone` the free end passes here, not in front of him. */
  hang?: Pose;
}

const knots = (f: (u: number) => Spot): Spot[] => Array.from({ length: KNOTS }, (_, i) => f(i / (KNOTS - 1)));

/** Where a cloth of this length lies that starts off at `from` in one direction and bends round to another one (degrees, 180 = left, 90 = up). */
function fly(from: Spot, first: number, last: number, bend: number, long: number): Spot[] {
  let [x, y] = from;
  const out: Spot[] = [from];
  for (let i = 1; i < KNOTS; i++) {
    for (let k = 0; k < 10; k++) {
      const s = ((i - 1 + (k + 0.5) / 10) * long) / (KNOTS - 1);
      const a = (mix(first, last, smooth(Math.min(1, s / bend))) * Math.PI) / 180;
      x += (Math.cos(a) * long) / (KNOTS - 1) / 10;
      y -= (Math.sin(a) * long) / (KNOTS - 1) / 10;
    }
    out.push([x, y]);
  }
  return out;
}

function wideLines(s: SurfaceScene, at: (x: number, y: number) => Spot): Lines {
  const k = s.still.width / WIDE;
  const far = (1.16 * s.still.left) / k + EDGE;
  const outside = Math.max(4, Math.round(far / 80));
  return {
    qs: FOLDS.map((f) => f.q),
    seam: INSIDE,
    at: FOLDS.map(({ q, from: [fx, fy], y, slope, spent, end }) => {
      const line: Spot[] = [];
      for (let i = 0; i < INSIDE; i++) {
        const t = 1 - i / INSIDE;
        const x = mix(EDGE, fx, t);
        const [t2, t3, wide] = [t * t, t * t * t, fx - EDGE];
        // From the shoulder to the edge of the still, there already in the direction of the fold.
        let to = (2 * t3 - 3 * t2 + 1) * y + (t3 - 2 * t2 + t) * wide * -slope + (3 * t2 - 2 * t3) * fy + (t3 - t2) * (fy - y);
        // All folds pass above the arch of the hem.
        to = -12 * Math.log(Math.exp(-to / 12) + Math.exp(((1 - q) * 240 - endAt(x)) / 12));
        // The hem is the still's; under its corner it goes straight on.
        if (q === 1) to = x > 70 ? endAt(x) : mix(y, endAt(70), (x - EDGE) / (70 - EDGE));
        line.push(at(x, to));
      }
      for (let i = 0; i <= outside; i++) {
        const d = (far * i) / outside;
        const t = i / outside;
        const go = y + slope * spent * (1 - Math.exp(-d / spent));
        line.push(at(EDGE - d, mix(go, end, smooth(t) ** 1.35)));
      }
      return line;
    }),
  };
}

/** Tablets: he stands beside the title; the cape leaves the picture on the left and its near edge hangs down behind the title. */
function tabletLines(s: SurfaceScene, at: (x: number, y: number) => Spot): Lines {
  const k = s.height / 708;
  const ends = endTo(345);
  const [lx, ly] = at(345, ends(345));
  const hang = (list: readonly Spot[]) => list.map(([x, y]): Spot => [lx + x * k, ly + y * k]);
  const hem = [...[441, 409, 377].map((x) => at(x, ends(x))), ...hang([[0, 0], [-32, -2], [-56, 14], [-66, 48], [-58, 96], [-38, 152], [-16, 214], [2, 280], [16, 360]])];
  const inner = [at(478, 340), at(430, 330), at(385, 325), ...hang([[-40, -62], [-96, -50], [-132, -14], [-146, 40], [-140, 98], [-120, 156], [-100, 216], [-82, 282], [-68, 360]])];
  const mid = [at(515, 260), at(440, 225), at(360, 200), ...hang([[-120, -180], [-196, -150], [-240, -84], [-256, -4], [-250, 72], [-232, 144], [-214, 212], [-198, 282], [-186, 360]])];
  const top = [at(680, -94), at(560, -110), at(430, -110), ...hang([[-200, -480], [-330, -430], [-400, -300], [-420, -150], [-410, -10], [-390, 100], [-372, 190], [-356, 276], [-344, 360]])];
  return { qs: [0, 0.5, 0.8, 1], at: [top, mid, inner, hem], seam: 3 };
}

/** Phones: it leaves the picture on the left, comes round, and lies before its lower end, under the title. */
function phoneLines(s: SurfaceScene, at: (x: number, y: number) => Spot): Lines {
  const k = s.width / 390;
  const [y0, end] = [s.still.top, s.height];
  const put = (list: readonly Spot[]) => list.map(([x, y]): Spot => [x * k, y0 + y * k]);
  const low = (list: readonly Spot[]) => list.map(([x, y]): Spot => [x * k, end + y]);
  return {
    qs: [0, 0.35, 0.72, 1],
    seam: 5,
    at: [
      [...put([[207, -29], [150, -40], [100, -44], [50, -44], [0, -38], [-50, -10], [-90, 40], [-112, 100], [-116, 170], [-104, 240]]), ...low([[-60, 20], [0, 50], [80, 64], [170, 66], [270, 60], [350, 50], [430, 40]])],
      [...put([[159, 76], [128, 60], [96, 50], [64, 44], [33, 42], [3, 45], [-24, 56], [-44, 78], [-54, 108], [-54, 142], [-42, 176], [-16, 208], [30, 238], [100, 262], [190, 272], [290, 268], [410, 256]])],
      [...put([[142, 112], [118, 104], [92, 98], [64, 98], [34, 106], [10, 119], [-4, 134], [-10, 150], [-6, 166], [8, 182], [32, 197], [66, 210], [112, 220], [168, 226], [234, 226], [312, 216], [404, 196]])],
      [...[441, 380, 320, 262, 196, 140].map((x) => at(x, endTo(140)(x))), ...put([[35, 151], [32, 161], [36, 170], [47, 178], [66, 185], [94, 191], [134, 195], [184, 196], [244, 191], [316, 178], [400, 156]])],
    ],
  };
}

export function cutOf(s: SurfaceScene): Cut {
  const { still, height: h } = s;
  const k = still.width / WIDE;
  const at = (x: number, y: number): Spot => [still.left + x * k, still.top + (y * still.height) / HIGH];
  const tablet = !s.phone && still.left < 80;
  const lines = s.phone ? phoneLines(s, at) : tablet ? tabletLines(s, at) : wideLines(s, at);
  const many = lines.at[0].length - 1;
  const { qs } = lines;
  const column = (u: number) => lines.at.map((line) => curve(line, u));
  const rest = (u: number, q: number): Spot => {
    const p = column(u);
    return [across(qs, p.map((v) => v[0]), q), across(qs, p.map((v) => v[1]), q)];
  };
  let long = 0;
  for (let i = 0; i < 40; i++) {
    const [a, b] = [rest(i / 40, 0.8), rest((i + 1) / 40, 0.8)];
    long += Math.hypot(a[0] - b[0], a[1] - b[1]);
  }
  const home: Pose = { top: knots((u) => rest(u, 0)), low: knots((u) => rest(u, 1)) };
  const [shoulder, hip] = [home.top[0], home.low[0]];
  const seam = lines.seam / many;
  if (s.phone)
    return {
      qs, column, rest, seam, long, home,
      up: { top: home.top.map(([x, y], i): Spot => [x, y - (i > 3 ? 40 : 0)]), low: home.low.map(([x, y], i): Spot => [x + (i > 1 ? 6 : 0), y - [0, 2, 8, 16, 22, 24, 14, 0][i]]) },
      // Out to the left and never across him.
      gone: { top: fly(shoulder, 172, 178, 100 * k, long * 0.8), low: fly(hip, 166, 214, 260 * k, long * 0.8) },
      hang: { top: fly(shoulder, 172, 226, 520 * k, long), low: fly(hip, 166, 262, 330 * k, long * 0.85) },
    };
  if (tablet)
    return {
      qs, column, rest, seam, long, home,
      up: { top: home.top, low: home.low.map(([x, y], i): Spot => [x - i * i * 1.6, y - [0, 14, 40, 70, 100, 130, 160, 190][i] * (h / 708)]) },
      gone: { top: fly(shoulder, 172, 130, 200 * k, long), low: fly(hip, 160, 96, 240 * k, long * 1.1) },
    };
  const share = (x: number) => Math.max(0, (at(EDGE, 0)[0] - x) / Math.max(1, still.left * 1.16));
  /** Heights of the hem while it is whipped up. */
  const lifted = (x: number) => {
    const d = share(x);
    return d > 0 ? still.top + still.height * (0.5 - 0.1 * d - 0.2 * d * d) : still.top + (still.height / HIGH) * mix(360, endAt(441), Math.max(0, ((x - still.left) / k / 441)) ** 1.6);
  };
  return {
    qs, column, rest, seam, long, home,
    up: { top: home.top.map(([x, y]): Spot => [x, Math.min(y, still.top - 0.13 * still.height) - 0.22 * h * share(x)]), low: home.low.map(([x]): Spot => [x, lifted(x)]) },
    gone: { top: fly(shoulder, 165, 96, 260 * k, long), low: fly(hip, 172, 94, 330 * k, long * 1.12) },
  };
}

/** Numbers of one corner of the net. */
export const CORNER = 11;

/**
 * The net at rest. Each corner: u, q, px beyond the still's part; its place; the place of the still it shows (page px);
 * the cloth's directions along and across, px for u and q = 0..1.
 */
export function netOf(cut: Cut, s: SurfaceScene, nu: number, nv: number): Float32Array {
  const out = new Float32Array(nu * nv * CORNER);
  const k = s.still.width / WIDE;
  const tall = s.still.height / HIGH;
  const slow = 46 * k;
  // How much each fold counts at q: the same for every u.
  const share = (q: number) => cut.qs.map((_, n) => across(cut.qs, cut.qs.map((_v, m) => (m === n ? 1 : 0)), q));
  const rows = Array.from({ length: nv }, (_, j) => {
    const q = j / (nv - 1);
    const [a, b] = [Math.max(0, q - 0.008), Math.min(1, q + 0.008)];
    const [low, high] = [share(a), share(b)];
    return { at: share(q), steep: low.map((v, n) => (high[n] - v) / (b - a)) };
  });
  const sum = (line: readonly Spot[], by: readonly number[], c: 0 | 1) => {
    let v = 0;
    for (let n = 0; n < by.length; n++) v += line[n][c] * by[n];
    return v;
  };
  for (let i = 0; i < nu; i++) {
    const u = i / (nu - 1);
    const beyond = Math.max(0, u - cut.seam) * cut.long;
    // Beyond the still's edge its folds are carried on: read slowly back along the same fold.
    const back = Math.min(cut.long * cut.seam, slow * (1 - Math.exp((-0.3 * beyond) / slow)));
    const [here, there] = [cut.column(u), cut.column(beyond > 0 ? cut.seam - back / cut.long : u)];
    const [a, b] = [Math.max(0, u - 0.004), Math.min(1, u + 0.004)];
    const [before, after] = [cut.column(a), cut.column(b)];
    rows.forEach(({ at, steep }, j) => {
      const [x, y] = [sum(there, at, 0), sum(there, at, 1)];
      const [sx, sy] = [(x - s.still.left) / k, (y - s.still.top) / tall];
      // Where the cloth is longer than the still's (under its corner, and all that is carried on): never the sky under the hem.
      const most = hemAt(sx) - 4;
      const inside = most - 5 * Math.log(1 + Math.exp(Math.min(60, (most - sy) / 5)));
      const from = sy < most - 60 ? sy : mix(inside, sy, beyond > 0 ? 0 : smooth(Math.min(1, Math.max(0, (sx - 60) / 60))));
      const ends = [sum(before, at, 0), sum(before, at, 1), sum(after, at, 0), sum(after, at, 1)];
      out.set([u, j / (nv - 1), beyond, sum(here, at, 0), sum(here, at, 1), x, s.still.top + from * tall, (ends[2] - ends[0]) / (b - a), (ends[3] - ends[1]) / (b - a), sum(here, steep, 0), sum(here, steep, 1)], (j * nu + i) * CORNER);
    });
  }
  return out;
}
