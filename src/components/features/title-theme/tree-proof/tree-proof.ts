/**
 * Good Will Hunting: his blackboard goes on over the whole side, the title is written on it in chalk, and trees of points
 * and lines draw themselves beside it, hesitant at first, then sure. The hand is the chalk, and the cloth when it is quick.
 */
import { clamp, type Point, type Rect } from "../kit/geometry";
import { between } from "../kit/rng";
import type { Stage, SurfaceScene } from "../kit/surface";
import type { OwnPlay, OwnSurfaceSpec } from "../instant-photos/own-surface";
import { CHALK_FRAGMENT, CHALK_VERTEX, chalkPainter, type Mark, type Marking } from "./chalk";
import { EDGE, MATERIAL } from "./plate";
import { branchOut, byHand, cornersOf, drawTree, FLAT, homesOf, toBox, TREES, withKnots, type Home, type Line } from "./trees";

/** One line being drawn: its points, how fast, how hard; a dot is a line of one point. */
interface Stroke {
  points: Point[];
  long: number;
  speed: number;
  hard: number;
  r: number;
  /** Seconds before it begins. */
  pause: number;
}
interface Pen {
  strokes: Stroke[];
  at: number;
  /** Px drawn of this one; below 0 it still waits (s). */
  far: number;
  wait: number;
}
export interface Tree extends Home {
  /** Its outer points: here others join. */
  ends: Point[];
  lines: Line[];
  /** It was hit and is about to be wiped. */
  gone?: boolean;
}

const MOST_TREES = 9;
const long = (p: readonly Point[]) => p.reduce((sum, q, i) => (i ? sum + Math.hypot(q.x - p[i - 1].x, q.y - p[i - 1].y) : 0), 0);

/** How far it is from a point to anything a tree must not touch. Pure. */
export function freeOf(s: SurfaceScene, toPeople: (x: number, y: number) => number): (x: number, y: number) => number {
  const title: Rect = { left: s.ink.left - 6, top: s.ink.top - 6, width: s.ink.width + 12, height: s.ink.height + 16 };
  const boxes = [title, ...s.texts.map((t) => ({ left: t.left - 10, top: t.top - 8, width: t.width + 20, height: t.height + 16 }))];
  const seam = s.still.left + EDGE * s.still.width;
  return (x, y) => Math.min(...boxes.map((b) => toBox(b, x, y)), toPeople(x, y), seam + (s.phone ? 0 : 8) - x);
}

/**
 * What stands on his board in the still, as joints for the last drawing: from one of his to the next, shares of the still.
 * The first is where his chalk is just now; ours comes to it from behind him.
 */
const HIS: readonly (readonly [number, number, number, number])[] = [
  [0.52, 0.395, 0.565, 0.34], [0.694, 0.356, 0.809, 0.463], [0.661, 0.562, 0.636, 0.647], [0.675, 0.737, 0.719, 0.677], [0.866, 0.609, 0.89, 0.719], [0.843, 0.302, 0.839, 0.097], [0.944, 0.339, 0.98, 0.112],
];
const FIRST = { u: 0.436, v: 0.385 };

export interface BoardPlay extends OwnPlay, Marking {}

function play({ scene: s, field, bits, time, rng, now, toPeople }: Stage): BoardPlay {
  const free = freeOf(s, toPeople);
  const seam = s.still.left + EDGE * s.still.width;
  const lift = s.phone ? 20 : 66;
  const most = s.phone ? 46 : clamp(s.width * 0.062, 62, 92);
  const homes = homesOf({ left: 4, top: 2, width: s.width - 8, height: s.height - lift }, free, s.phone ? 24 : 34, most, 8);
  const thick = s.phone ? 1.35 : 1.75;
  let marks: Mark[] = [];
  let pens: Pen[] = [];
  let trees: Tree[] = [];
  let kind = Math.floor(rng() * TREES);
  let path: Point[] = [];
  let pathAt = -9;
  let turn = 0;
  let ending = 0;
  let busyTill = -1;
  const shine = { now: 0 };

  const line = (l: Line, speed: number, pause: number, hard = 0.9, r = thick): Stroke => {
    const points = byHand(l, rng);
    return { points, long: long(points), speed, hard, r, pause };
  };
  const dot = (p: Point, r = thick * 1.75): Stroke => ({ points: [{ x: p.x - 0.5, y: p.y }, { x: p.x + 0.5, y: p.y + 0.4 }], long: 1, speed: 24, hard: 1, r, pause: 0 });
  const start = (strokes: Stroke[], wait = 0) => void pens.push({ strokes, at: 0, far: 0, wait: wait + (strokes[0]?.pause ?? 0) });

  /** Draws a tree's lines one after another; `sure`: 0 stops and thinks .. 1 knows. */
  const write = (lines: readonly Line[], sure: number, wait = 0): number => {
    const speed = (s.phone ? 170 : 230) + 820 * sure * sure;
    const strokes: Stroke[] = [];
    const seen = new Set<Point>();
    let secs = wait;
    for (const [i, l] of lines.entries()) {
      const thinks = (1 - sure) * (i < 2 ? 0.26 : between(rng, 0.02, 0.2) / (1 + i * 0.3)) + 0.015;
      if (!seen.has(l[0])) strokes.push(dot(l[0]));
      seen.add(l[0]).add(l[1]);
      // Once it is worked out it goes faster.
      strokes.push({ ...line(l, speed * (1 + i * 0.14 * (1 - sure)), thinks, between(rng, 0.78, 0.98)) }, dot(l[1]));
      const it = strokes[strokes.length - 2];
      secs += it.pause + it.long / it.speed + 0.05;
    }
    start(strokes, wait);
    return secs;
  };
  const treeAt = (h: Home, sure: number, wait = 0): number => {
    kind = (kind + 3) % TREES;
    const at = (p: Point): Point => ({ x: h.x + p.x * h.r, y: h.y + p.y * h.r });
    const known = new Map<string, Point>();
    const place = (p: Point) => {
      const key = `${p.x.toFixed(4)} ${p.y.toFixed(4)}`;
      const q = known.get(key) ?? at(p);
      known.set(key, q);
      return q;
    };
    const lines = drawTree(kind, rng).map(([a, b]): Line => [place(a), place(b)]);
    keep({ ...h, lines, ends: endsOf(lines) });
    return write(lines, sure, wait);
  };
  const endsOf = (lines: readonly Line[]) => lines.map(([, b]) => b).filter((p) => !lines.some(([a]) => a === p));
  const rub = (a: Point, b: Point, r: number, much = 1) => void marks.push([a.x, a.y, b.x, b.y, r, much, 0, 1]);
  /** Wiped in two goes, there and back. */
  const wipe = (t: Tree) => {
    const w = t.r * 0.62;
    const h = t.r * FLAT;
    time.over(0.34, (k) => {
      const x = t.x - w + 2 * w * k;
      rub({ x: x - 10, y: t.y - h * 0.38 + 5 * k }, { x, y: t.y - h * 0.38 + 5 * k }, h * 0.72);
      rub({ x: x - 10, y: t.y + h * 0.42 - 5 * k }, { x, y: t.y + h * 0.42 - 5 * k }, h * 0.72);
    });
    trees = trees.filter((o) => o !== t);
  };
  const keep = (t: Tree) => {
    trees.push(t);
    if (trees.length > MOST_TREES) wipe(trees[0]);
  };
  const settle = () => {
    // What a cloth leaves on the slate goes little by little, or the board would turn grey.
    time.over(2.4, () => void marks.push([0, 0, 0, 0, 0, 0.022, 0, 2]), 0.8);
  };
  const isTaken = (h: Home) => trees.some((t) => Math.hypot(t.x - h.x, (t.y - h.y) / FLAT) < (t.r + h.r) * 0.8);
  const emptyHomes = () => homes.filter((h) => !isTaken(h));

  /** Ink on the way from a to b? */
  const crosses = (a: Point, b: Point) => Array.from({ length: 15 }, (_, i) => (i + 0.5) / 15).some((t) => free(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t) < 2);
  const finale = () => {
    const me = ++ending;
    const s0 = emptyHomes();
    let done = 0;
    s0.forEach((h, i) => (done = Math.max(done, treeAt(h, 1, 0.05 + i * 0.14))));
    const middle = { x: s.ink.left + s.ink.width / 2, y: s.ink.top + s.ink.height / 2 };
    // Round the title in one chain, each with the nearest open end of the next.
    const ring = [...trees].sort((a, b) => Math.atan2(a.y - middle.y, a.x - middle.x) - Math.atan2(b.y - middle.y, b.x - middle.x));
    const links: Line[] = [];
    ring.forEach((t, i) => {
      const next = ring[(i + 1) % ring.length];
      if (next === t || links.length >= ring.length - 1) return;
      let best: Line | null = null;
      let least = 1e9;
      for (const a of t.ends) {
        for (const b of next.ends) {
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < least && !crosses(a, b)) [best, least] = [[a, b], d];
        }
      }
      if (best && least < s.width * 0.6) links.push(best);
    });
    // And on to his own: ours runs on behind him to the lines he is drawing, and from there through all that stands there.
    const his = (u: number, v: number): Point => ({ x: s.still.left + u * s.still.width, y: s.still.top + v * s.still.height });
    const first = his(FIRST.u, FIRST.v);
    const nearest = trees.flatMap((t) => t.ends).sort((a, b) => Math.hypot(a.x - first.x, a.y - first.y) - Math.hypot(b.x - first.x, b.y - first.y))[0];
    if (nearest) links.push([nearest, first]);
    const own = links.length;
    links.push(...HIS.map(([a, b, c, d]): Line => [his(a, b), his(c, d)]));
    const at = Math.max(1, done);
    links.forEach((l, i) => start([line(l, i < own ? 760 : 480, 0, 1, thick * (i < own ? 1.15 : 1.4)), dot(l[1], thick * 2.1)], at + i * 0.13));
    const quiet = at + links.length * 0.13 + 0.35;
    const under = quiet + 1.05;
    const gap = Math.min(...s.texts.filter((t) => t.top > middle.y).map((t) => t.top), s.height) - (s.ink.top + s.ink.height);
    const y = s.ink.top + s.ink.height + clamp(gap * 0.42, 5, 16);
    start([line([{ x: s.ink.left - 4, y: y + 2 }, { x: s.ink.left + s.ink.width + 10, y: y - 3 }], 1150, 0, 1, thick * 1.7)], under);
    time.over(1.1, (t) => me === ending && (shine.now = 0.2 * t), under);
    const back = under + 3;
    busyTill = now() + back + 1.8;
    time.over(0.9, (t) => me === ending && (shine.now = 0.2 * (1 - t)), back);
    time.after(back, () => {
      [...trees].forEach((t, i) => time.after(i * 0.1, () => wipe(t)));
      links.forEach(([a, b], i) => time.over(0.3, (t) => rub({ x: a.x + (b.x - a.x) * Math.max(0, t - 0.2), y: a.y + (b.y - a.y) * Math.max(0, t - 0.2) }, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, 13), 0.2 + i * 0.09));
      time.over(0.55, (t) => rub({ x: s.ink.left - 14 + (s.ink.width + 30) * Math.max(0, t - 0.15), y }, { x: s.ink.left - 14 + (s.ink.width + 30) * t, y }, 24), 0.5);
      settle();
    });
    time.after(back + 1.7, () => homes.slice(0, 2).forEach((h, i) => !isTaken(h) && treeAt(h, 0.55, i * 0.9)));
  };

  /** What the hand drew is taken up and finished. */
  const takeUp = () => {
    const drawn = path;
    path = [];
    if (drawn.length < 2) return;
    const box = { x0: Math.min(...drawn.map((p) => p.x)), x1: Math.max(...drawn.map((p) => p.x)), y0: Math.min(...drawn.map((p) => p.y)), y1: Math.max(...drawn.map((p) => p.y)) };
    const wide = Math.hypot(box.x1 - box.x0, box.y1 - box.y0);
    const mid = { x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2 };
    if (wide < 16) return void treeAt(near(mid.x, mid.y), 0.8);
    if (long(drawn) > wide * 2.6) {
      // A scribble: wiped, and done properly.
      drawn.forEach((p, i) => i % 3 === 0 && rub(drawn[Math.max(0, i - 3)], p, 16));
      treeAt(near(mid.x, mid.y, Math.min(most, wide * 0.6)), 0.8, 0.25);
      settle();
      return;
    }
    const trunk = withKnots(cornersOf(drawn, Math.max(9, wide * 0.09)).slice(0, 7), s.phone ? 60 : 95);
    const arm = clamp(wide * 0.28, 20, s.phone ? 34 : 52);
    const lines = branchOut(trunk, arm, rng, (p) => (free(p.x, p.y) > 2 || (p.x > seam && toPeople(p.x, p.y) > 6)) && p.x > 6 && p.y > 6 && p.x < s.width - 6 && p.y < s.height - 30 && toBox(s.ink, p.x, p.y) > 5);
    start(trunk.map((p) => dot(p)));
    write(lines, 0.72, 0.12);
    keep({ x: mid.x, y: mid.y, r: Math.max(30, wide * 0.5 + arm * 0.7), lines, ends: lines.map(([, b]) => b) });
  };
  /** A place for a tree at a point, or as near to it as there is room: not on the title, not on him. */
  const near = (x: number, y: number, r = most): Home => {
    const under = trees.find((t) => Math.hypot(t.x - x, (t.y - y) / FLAT) < t.r * 0.8 && t.r < most * 1.3);
    if (under) {
      wipe(under);
      return { x: under.x, y: under.y, r: under.r };
    }
    const least = s.phone ? 22 : 34;
    const room = (px: number, py: number) => Math.min(free(px, py), px - 4, (py - 3) / FLAT, (s.height - lift - py) / FLAT, ...trees.map((t) => Math.hypot(t.x - px, (t.y - py) / FLAT) - t.r));
    if (room(x, y) >= least) return { x, y, r: Math.min(r, room(x, y)) };
    for (let far = 10; far < s.width; far += 14) {
      const found = Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2).map((a) => ({ x: x + Math.cos(a) * far, y: y + Math.sin(a) * far })).find((p) => room(p.x, p.y) >= least);
      if (found) return { ...found, r: Math.min(r, room(found.x, found.y)) };
    }
    const old = trees[0] ?? homes[0] ?? { x: 60, y: 60, r: least };
    if (trees[0]) wipe(trees[0]);
    return { x: old.x, y: old.y, r: old.r };
  };
  const dustFrom = (x: number, y: number, n: number) => bits.throw({ kind: "crumb", n, x, y, wide: 2, size: [0.35, 1.1], speed: 16, angle: Math.PI / 2, spread: 1.2, color: [0.8, 0.87, 0.9], life: 1 });

  // As the page opens some of it stands there already.
  homes.slice(0, s.phone ? 1 : 3).forEach((h, i) => i !== 1 && treeAt(h, 1));
  for (const pen of pens) for (const st of pen.strokes) for (let i = 1; i < st.points.length; i++) marks.push([st.points[i - 1].x, st.points[i - 1].y, st.points[i].x, st.points[i].y, st.r, st.hard, st.hard, 0]);
  pens = [];

  const run = (pen: Pen, dt: number) => {
    let left = dt;
    while (left > 0 && pen.at < pen.strokes.length) {
      const st = pen.strokes[pen.at];
      if (pen.wait > 0) {
        const w = Math.min(pen.wait, left);
        pen.wait -= w;
        left -= w;
        continue;
      }
      // Slow where it is set down and where it ends.
      const k = pen.far / Math.max(1, st.long);
      const pace = st.speed * (0.45 + 2.2 * k * (1 - k));
      const to = Math.min(st.long, pen.far + Math.max(pace * left, 0.4));
      left -= Math.max((to - pen.far) / pace, 0.0005);
      let done = 0;
      for (let i = 1; i < st.points.length; i++) {
        const [a, b] = [st.points[i - 1], st.points[i]];
        const l = Math.hypot(b.x - a.x, b.y - a.y) || 0.01;
        const [f, t] = [clamp((pen.far - done) / l, 0, 1), clamp((to - done) / l, 0, 1)];
        if (t > f) marks.push([a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, st.r, st.hard * (0.82 + 0.2 * Math.sin(done * 0.13 + st.long)), st.hard, 0]);
        done += l;
      }
      pen.far = to;
      if (rng() < 0.35) {
        const p = st.points[Math.min(st.points.length - 1, Math.round((to / Math.max(1, st.long)) * (st.points.length - 1)))];
        dustFrom(p.x, p.y, 1);
      }
      if (to >= st.long) {
        pen.at++;
        pen.far = 0;
        pen.wait = pen.strokes[pen.at]?.pause ?? 0;
      }
    }
  };

  return {
    take: () => {
      const all = marks;
      marks = [];
      return all;
    },
    stroke: ({ from, to, speed }) => {
      if (speed > (s.phone ? 700 : 950)) {
        const r = s.phone ? 24 : 34;
        rub(from, to, r);
        field.stroke(from.x, from.y, to.x, to.y, r * 0.86, 8);
        path = [];
        const [a, b] = [from, to];
        const near_ = (p: Point) => {
          const l = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1;
          const t = clamp(((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l, 0, 1);
          return Math.hypot(p.x - a.x - (b.x - a.x) * t, p.y - a.y - (b.y - a.y) * t) < r;
        };
        // A tree that was hit in its middle is no tree any more.
        for (const t of trees) if (!t.gone && (near_(t) || t.lines.some(([p, q]) => near_({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 })))) {
          t.gone = true;
          time.after(0.55, () => wipe(t));
        }
        dustFrom(to.x, to.y, 3);
        if (now() > turn) {
          turn = now() + 1.5;
          settle();
        }
        return;
      }
      if (!path.length) path.push(from);
      marks.push([from.x, from.y, to.x, to.y, thick * 1.08, 0.95, 0.95, 0]);
      const last = path[path.length - 1];
      if (Math.hypot(to.x - last.x, to.y - last.y) > 3) path.push(to);
      pathAt = now();
      if (rng() < 0.5) dustFrom(to.x, to.y, 1);
    },
    click: (go, x, y) => {
      if (now() < busyTill) {
        dustFrom(x, y, 8);
        return;
      }
      if (go === 3) return finale();
      const h = near(x, y);
      dustFrom(h.x, h.y, 10);
      const done = treeAt(h, 0.62);
      if (go === 2) emptyHomes().slice(0, 2).forEach((o, i) => treeAt(o, 0.8, done * 0.4 + 0.3 * i));
    },
    alone: (times) => {
      const rooms = emptyHomes();
      // Where all is full the oldest is wiped first.
      if (!rooms.length && trees[0]) {
        const old = trees[0];
        wipe(old);
        settle();
        time.after(0.8, () => treeAt({ x: old.x, y: old.y, r: old.r }, 0.25));
        return;
      }
      if (rooms[0]) {
        // The first time two of them: the second one is easier.
        const done = treeAt(rooms[0], 0.25);
        if (times === 1 && rooms[1]) treeAt(rooms[1], 0.55, done + 0.5);
      }
    },
    step: (dt) => {
      if (path.length && now() - pathAt > 0.32) takeUp();
      for (const pen of pens) run(pen, dt);
      pens = pens.filter((p) => p.at < p.strokes.length);
      return pens.length > 0 || path.length > 0 || marks.length > 0;
    },
    values: () => ({ uShine: shine.now }),
  };
}

export const TREE_PROOF: OwnSurfaceSpec<BoardPlay> = {
  id: "tree-proof", picture: "75Tp2OStQGmuX99LAlhD1TheAe6",
  people: [
    [0.2385, 1.02], [0.2385, 0.86], [0.237, 0.8], [0.231, 0.755], [0.2215, 0.7], [0.219, 0.62], [0.2185, 0.54], [0.2225, 0.49], [0.232, 0.46], [0.245, 0.435], [0.257, 0.412], [0.266, 0.388], [0.276, 0.362], [0.287, 0.35],
    [0.2865, 0.325], [0.2805, 0.29], [0.2745, 0.25], [0.276, 0.215], [0.284, 0.187], [0.299, 0.158], [0.318, 0.143], [0.336, 0.141], [0.36, 0.158], [0.385, 0.178], [0.4, 0.198], [0.405, 0.222], [0.402, 0.25], [0.393, 0.278],
    [0.392, 0.33], [0.38, 0.35], [0.378, 0.375], [0.372, 0.396], [0.348, 0.396], [0.36, 0.42], [0.38, 0.452], [0.4, 0.48], [0.425, 0.515], [0.44, 0.545], [0.46, 0.545], [0.461, 0.42], [0.463, 0.388], [0.475, 0.372], [0.488, 0.388],
    [0.501, 0.42], [0.499, 0.45], [0.493, 0.5], [0.494, 0.545], [0.499, 0.58], [0.5, 0.66], [0.48, 0.7], [0.405, 0.712], [0.406, 0.8], [0.414, 0.83], [0.42, 1.02],
  ],
  aside: [0.2, -10],
  material: MATERIAL,
  uniforms: { uShine: "float" },
  samplers: ["uChalk"],
  passes: [[CHALK_VERTEX, CHALK_FRAGMENT]],
  cover: 0.237, heal: 7, rim: 0, alone: [0.3, 21, 32],
  play, paint: chalkPainter,
  clickAt: (s) => ({ x: s.ink.left + s.ink.width + 70, y: s.ink.top + s.ink.height * 0.45 }),
};
