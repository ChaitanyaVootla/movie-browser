/** The iron itself: the chain bound to the title, the hand on it, the break, the loose pieces, and the next chain. Pure (no DOM). */
import { clamp, smoothstep, stepSpring, type Rng, type Spring } from "../kit";
import { carried, type Body, type Pull } from "./bodies";
import { scatter } from "./break";
import { barOf, pathAt, type Layout } from "./layout";
import { BOW, PITCH } from "./meshes";
import { face, node, rollPieces, speedOf, stepRope, STEP, type Node, type Piece, type Rope, type World } from "./rope";
import { atDepth, crestY, crestZ, groundDepth, groundLine, groundY, onScreen, scaleAt, type V } from "./view";

export interface IronEvents {
  /** Rust and snow fall off a link: `hard` 0..1, `snow` how much lay there. */
  shed: (at: V, v: V, hard: number, snow: number) => void;
  /** Iron meets the ground. */
  knock: (at: V, speed: number) => void;
  /** A link gave way here. */
  snapped: (at: V, dir: { x: number; y: number }) => void;
  /** The new chain is tight. */
  tight: () => void;
}
export interface Hold {
  rope: Rope;
  index: number;
  /** The hand, layer px, and its speed. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: number;
}
export interface Iron {
  /** Whole and bound to the title; null once broken. */
  readonly chain: Rope | null;
  readonly loose: Rope[];
  readonly pull: Pull;
  readonly held: Hold | null;
  readonly feeding: boolean;
  /** How far the stake leans, rad, to the side and towards us. */
  readonly lean: readonly [Spring, Spring];
  grab: (rope: Rope, index: number, x: number, y: number) => void;
  drag: (x: number, y: number, vx: number, vy: number) => void;
  release: () => void;
  snap: (piece: number, dir: { x: number; y: number }) => void;
  /** A kick at one loose piece. */
  kick: (rope: Rope, index: number, vx: number, vy: number) => void;
  /** The wind on hanging iron, px/s^2. */
  wind: number;
  /** A jerk along the chain, 0..1 (it tugs by itself). */
  tug: number;
  /** Loose iron sinks into the grass, then a new chain is drawn up. */
  renew: () => void;
  /** Steps everything. Returns true while iron moves. */
  step: (dt: number, clock: number) => boolean;
}

const newPiece = (rng: Rng, shackle: boolean, length: number, snow: number): Piece => ({ shackle, length, nx: 0, ny: 0, nz: 1, roll: 0, open: 0, heat: 0, snow, seed: rng() });

export function createIron(l: Layout, bodies: readonly Body[], rng: Rng, strength: number, on: IronEvents): Iron {
  const { view, link } = l;
  const pitch = link * PITCH;
  const scale = link / 47;
  const exit = l.stops.length - 1;
  const last = exit + l.free;
  const need = link * 2.3 * strength;
  const world: World = { gravity: 4.8 * view.still[3], drag: 0.35, passes: 26, ground: (_x, z) => groundY(view, z), bar: barOf(l), back: crestZ(view) + 2, wind: () => 0 };
  /** For an end that still hangs somewhere: its links rub, so it soon lies still. */
  const slack: World = { ...world, drag: 2.2 };
  const lean: [Spring, Spring] = [
    { x: 0, v: 0 },
    { x: 0, v: 0 },
  ];
  const men = { left: view.still[0] + view.men[0] * view.still[2] - link * 0.55, floor: crestY(view) + link * 0.3 };
  const slip: Spring = { x: 0, v: 0 };
  const pull: Pull = { strain: 0, x: l.side, y: 0.3, at: 0 };
  let chain: Rope | null = null;
  let loose: Rope[] = [];
  let held: Hold | null = null;
  let feed = -1;
  let sink = -1;
  let spare = 0;
  let weak = -1;
  let clock = 0;
  let breaks = 0;
  let felled = false;
  const sky = l.hold === "sky";

  /** The stake turned by its lean, round its foot. */
  const onStake = (p: V): V => {
    if (sky) return p;
    const [dx, dy, dz] = [p.x - l.foot.x, p.y - l.foot.y, p.z - l.foot.z];
    const [c, s] = [Math.cos(lean[0].x), Math.sin(lean[0].x)];
    const [c2, s2] = [Math.cos(lean[1].x), Math.sin(lean[1].x)];
    const y1 = dx * s + dy * c;
    return { x: l.foot.x + dx * c - dy * s, y: l.foot.y + y1 * c2 + dz * s2, z: l.foot.z - y1 * s2 + dz * c2 };
  };
  const letterAt = (x: number): Body | null => {
    let best: Body | null = null;
    let d = Infinity;
    for (const b of bodies) {
      if (b.rest.order < 0) continue;
      const r = b.rest.rect;
      const off = Math.max(r.left - x, x - r.left - r.width, 0);
      if (off < d) [best, d] = [b, off];
    }
    return best;
  };
  const wovenAt = (s: number): V => {
    const p = pathAt(l.path, s);
    const b = letterAt(p.x);
    return b ? carried(b, p) : p;
  };

  const build = (): Rope => {
    const nodes: Node[] = l.stops.map((s) => {
      const p = pathAt(l.path, s);
      return { ...node(p.x, p.y, p.z), pin: true };
    });
    const a = nodes[exit];
    for (let i = 1; i <= l.free; i++) {
      const t = i / l.free;
      nodes.push(node(a.x + (l.ring.x - a.x) * t, a.y + (l.ring.y - a.y) * t + Math.sin(Math.PI * t) * link * 0.9, a.z + (l.ring.z - a.z) * t));
    }
    nodes[last].pin = true;
    const pieces = Array.from({ length: last }, (_, i) => newPiece(rng, i === 0, i === 0 ? l.shackle * (BOW.length - 0.02) : pitch, 0.35 + 0.45 * rng()));
    const rope: Rope = { nodes, pieces, loose: false, still: 0, shown: 1 };
    for (let k = 0; k < 360; k++) stepRope(rope, { ...world, drag: 2.5 });
    for (const n of nodes) [n.px, n.py, n.pz] = [n.x, n.y, n.z];
    for (let k = 0; k < 90; k++) rollPieces(rope, 1 / 60, face);
    return rope;
  };
  chain = build();

  /** The point nearest to `to` that both ends of the chain still allow. */
  const within = (rope: Rope, g: number, to: V): V => {
    const p = { ...to };
    const ends: [Node, number][] = [];
    if (rope === chain) ends.push([rope.nodes[exit], (g - exit) * pitch]);
    const end = rope.nodes[rope.nodes.length - 1];
    if (end.pin) ends.push([end, (rope.nodes.length - 1 - g) * pitch]);
    for (let k = 0; k < 6; k++)
      for (const [e, reach] of ends) {
        const d = Math.hypot(p.x - e.x, p.y - e.y, p.z - e.z);
        const r = reach * 0.997;
        if (d > r) {
          p.x = e.x + ((p.x - e.x) * r) / d;
          p.y = e.y + ((p.y - e.y) * r) / d;
          p.z = e.z + ((p.z - e.z) * r) / d;
        }
      }
    return p;
  };

  const breakChain = (piece: number, dir: { x: number; y: number }) => {
    if (!chain) return;
    const rope = chain;
    const b = clamp(piece, 1, last - 1);
    chain = null;
    feed = -1;
    for (const n of rope.nodes) if (n !== rope.nodes[last]) n.pin = false;
    rope.pieces[b].open = 1;
    rope.pieces[b].heat = 1.5;
    const [m, n] = [rope.nodes[b], rope.nodes[b + 1]];
    const at = { x: (m.x + n.x) / 2, y: (m.y + n.y) / 2, z: (m.z + n.z) / 2 };
    const inHand = held && held.rope === rope ? held.index : -1;
    const parts = scatter({ rope, at: b, exit, inHand, dir, l, rng, gravity: world.gravity });
    loose.push(...parts.map((p) => p.rope));
    const mine = parts.find((p) => inHand >= p.from && inHand < p.from + p.rope.nodes.length && p.held);
    held = held && mine ? { ...held, rope: mine.rope, index: inHand - mine.from } : null;
    pull.strain = 0;
    slip.x = slip.v = 0;
    lean[0].v += 5 * l.side;
    // Every second time the stake goes over with it.
    felled = ++breaks % 2 === 0 && !sky;
    on.snapped(at, dir);
  };

  /** Puts the bound nodes where the letters, the stake and the hand have them. */
  const bind = (rope: Rope, share: number, q: number) => {
    const to = (n: Node, p: V) => {
      n.x += (p.x - n.x) * share;
      n.y += (p.y - n.y) * share;
      n.z += (p.z - n.z) * share;
    };
    const S = l.stops[exit];
    for (let i = 0; i <= exit; i++) {
      const s = l.stops[i] + q;
      const n = rope.nodes[i];
      if (s <= S + 0.01) {
        n.pin = true;
        const p = wovenAt(s + (i === 0 ? 0 : slip.x));
        if (held && held.rope === rope && q === 0 && held.index <= exit) {
          // A woven link gives a little towards the hand, its neighbours half of that.
          const near = Math.abs(i - held.index);
          if (near < 3) {
            const at = onScreen(view, p);
            const [dx, dy] = [held.x - at.x, held.y - at.y];
            const d = Math.hypot(dx, dy) || 1;
            const give = link * 0.34 * (1 - Math.exp(-d / link)) * (near === 0 ? 1 : near === 1 ? 0.5 : 0.18);
            p.x += (dx / d) * give;
            p.y += (dy / d) * give;
            p.z += give * 0.8;
          }
        }
        n.clear = false;
        to(n, p);
      } else if (i === 0) {
        // The head of a new chain climbs from the grass to the title.
        n.pin = true;
        const t = clamp((s - S) / climb, 0, 1);
        const [a, g] = [wovenAt(S), pile];
        const c = { x: (a.x * 0.45 + g.x * 0.55), y: sky ? a.y * 0.5 : Math.min(a.y, g.y) - link * 1.9, z: a.z + link * 0.8 };
        const u = 1 - t;
        to(n, { x: a.x * u * u + 2 * c.x * u * t + g.x * t * t, y: a.y * u * u + 2 * c.y * u * t + g.y * t * t, z: a.z * u * u + 2 * c.z * u * t + g.z * t * t });
      } else n.pin = !(n.clear = true);
    }
    if (rope.nodes[last].pin) to(rope.nodes[last], onStake(l.ring));
  };
  const pileX = l.ring.x - l.side * pitch * l.free * 0.42;
  const pile: V = sky ? { x: l.ring.x + link * 1.5, y: -link * 1.2, z: l.ring.z + 30 * scale } : { x: pileX, y: groundY(view, l.ring.z + 30 * scale), z: l.ring.z + 30 * scale };
  const climb = l.free * pitch * 0.9;

  /** What the hand does to the iron this frame. */
  const hand = (dt: number) => {
    let want = 0;
    if (held) {
      const { rope, index } = held;
      const n = rope.nodes[index];
      if (rope === chain && index <= exit) {
        const at = onScreen(view, pathAt(l.path, l.stops[index]));
        const [dx, dy] = [held.x - at.x, held.y - at.y];
        const d = Math.hypot(dx, dy);
        want = Math.max(0, d - link * 0.5) / need;
        pull.x = dx / (d || 1);
        pull.y = dy / (d || 1);
        pull.at = letterAt(n.x)?.rest.order ?? 0;
        weak = clamp(index, 1, last - 2);
      } else {
        const bound = rope === chain || rope.nodes[rope.nodes.length - 1].pin;
        // Over the ground the hand draws loose iron along it, nearer to us the lower it goes.
        const low = rope === chain ? -Infinity : Math.min(groundDepth(view, held.y + link * 0.25), l.near);
        held.z += (Math.max(bound ? Math.min(n.z + link * 0.5, 0) : link * 0.9, low) - held.z) * Math.min(1, dt * 9);
        if (rope !== chain && held.y > groundLine(view, l.near)) for (const m of rope.nodes) m.clear = false;
        const raw = atDepth(view, held.x, held.y, held.z);
        const p = bound ? within(rope, index, raw) : raw;
        const k = 1 - Math.exp(-dt * (rope === chain ? 26 : 34));
        n.pin = true;
        [n.x, n.y, n.z] = [n.x + (p.x - n.x) * k, n.y + (p.y - n.y) * k, n.z + (p.z - n.z) * k];
        const over = Math.hypot(raw.x - p.x, raw.y - p.y);
        want = over / need;
        if (rope === chain) {
          const a = rope.nodes[exit];
          const e = rope.nodes[last];
          const da = Math.hypot(n.x - a.x, n.y - a.y, n.z - a.z);
          const de = Math.hypot(n.x - e.x, n.y - e.y, n.z - e.z);
          pull.x = (n.x - a.x) / (da || 1);
          pull.y = (n.y - a.y) / (da || 1);
          pull.at = 0;
          const left = da / ((index - exit) * pitch);
          const right = de / ((last - index) * pitch);
          weak = left > right ? Math.max(exit, index - 2) : Math.min(last - 2, index + 1);
        } else if (bound && want > 1 && !sky) {
          // The torn end comes off the stake too.
          const end = rope.nodes[rope.nodes.length - 1];
          end.pin = false;
          on.shed(end, { x: 0, y: -200 * scale, z: 200 * scale }, 1, 0.4);
          lean[0].v += 4 * l.side;
        }
      }
    } else if (tugged > 0 && chain) want = tugged;
    const bound = held ? held.rope === chain : chain !== null;
    const target = bound ? Math.min(want, 1.05) : 0;
    pull.strain += (target - pull.strain) * (1 - Math.exp(-dt * (target > pull.strain ? 20 : 11)));
    if (chain) {
      const w = chain.pieces[weak];
      if (w && held) {
        w.open = 0.44 * pull.strain * pull.strain;
        w.heat = Math.max(0, pull.strain - 0.5) * 0.9;
      }
      chain.pieces.forEach((p, i) => {
        if (i === weak && held) return;
        p.open *= Math.exp(-dt * 9);
        p.heat *= Math.exp(-dt * 4);
      });
      const speed = held ? Math.hypot(held.vx, held.vy) : 0;
      const out = held ? held.vx * pull.x + held.vy * pull.y : 0;
      if (held && (want >= 1 || (want > 0.3 && out > 1400 * scale && speed > 1700 * scale))) breakChain(weak, { x: pull.x, y: pull.y });
    }
  };

  let tugged = 0;
  const self: Iron = {
    get chain() {
      return chain;
    },
    get loose() {
      return loose;
    },
    pull,
    get held() {
      return held;
    },
    get feeding() {
      return feed >= 0 || sink >= 0;
    },
    lean,
    wind: 0,
    get tug() {
      return tugged;
    },
    set tug(v) {
      tugged = v;
    },
    grab(rope, index, x, y) {
      if (feed >= 0 && rope === chain) return;
      const n = rope.nodes[index];
      held = { rope, index: rope === chain ? clamp(index, 1, last - 1) : Math.min(index, rope.nodes.length - (rope.nodes[rope.nodes.length - 1].pin ? 2 : 1)), x, y, vx: 0, vy: 0, z: n.z };
      rope.still = 0;
      tugged = 0;
    },
    drag(x, y, vx, vy) {
      if (held) Object.assign(held, { x, y, vx, vy });
    },
    release() {
      if (!held) return;
      const { rope, index, vx, vy } = held;
      held = null;
      const free = rope !== chain || index > exit;
      if (!free) return;
      const n = rope.nodes[index];
      n.pin = false;
      if (rope === chain) return;
      // The throw: up on the screen is also away into the field.
      const cap = 2600 * scale;
      const k = Math.min(1, cap / (Math.hypot(vx, vy) || 1)) * 0.9;
      // Let go over the words: it leaps back up into the field.
      const under = onScreen(view, n).y - groundLine(view, l.near);
      const leap = under > 0 ? Math.sqrt(2 * world.gravity * (under + link * 2.5)) : 0;
      for (const m of rope.nodes) {
        if (m.pin) continue;
        const share = m === n ? 1 : 0.8;
        m.px = m.x - vx * k * share * STEP;
        m.py = m.y - (leap ? Math.min(-leap, vy * k) : vy * k * share) * STEP;
        m.pz = m.z + (0.22 * Math.hypot(vx, vy) * k + 120 * scale) * STEP;
      }
    },
    snap: breakChain,
    kick(rope, index, vx, vy) {
      rope.still = 0;
      rope.nodes.forEach((n, i) => {
        if (n.pin) return;
        const k = Math.exp(-Math.abs(i - index) * 0.5);
        n.px = n.x - vx * k * STEP;
        n.py = n.y - vy * k * STEP;
        n.pz = n.z - (rng() - 0.35) * 420 * scale * k * STEP;
      });
      rope.pieces.forEach((p) => (p.roll += (rng() - 0.5) * 26));
    },
    renew() {
      if (chain || sink >= 0 || held) return;
      sink = 0;
    },
    step(dt, now) {
      clock = now;
      let moving = false;
      world.wind = self.wind ? (x) => self.wind * (0.65 + 0.35 * Math.sin(x * 0.011 - clock * 0.0031)) : () => 0;
      if (sink >= 0) {
        moving = true;
        sink += dt;
        loose.forEach((r, i) => (r.shown = 1 - smoothstep(0.08 * (i % 6), 0.08 * (i % 6) + 0.8, sink)));
        if (sink > 1.3) {
          loose = [];
          sink = -1;
          chain = build();
          chain.nodes.forEach((n, i) => {
            const k = last - i;
            const g = { x: l.ring.x - l.side * (k % 7) * pitch * 0.4 - l.side * k * pitch * 0.12, z: l.ring.z + 14 * scale + (k % 5) * 9 * scale };
            Object.assign(n, node(g.x, sky ? l.ring.y - (k % 5) * pitch * 0.3 : groundY(view, g.z), g.z), { pin: i === 0 || i === last, clear: true });
          });
          Object.assign(chain.nodes[last], node(l.ring.x, l.ring.y, l.ring.z), { pin: true });
          chain.pieces.forEach((p) => (p.snow = 0.1));
          chain.shown = 0;
          feed = 0;
        }
      }
      let q = 0;
      if (feed >= 0 && chain) {
        moving = true;
        feed += dt;
        chain.shown = smoothstep(0, 0.35, feed);
        const t = clamp((feed - 0.1) / 1.75, 0, 1);
        // Slow out of the grass, fast through the letters, hard stop.
        q = (l.stops[exit] + climb) * (1 - Math.pow(t, 1.7));
        chain.loose = t < 1;
        if (t >= 1) {
          feed = -1;
          chain.loose = false;
          chain.shown = 1;
          for (const n of chain.nodes) if (!n.pin) n.py -= 620 * scale * STEP;
          on.tight();
        }
      }
      hand(dt);
      const s = pull.strain;
      stepSpring(slip, chain && held ? link * 0.24 * s : tugged * link * 0.22, dt, 7, 0.6);
      if (feed >= 0) felled = false;
      stepSpring(lean[0], felled ? l.side * 1.18 : chain ? -l.side * (0.012 + 0.17 * s) : 0, dt, felled ? 2.1 : 5.5, felled ? 0.55 : 0.32);
      stepSpring(lean[1], chain && s > 0 ? 0.1 * s : 0, dt, 5.5, 0.4);
      if (Math.abs(lean[0].v) + Math.abs(lean[1].v) + Math.abs(slip.v) > 0.03 || s > 0.004) moving = true;

      spare = Math.min(spare + dt, STEP * 5);
      const steps = Math.floor(spare / STEP);
      spare -= steps * STEP;
      if (chain) {
        for (let k = 0; k < steps; k++) {
          bind(chain, 1 / (steps - k), q);
          stepRope(chain, world);
        }
        if (dt > 0) rollPieces(chain, dt, face);
        const v = speedOf(chain);
        if (v > 3 * scale || self.wind !== 0) moving = true;
        if (v > 240 * scale) shedFrom(chain, dt, 45);
      }
      for (const r of loose) moving = stepLoose(r, steps, dt) || moving;
      loose = loose.filter((r) => !r.nodes.every((n) => n.z > view.eye[2] * 0.9 || (r.lens && n.y > view.height * 1.2) || n.x < -900 || n.x > view.width + 900));
      return moving || held !== null;
    },
  };

  const shedFrom = (rope: Rope, dt: number, often: number) => {
    const i = Math.floor(rng() * rope.pieces.length);
    const n = rope.nodes[i];
    const p = rope.pieces[i];
    if (rng() > dt * often) return;
    on.shed(n, { x: ((n.x - n.px) / STEP) * 0.4, y: ((n.y - n.py) / STEP) * 0.3, z: 40 }, 0.25, p.snow);
    p.snow *= 0.35;
  };

  const stepLoose = (r: Rope, steps: number, dt: number): boolean => {
    const mine = held !== null && held.rope === r;
    if (r.still > 0.3 && !mine) return r.shown < 1;
    r.rest = Math.max(0, (r.rest ?? 0) - dt);
    const at = { x: 0, y: 0, k: 1 };
    // The shackle is broader than a link and must clear the words as well.
    const wall = l.wall + link * (r.pieces.some((p) => p.shackle) ? (l.yard.low ? 0.85 : 0.45) : l.yard.low && r.nodes[r.nodes.length - 1].pin ? -0.65 : 0);
    for (let k = 0; k < steps; k++) {
      const end = r.nodes[r.nodes.length - 1];
      if (end.pin && !(mine && held && r.nodes[held.index] === end)) Object.assign(end, onStake(l.ring));
      const knock = stepRope(r, end.pin && (l.yard.low || r.nodes[0].down) ? slack : world);
      if (knock > 170 * scale && !r.rest) {
        r.rest = 0.11;
        const at = r.nodes.reduce((a, b) => (b.y > a.y ? b : a));
        on.knock(at, knock);
        r.pieces.forEach((p) => (p.roll += (rng() - 0.5) * Math.min(30, knock * 0.02)));
      }
      if (!mine && !r.lens && k === steps - 1)
        for (const n of r.nodes) {
          if (n.pin) continue;
          at.k = scaleAt(view, n.z);
          at.x = view.eye[0] + (n.x - view.eye[0]) * at.k;
          at.y = view.eye[1] + (n.y - view.eye[1]) * at.k;
          const under = at.y > l.text - (l.yard.low && !end.pin ? link * 2.4 : 0);
          const vx = n.x - n.px;
          // Still below the field and falling: up again, or it would drop through the words.
          if (!n.clear && n.y > n.py && n.y > groundY(view, n.z)) for (const m of r.nodes) m.py = m.y + Math.sqrt(2 * world.gravity * (at.y - men.floor + link * 3)) * STEP;
          if (under && at.x < wall && at.k < 3) n.px = n.x - Math.max(vx, Math.max(230 * scale, (wall - at.x) * (l.yard.low ? 7 : 2.4)) * STEP);
          // Nothing hangs or flies before the two men where there is room beside them; it may roll past at their feet.
          else if (!l.yard.low && at.k < 1.12 && at.y < men.floor && at.x > men.left && at.x < men.left + link * 2 && vx > 0) n.px = n.x + vx * 0.3;
          else if (at.x < 14 && vx < 0 && at.k < 2) n.px = n.x + vx * 0.4;
          else if (at.x > view.width - (l.yard.low ? link * 0.8 : 14) && vx > 0 && at.k < 2) n.px = n.x + vx * 0.4;
          if (n.down && n.z > l.near) n.pz = n.z + 90 * scale * STEP;
        }
    }
    rollPieces(r, dt, (i, tx, ty, tz) => {
      if (!(r.nodes[i].down && r.nodes[i + 1].down)) return null;
      // At rest a link lies propped in the tufts, not flat: its hole stays to be seen.
      const a = 0.3 + 0.5 * r.pieces[i].seed + (r.pieces.length > 1 ? (i % 2) * 0.75 : 0);
      const d = -tz * Math.cos(a) + ty * Math.sin(a);
      return { x: tx * d, y: -Math.sin(a) + ty * d, z: Math.cos(a) + tz * d, k: 260, c: 15 };
    });
    for (const p of r.pieces) p.heat *= Math.exp(-dt * 2.6);
    const v = speedOf(r);
    r.still = v < 16 * scale && !mine ? r.still + dt : 0;
    if (v > 300 * scale && !r.lens) shedFrom(r, dt, 5);
    return true;
  };
  return self;
}
