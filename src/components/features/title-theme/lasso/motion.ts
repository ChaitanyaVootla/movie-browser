/** The lasso: tied to the last letter, its other end held somewhere above the frame, the rest of it coiled at the knot. Pure, px and seconds. */
import { clamp, createRope, lerp, ropeSpeed, smoothstep, stepRope, type Point, type RopeNode } from "../kit";

const STEP = 1 / 60;
export interface Line {
  nodes: RopeNode[];
  /** The short end that hangs from the hitch. */
  tail: RopeNode[];
  /** Segment length when slack and when pulled straight. */
  loose: number;
  tight: number;
  tailSegment: number;
  /** Seconds since the pull began; Infinity = no pull. */
  pull: number;
  /** Seconds since the gust began. */
  gust: number;
  gustForce: number;
  left: number;
}
/** The pull: slack goes, the rope stands straight, then it is let go. */
export const PULL = { taut: 0.2, hold: 1.25, end: 2 };
/** When the light starts from the letter and when it leaves at the top. */
export const GLINT = { from: 0.24, to: 1.1 };

export function createLine(tie: Point, held: Point, slack: number, tailLength: number): Line {
  const chord = Math.hypot(held.x - tie.x, held.y - tie.y);
  const n = clamp(Math.round((chord * (1 + slack)) / 18), 10, 30);
  const nodes = createRope(tie.x, tie.y, held.x, held.y, n);
  nodes[0].pin = nodes[n].pin = true;
  const tail = createRope(tie.x, tie.y, tie.x - 2, tie.y + tailLength, 4);
  tail[0].pin = true;
  const line: Line = { nodes, tail, loose: (chord * (1 + slack)) / n, tight: (chord * 0.9985) / n, tailSegment: tailLength / 4, pull: Infinity, gust: Infinity, gustForce: 0, left: 0 };
  // It has been hanging there for a while.
  for (let i = 0; i < 600; i++) step(line, 5);
  return line;
}

export function slackAt(t: number): number {
  if (t < PULL.taut) return 1 - (t / PULL.taut) ** 1.7;
  return t < PULL.hold ? 0 : smoothstep(PULL.hold, PULL.end, t);
}
export function pullTaut(l: Line): boolean {
  if (l.pull < PULL.end) return false;
  l.pull = 0;
  return true;
}
export function gust(l: Line, force: number): void {
  l.gust = 0;
  l.gustForce = force;
}
/** A hand at `p` drags what is within `reach`. */
export function drag(l: Line, p: Point, reach: number, strength: number): boolean {
  let touched = false;
  for (const rope of [l.nodes, l.tail])
    for (const n of rope) {
      const d = Math.hypot(n.x - p.x, n.y - p.y);
      if (n.pin || d > reach) continue;
      const k = strength * (1 - d / reach) ** 0.5;
      n.x += (p.x - n.x) * k;
      n.y += (p.y - n.y) * k;
      touched = true;
    }
  return touched;
}
/** A knock to the whole rope, px/s. */
export function knock(l: Line, vx: number, vy: number): void {
  for (const rope of [l.nodes, l.tail])
    rope.forEach((n, i) => {
      if (n.pin) return;
      const k = Math.sin((i / rope.length) * Math.PI) * STEP;
      n.px -= vx * k;
      n.py -= vy * k;
    });
}

function step(l: Line, drag: number): void {
  l.pull += STEP;
  l.gust += STEP;
  const taut = 1 - slackAt(l.pull);
  const blow = l.gust < 1.5 ? Math.sin((l.gust / 1.5) * Math.PI) ** 2 * l.gustForce * STEP * STEP : 0;
  if (blow) for (const rope of [l.nodes, l.tail]) rope.forEach((n, i) => (n.pin ? 0 : (n.x += blow * (0.7 + 0.3 * Math.sin(i * 0.5 + l.gust * 5)))));
  stepRope(l.nodes, STEP, { segment: lerp(l.loose, l.tight, taut), gravity: 1500, drag: lerp(drag, 5, taut), iterations: 9, bend: 0.3 });
  if (l.pull < PULL.end) lead(l, 1 - taut);
  stepRope(l.tail, STEP, { segment: l.tailSegment, gravity: 1500, drag: drag * 1.3, iterations: 4, bend: 0.6 });
}
/**
 * Links alone never pull a rope quite straight, and crumple when they are let out again. So the pull
 * leads it: straight (humming like a string), then down through one even sag until gravity has it.
 */
function lead(l: Line, slack: number): void {
  const n = l.nodes.length - 1;
  const [a, b] = [l.nodes[0], l.nodes[n]];
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const len = Math.hypot(dx, dy) || 1;
  const letGo = l.pull > PULL.hold;
  const t = Math.max(0, l.pull - PULL.taut);
  const hum = t > 0 ? 13 * Math.exp(-t * 5.5) * Math.sin(t * 2 * Math.PI * 9) : 0;
  const k = letGo ? 0.4 * (1 - smoothstep(0.6, 1, slack)) : (1 - slack) ** 3 * 0.5;
  if (k <= 0) return;
  const even = letGo ? evenSag(len, lerp(l.tight, l.loose, slack) * n, n) : null;
  for (let i = 1; i < n; i++) {
    const u = even ? even[i].u : i / n;
    const off = even ? even[i].off : hum * (Math.sin(Math.PI * u) + 0.35 * Math.sin(2 * Math.PI * u));
    const node = l.nodes[i];
    node.x += (a.x + dx * u - (dy / len) * off - node.x) * k;
    node.y += (a.y + dy * u + (dx / len) * off - node.y) * k;
  }
}
/** `n` equal lengths along a sagging rope of `length` over a span: share of the span and distance from it. */
export function evenSag(span: number, length: number, n: number): { u: number; off: number }[] {
  const shape = (u: number) => 4 * u * (1 - u) * (1.35 - 0.7 * u);
  const fine = 48;
  const along = new Float64Array(fine + 1);
  let sag = span * Math.sqrt(0.375 * Math.max(0, length / span - 1));
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 1; i <= fine; i++) {
      const rise = (shape(i / fine) - shape((i - 1) / fine)) * sag;
      along[i] = along[i - 1] + Math.sqrt((span / fine) ** 2 + rise * rise);
    }
    const got = along[fine] - span;
    if (got < 1e-3 || pass === 2) break;
    sag *= Math.sqrt(Math.max(0, length - span) / got);
  }
  let j = 1;
  return Array.from({ length: n + 1 }, (_, i) => {
    const s = (along[fine] * i) / n;
    while (j < fine && along[j] < s) j++;
    const u = (j - 1 + (s - along[j - 1]) / (along[j] - along[j - 1])) / fine;
    return { u, off: shape(u) * sag };
  });
}
/** Runs the rope for `dt`. True while it moves enough to see. */
export function stepLine(l: Line, dt: number): boolean {
  l.left = Math.min(l.left + dt, 0.07);
  while (l.left >= STEP) {
    step(l, 1.9);
    l.left -= STEP;
  }
  return l.pull < PULL.end + 0.2 || l.gust < 1.5 || ropeSpeed(l.nodes, STEP) > 1.6 || ropeSpeed(l.tail, STEP) > 1.6;
}

/** Points every `gap` px along the rope with the direction there; `s` = px from the start. */
export interface Slice extends Point {
  angle: number;
  s: number;
}
export function slices(rope: readonly RopeNode[], gap: number): Slice[] {
  const out: Slice[] = [];
  let [s, next] = [0, 0];
  let { x, y } = rope[0];
  const n = rope.length;
  for (let i = 0; i < n - 1; i++) {
    const a = rope[i ? i - 1 : 0];
    const b = rope[i];
    const c = rope[i + 1];
    const d = rope[i + 2 < n ? i + 2 : n - 1];
    for (let j = 1; j <= 5; j++) {
      const qx = spline(a.x, b.x, c.x, d.x, j / 5);
      const qy = spline(a.y, b.y, c.y, d.y, j / 5);
      const [dx, dy] = [qx - x, qy - y];
      const len = Math.sqrt(dx * dx + dy * dy);
      if (len > 0) {
        const angle = Math.atan2(dy, dx);
        for (; next <= s + len; next += gap) {
          const k = (next - s) / len;
          out.push({ x: x + dx * k, y: y + dy * k, angle, s: next });
        }
        s += len;
      }
      x = qx;
      y = qy;
    }
  }
  return out;
}
const spline = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);

/** The rest of the lasso, coiled and hung from the knot: a few loose turns that all pass under it. */
export interface CoilShape {
  /** Where it hangs. */
  top: Point;
  width: number;
  height: number;
  turns: number;
}
/** The turns from the back one to the front one, as slices `gap` px apart. No two are alike. */
export function coilTurns(c: CoilShape, gap: number): Slice[][] {
  return Array.from({ length: c.turns }, (_, k) => {
    const [w, h] = [(c.width / 2) * [1, 0.82, 0.93, 0.74][k % 4], c.height * [0.9, 1, 0.8, 0.94][k % 4]];
    const lean = [0.22, 0.04, 0.14, 0.27][k % 4];
    const nodes: RopeNode[] = [];
    for (let i = 0; i <= 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      // Narrow where it is tied, round below.
      const y = ((1 - Math.cos(a)) / 2) ** 0.92 * h;
      const x = Math.sin(a) * w * (0.62 + 0.38 * (y / h)) + lean * y;
      nodes.push({ x: c.top.x + x, y: c.top.y + y, px: 0, py: 0, pin: false });
    }
    return slices(nodes, gap).map((p) => ({ ...p, s: p.s + k * 37 }));
  });
}

/** Gold dust the cord sheds when the light runs through it. */
export interface Mote extends Point {
  vx: number;
  vy: number;
  t: number;
  life: number;
  r: number;
  flicker: number;
}
export function shed(rope: readonly RopeNode[], count: number, rng: () => number): Mote[] {
  return Array.from({ length: count }, (_, i) => {
    const u = (i + rng()) / count;
    const n = rope[1 + Math.floor(u * (rope.length - 2))];
    // Each comes loose as the light passes it.
    return { x: n.x, y: n.y, vx: (rng() - 0.5) * 46, vy: -8 - rng() * 30, t: -lerp(GLINT.from, GLINT.to, u) + PULL.taut, life: 0.8 + rng() * 1.1, r: 0.9 + rng() * 1.1, flicker: 14 + rng() * 22 };
  });
}
export function stepMotes(motes: Mote[], dt: number): Mote[] {
  for (const m of motes) {
    m.t += dt;
    if (m.t < 0) continue;
    m.vx += (9 - m.vx) * dt * 1.4;
    m.vy += (10 - m.vy) * dt * 1.1;
    m.x += (m.vx + 7 * Math.sin(m.t * 5 + m.flicker)) * dt;
    m.y += m.vy * dt;
  }
  return motes.filter((m) => m.t < m.life);
}
