/** Lucy: her nerves go on into the dark beside her, as threads of light that end in the title. How it looks: nerves.glsl.ts; how it grows: nerves.ts. */
import { clamp, type Point } from "../kit/geometry";
import { between, createRng } from "../kit/rng";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { armsOf, grown, threadTo, type Thread } from "./nerves";
import { CELLS, MOST_THREADS, NERVES_MATERIAL } from "./nerves.glsl";

/** Where the hair ends in the still: the threads come out of the dark behind it. */
const HEAD = [0.625, 0.41] as const;
/** Where they begin, unseen: under her hair, in the dark of her neck, and behind her crown. */
const ROOTS = [[0.675, 0.47], [0.69, 0.62], [0.66, 0.13]] as const;

interface Cell extends Point {
  size: number;
}

/** What is there before the visitor comes: four cells between her and the letters. Always the same, it is part of the picture. */
export function networkOf(s: SurfaceScene) {
  const rng = createRng(4);
  const k = s.phone ? 0.62 : clamp(s.still.height / 540, 0.62, 1.4);
  const head = { x: s.still.left + HEAD[0] * s.still.width, y: s.still.top + HEAD[1] * s.still.height };
  const right = s.ink.left + s.ink.width;
  const gap = head.x - right;
  const letter = (u: number, v: number) => ({ x: s.ink.left + u * s.ink.width, y: s.ink.top + v * s.ink.height });
  const cell = (x: number, y: number, size: number): Cell => ({ x, y, size: size * k });
  const wide = !s.phone && gap > 170 * k;
  // Where the title runs up to her there is only the room above it.
  const [a, b, c, d] = s.phone
    ? [cell(head.x - 82, 62, 19), cell(56, 74, 15), cell(36, s.ink.top + s.ink.height * 0.3, 10), cell(s.width * 0.87, s.ink.top + s.ink.height * 0.62, 12)]
    : wide
      ? [cell(right + 0.6 * gap, s.height * 0.44, 21), cell(right + 0.2 * gap, s.height * 0.17, 15), cell(s.ink.left + s.ink.width * 0.4, Math.max(34 * k, s.ink.top * 0.4), 11), cell(right + 0.84 * gap, s.height * 0.8, 13)]
      : [cell(head.x * 0.62, s.ink.top * 0.42, 20), cell(head.x * 0.25, s.ink.top * 0.2, 14), cell(head.x * 0.17, s.ink.top * 0.68, 11), cell(right + 62 * k, s.ink.top + s.ink.height * 0.42, 11)];
  const threads: Thread[] = [];
  /** Lays a thread and says how far a signal has come at its end. */
  const lay = (from: Point, to: Point, parts: number, w: readonly [number, number], way: number) => {
    const t = threadTo(from, to, parts, [w[0] * k, w[1] * k], way, rng);
    threads.push(...t);
    const last = t[t.length - 1];
    return last.from + Math.hypot(last.b.x - last.a.x, last.b.y - last.a.y);
  };
  const [under, neck, crown] = ROOTS.map(([u, v]) => ({ x: s.still.left + u * s.still.width, y: s.still.top + v * s.still.height }));
  const atA = lay(under, a, 3, [1.6, 1.8], 0);
  const atB = lay(a, b, 3, [8, 1.3], atA);
  const atC = lay(b, c, 4, [6, 1], atB);
  lay(a, wide ? letter(0.9, 0.72) : letter(0.95, 0.03), 4, [8, 1], atA);
  lay(b, wide ? letter(0.95, 0.03) : letter(0.6, 0.02), 2, [6, 0.9], atB);
  lay(c, letter(0.31, 0.02), 1, [4.5, 0.8], atC);
  lay(c, letter(0.07, 0.03), 2, [4.5, 0.8], atC);
  const atD = lay(neck, d, 2, [1.4, 1.5], 0);
  if (wide || s.phone) lay(crown, b, 4, [1.2, 1.1], 0);
  lay(a, d, 2, [7, 1], atA);
  const reach = Math.min(120 * k, Math.max(70 * k, gap * 0.24));
  threads.push(
    ...armsOf(a, a.size, [-1.75, -0.75, 0.5, 1.35, 2.25], reach, k, atA, rng),
    ...armsOf(b, b.size, [-1.5, -0.35, 1.7, 2.7], reach * 0.8, k, atB, rng),
    ...armsOf(c, c.size, [-2.5, -1.2, -0.3], reach * 0.62, k, atC, rng),
    ...armsOf(d, d.size, [0.5, 1.6, 2.8], reach * 0.7, k, atD, rng),
  );
  return { k, head, threads, cells: [a, b, c, d], far: Math.max(...threads.map((t) => t.from)) + 90 * k };
}

function play({ scene: s, field, bits, time, rng, toLetters }: Stage): Play {
  const { k, threads, cells, far, head } = networkOf(s);
  const room = MOST_THREADS - threads.length;
  const smooth = (v: number) => v * v * (3 - 2 * v);
  /** What the hand has grown: the oldest makes room for the newest. */
  let mine: { t: Thread; long: number; thick: number }[] = [];
  /** Two cells of the hand: a new one comes while the one before goes. */
  const own = [0, 1].map(() => ({ x: 0, y: 0, size: 0, fire: 0, go: 0, arms: [] as typeof mine }));
  let born = 0;
  const thought = { at: 0, much: 0, go: 0 };
  const signal = { x: 0, y: 0, r: 0, much: 0, go: 0 };
  const full = { x: 0, y: 0, r: 0, much: 0, go: 0 };
  const home = { x: -400, level: 1 };
  let glow = 0;

  const grow = (list: Thread[], long: number, stay: number, wait = 0) => {
    const most = Math.max(...list.map((t) => t.from), 1);
    return list.map((t) => {
      const it = { t, long: 0, thick: 1 };
      mine = [...mine.slice(-60), it];
      time.over(long, (v) => (it.long = v), wait + (t.from / most) * long * 1.6);
      time.over(1.5, (v) => {
        it.thick = Math.min(it.thick, 1 - smooth(v));
        if (v === 1) mine = mine.filter((o) => o !== it);
      }, wait + stay);
      return it;
    });
  };
  /** The kit knows the distance to the letters only close to them; further out the title's box will do. */
  const inBox = (p: Point): Point => ({ x: clamp(p.x, s.ink.left, s.ink.left + s.ink.width), y: clamp(p.y, s.ink.top, s.ink.top + s.ink.height) });
  const toTitle = (p: Point) => {
    const q = inBox(p);
    return Math.hypot(p.x - q.x, p.y - q.y) || Math.max(0, toLetters(p.x, p.y));
  };
  /** A place on the letters near to here. */
  const nearest = (p: Point): Point => {
    let q = inBox(p);
    const mid = { x: clamp(p.x, s.ink.left + s.ink.width * 0.1, s.ink.left + s.ink.width * 0.9), y: s.ink.top + s.ink.height * 0.5 };
    for (let i = 0; i < 16 && toLetters(q.x, q.y) > 0; i++) q = { x: q.x + (mid.x - q.x) * 0.12, y: q.y + (mid.y - q.y) * 0.12 };
    return q;
  };
  const meet = (p: Point, wait: number) => time.after(wait, () => field.press(p.x, p.y, 34 * k, 9));
  const think = (long: number, bright: number) => {
    const me = ++thought.go;
    time.over(long, (v) => {
      if (me !== thought.go) return;
      Object.assign(thought, { at: far * 1.15 * v, much: v < 1 ? bright : 0 });
    });
    time.over(2.6, (v) => me === thought.go && (glow = Math.max(full.much, Math.min(1, v * 5) * (1 - smooth(v)))), long * 0.72);
  };
  const sparks = (x: number, y: number, n: number, speed: number, color: [number, number, number] = [1, 0.8, 0.45]) =>
    bits.throw({ kind: "spark", n, x, y, wide: 8 * k, size: [0.7, 1.9], speed: speed * k, angle: -Math.PI / 2, spread: Math.PI, color, life: 1.1 });

  let last: Point | null = null;
  let twigs = 0;
  return {
    stroke: ({ from, to, speed }) => {
      field.stroke(from.x, from.y, to.x, to.y, 30 * k, 7);
      if (!last || Math.hypot(from.x - last.x, from.y - last.y) > 120 * k) last = from;
      const long = Math.hypot(to.x - last.x, to.y - last.y);
      const step = (30 + 26 * Math.min(1, speed / 1800)) * k;
      const n = Math.min(5, Math.floor(long / step));
      const angle = Math.atan2(to.y - last.y, to.x - last.x);
      for (let i = 0; i < n; i++) {
        const a: Point = last;
        const b = { x: a.x + (to.x - a.x) / (n - i), y: a.y + (to.y - a.y) / (n - i) };
        const d = toTitle(b);
        const main: Thread = { a, b, wa: 1.5 * k, wb: 1.5 * k, from: 0, seed: rng() * 90 };
        // Beside the letters a branch goes over to them; elsewhere it looks for something.
        const reaches = d > 6 * k && d < 150 * k;
        const side = angle + (rng() < 0.5 ? -1 : 1) * between(rng, 0.5, 1.15);
        const end = reaches ? nearest(b) : { x: b.x + Math.cos(side) * between(rng, 34, 80) * k, y: b.y + Math.sin(side) * between(rng, 34, 80) * k };
        grow([main], 0.12, 4.6, i * 0.03);
        if (++twigs % 2 || reaches) grow([{ a: b, b: end, wa: 1.3 * k, wb: 0.6 * k, from: 0, seed: rng() * 90 }], 0.4, 4.4, 0.1 + i * 0.03);
        if (reaches) meet(end, 0.45 + i * 0.03);
        last = b;
      }
    },
    click: (go, x, y) => {
      if (go === 3) {
        // All of it at once. Then the light runs home to her, the title goes out last, and the threads grow again.
        const me = ++full.go;
        const reach = Math.hypot(Math.max(x, s.width - x), Math.max(y, s.height - y)) + 190 * k;
        Object.assign(full, { x, y, r: 0, much: 1 });
        Object.assign(home, { x: -400, level: 1 });
        sparks(x, y, 26, 260);
        const mineStill = () => me === full.go;
        time.over(1.15, (v) => mineStill() && ((full.r = reach * v ** 1.25), (glow = Math.max(glow, v))));
        time.over(1.3, (v) => {
          if (!mineStill()) return;
          home.level = 0.05;
          home.x = -200 * k + (head.x + 330 * k) * smooth(v);
          full.much = 1 - 0.4 * smooth(v);
        }, 2.7);
        time.over(1.1, (v) => mineStill() && ((full.much = 0.6 * (1 - v)), (glow = 1 - smooth(v))), 4);
        time.over(1.5, (v) => mineStill() && (home.level = 0.05 + 0.95 * smooth(v)), 4.5);
        return;
      }
      // A new cell where the finger is; its arms look for the letters.
      const before = own[born % 2];
      const cell = own[++born % 2];
      const me = ++cell.go;
      Object.assign(cell, { x, y, size: 0 });
      time.over(0.35, (v) => me === cell.go && (cell.size = 15 * k * v ** 0.6));
      time.over(1.6, (v) => me === cell.go && (cell.size = 15 * k * (1 - smooth(v))), 6.6);
      time.over(1.4, (v) => me === cell.go && (cell.fire = 1 - v));
      // The one before draws its arms in.
      const [was, old] = [before.size, before.arms];
      before.go++;
      time.over(0.35, (v) => {
        before.size = was * (1 - v);
        for (const o of old) o.thick = Math.min(o.thick, 1 - v);
        if (v === 1) mine = mine.filter((o) => !old.includes(o));
      });
      const turn = rng() * 6.28;
      const near = nearest({ x, y });
      const d = toTitle({ x, y });
      const angles = [0, 1, 2, 3].map((i) => turn + i * 1.57 + between(rng, -0.35, 0.35));
      const arms = armsOf({ x, y }, 15 * k, angles, 105 * k, k, 0, rng);
      if (d > 24 * k && d < 420 * k) {
        arms.push(...threadTo({ x, y }, near, 3, [5 * k, 0.9 * k], 0, rng));
        meet(near, 0.55);
      } else field.press(x, y, 46 * k, 9);
      cell.arms = grow(arms, 0.28, 6.6);
      sparks(x, y, 9, 120);
      if (go === 2) {
        // A signal: it spreads from here through every thread, and the letters answer.
        const it = ++signal.go;
        const most = Math.hypot(s.width, s.height);
        time.over(1.7, (v) => it === signal.go && Object.assign(signal, { x, y, r: most * v, much: v < 1 ? 1.25 * Math.min(1, v * 9) : 0 }), 0.25);
        time.over(2.4, (v) => (glow = Math.max(full.much, Math.min(1, v * 6) * (1 - smooth(v)))), 0.45);
      }
    },
    alone: () => think(2, 1.15),
    values: () => {
      const [a, b, z] = [new Array<number>(MOST_THREADS * 4).fill(0), new Array<number>(MOST_THREADS * 4).fill(0), new Array<number>(CELLS * 4).fill(0)];
      const all = [...threads, ...mine.filter((o) => o.long > 0 && o.thick > 0).slice(-room).map((o) => grown(o.t, o.long, o.thick))];
      all.forEach((t, i) => {
        a.splice(i * 4, 4, t.a.x, t.a.y, t.b.x, t.b.y);
        b.splice(i * 4, 4, t.wa, t.wb, t.from, t.seed);
      });
      [...cells.map((c) => ({ ...c, fire: 0 })), ...own].forEach((c, i) => z.splice(i * 4, 4, c.x, c.y, c.size, c.fire));
      return {
        uPlace: [head.x, head.y, k, (s.phone ? 16 : 34) * k], uThread: a, uThreadB: b, uMany: all.length, uCell: z, uThought: [thought.at, thought.much],
        uSignal: [signal.x, signal.y, signal.r, signal.much], uFull: [full.x, full.y, full.r, full.much], uHome: [home.x, home.level], uGlow: glow, uOld: threads.length,
      };
    },
  };
}

export const LIGHT_NERVES: SurfaceSpec = {
  id: "light-nerves",
  picture: "qORjlBXBzyW6q3mt4KOxpOUomr3",
  // Her hair and the shadow side of her face.
  people: [[0.606, -0.05], [0.606, 0.12], [0.612, 0.2], [0.603, 0.3], [0.615, 0.4], [0.7, 0.395], [0.735, 0.36], [0.75, 0.42], [0.77, 0.52], [0.8, 0.64], [0.85, 0.75], [0.905, 0.84], [0.93, 0.89], [0.88, 0.94], [0.85, 1.05], [1.05, 1.05], [1.05, -0.05]],
  material: NERVES_MATERIAL,
  uniforms: {
    uPlace: "vec4", uThread: `vec4[${MOST_THREADS}]`, uThreadB: `vec4[${MOST_THREADS}]`, uMany: "float", uCell: `vec4[${CELLS}]`, uThought: "vec2",
    uSignal: "vec4", uFull: "vec4", uHome: "vec2", uGlow: "float", uOld: "float",
  },
  letters: "mine",
  heal: 4.6,
  rim: 0,
  alone: [0.4, 16, 28],
  follow: true,
  play,
};
