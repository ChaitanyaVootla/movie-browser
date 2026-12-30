/** Leaves in the air: what is solid to them, how they find a place, and how the pile takes them back. Pure. */
import { between, clamp, smoothstep, type Rect } from "../kit";
import { DEEP, fly, State, type Leaf } from "./flight";
import { covered, put, type Play } from "./pile";
import { halfAt, type Slot } from "./slots";
import { around, far, times, towards } from "./turn";

/** Where a leaf that comes down may lie: near, the deepest place first, letters' feet only from above. */
function choose(p: Play, leaf: Leaf): number {
  const s = p.l.s;
  const face = p.l.faces[0];
  let [best, cost] = [-1, 1e9];
  for (let i = 0; i < p.slots.length; i++) {
    if (p.who[i] >= 0) continue;
    const at = p.slots[i];
    if (at.kind === "hat" && p.hatUntil < 0) continue;
    let c = Math.abs(at.x - leaf.x - leaf.vx * 0.3) + at.layer * 75 * s;
    if (at.y < leaf.y + 12 * s) c += 260 * s + (leaf.y - at.y) * 2;
    // Not to the far side of the man in front.
    if ((at.x - face.x) * (leaf.x - face.x) < 0 && at.kind === "heap") c += 170 * s;
    // Nobody lies on an open place yet: fill from below.
    if (covered(p, i) > 0) c += 180 * s;
    // Nor to the other side of the text, where that leaves no way through.
    if (roofed(p, leaf.y, at.y)) c += 2000;
    if (c < cost) [best, cost] = [i, c];
  }
  return best;
}

function take(p: Play, leaf: Leaf): void {
  leaf.slot = choose(p, leaf);
  if (leaf.slot >= 0) p.who[leaf.slot] = p.leaves.indexOf(leaf);
}

/** Keeps a flying leaf off the text and the faces: they are solid to it. Returns the line of text it lies on. */
export function solid(p: Play, leaf: Leaf, dt: number): Rect | null {
  const { l } = p;
  let on: Rect | null = null;
  let r = halfAt(l.s, leaf.d) * leaf.size * 0.86;
  const { x, y } = leaf;
  const byText = l.rows.some((b) => y + r > b.top && y < b.top + b.height + r && x < b.left + b.width + r);
  const byFace = l.faces.some((f) => Math.abs(x - f.x) < f.rx + r && Math.abs(y - f.y) < f.ry + r);
  if (!byText && !byFace) return null;
  // Close to its place, which is clear of everything, it may slip in between.
  const at = p.slots[leaf.slot];
  if (at) r *= clamp(far(at.x - x, at.y - y) / (130 * l.s), 0.3, 1);
  if (byText) {
    for (const b of l.rows) {
      const toTop = leaf.y + r - b.top;
      const toRight = b.left + b.width + r - leaf.x;
      const toFoot = b.top + b.height + r - leaf.y;
      if (toTop <= 0 || toRight <= 0 || toFoot <= 0) continue;
      if (toFoot < toTop && toFoot < toRight + 40) {
        // From below it is a ceiling.
        leaf.y += toFoot;
        leaf.vy = Math.max(leaf.vy, 20 * l.s);
        continue;
      }
      if (toTop < toRight + 40) {
        leaf.y -= toTop;
        leaf.vy = Math.min(leaf.vy, 0);
        on = b;
        if (!at || at.x > leaf.x) leaf.vx += 1500 * l.s * dt;
      } else {
        leaf.x += toRight;
        leaf.vx = Math.max(leaf.vx, 30);
      }
    }
  }
  if (byFace) {
    for (const f of l.faces) {
      const dx = (leaf.x - f.x) / (f.rx + r);
      const dy = (leaf.y - f.y) / (f.ry + r);
      const e = far(dx, dy);
      if (e >= 1) continue;
      const k = 1 / Math.max(e, 0.2);
      leaf.x = f.x + dx * k * (f.rx + r);
      leaf.y = f.y + dy * k * (f.ry + r);
      leaf.vx += dx * 7000 * dt;
      if (dx > 0 === leaf.vx < 0) leaf.vx *= Math.exp(-42 * dt);
    }
  }
  return on;
}

/** No way from the height `from` to the height `to`: the text goes as far as his face. */
const roofed = (p: Play, from: number, to: number): boolean => p.l.roof > 0 && from < p.l.roof !== to < p.l.roof;

/** A leaf that cannot reach its place by falling leaves the picture: the way it goes, or 0. */
function lost(p: Play, leaf: Leaf, at: Slot): number {
  const { l } = p;
  const face = l.faces[0];
  const under = leaf.y - at.y;
  if (roofed(p, leaf.y, at.y)) return leaf.y < l.roof ? -1 : 1;
  // The man in front is between them.
  if (leaf.x > face.x && at.x < face.x && at.y < face.y + face.ry && under > -90 * l.s) return 1;
  // It would have to climb the pile, or it has been looking for too long.
  return under > 80 * l.s || leaf.age > 7 ? (l.phone ? -1 : 1) : 0;
}

/** One that sailed out of the picture: another comes down from above, right over its place, or in from the right under the text. */
export function comeBack(p: Play, leaf: Leaf): void {
  if (leaf.slot < 0) {
    // It left without a place, in the wind that goes round: one in the heap.
    Object.assign(leaf, { x: p.l.crown.x, y: p.l.crown.y - 20 * p.l.s, vx: 0 });
    take(p, leaf);
  }
  const at = p.slots[leaf.slot];
  if (!at) return;
  const s = p.l.s;
  const [face, back] = p.l.faces;
  const half = halfAt(s, at.d);
  if (p.l.roof && at.y > p.l.roof) {
    const y = Math.max(face.y + face.ry + half + 8 * s, at.y - between(p.rng, 60, 130) * s);
    Object.assign(leaf, { out: 0, tries: leaf.tries + 1, x: p.l.width + between(p.rng, 30, 60) * s, y, d: at.d, vx: -between(p.rng, 260, 420) * s, vy: -between(p.rng, 20, 90) * s, vz: 0, age: -between(p.rng, 0, 0.5) });
    return;
  }
  const clear = Math.min(at.x + between(p.rng, -50, 50) * s, back.x - back.rx - half - 10 * s);
  Object.assign(leaf, { out: 0, tries: leaf.tries + 1, x: clear, y: -60 * s, d: at.d, vx: 0, vy: between(p.rng, 40, 130) * s, vz: 0, age: 0 });
}

export function stepFlying(p: Play, leaf: Leaf, dt: number): void {
  const { l, hand } = p;
  const s = l.s;
  leaf.age += dt;
  if (leaf.age < 0) return;
  leaf.shade += (1 - leaf.shade) * Math.min(1, 9 * dt);
  if (leaf.held) {
    // A loose bunch round the hand, always a little late.
    const [ax, ay] = [hand.x + leaf.hx - leaf.x, hand.y + leaf.hy - leaf.y];
    leaf.vx += (ax * 190 - (leaf.vx - hand.vx) * 19) * dt;
    leaf.vy += (ay * 190 - (leaf.vy - hand.vy) * 19) * dt;
    leaf.x += leaf.vx * dt;
    leaf.y += leaf.vy * dt;
    leaf.wx *= 1 - 3 * dt;
    leaf.wy *= 1 - 3 * dt;
    leaf.q = times(around(0, 0, 1, clamp(hand.vx / 2600, -0.3, 0.3) * dt * 6 + leaf.wz * dt * 0.3), leaf.q);
    solid(p, leaf, dt);
    if (far(ax, ay) > 240 * s) {
      leaf.held = false;
      hand.held--;
    }
    return;
  }
  // The wind of the hand, and a slow breath over the whole hero.
  const f = hand.blow * Math.max(0, 1 - far(leaf.x - hand.x, leaf.y - hand.y) / (170 * s));
  let windX = hand.vx * 0.5 * f + 26 * s * Math.sin(p.time * 0.9 + leaf.y * 0.006);
  const windY = hand.vy * 0.4 * f;
  if (leaf.out) windX = (l.roof ? 460 : 170) * s * leaf.out;
  if (leaf.vy > 0 && leaf.load <= 0) {
    if (leaf.slot < 0 && !leaf.out) take(p, leaf);
    const at = p.slots[leaf.slot];
    if (at && leaf.tries > 0 && leaf.age > 6) {
      // It had its chances: the pile takes it as it is.
      leaf.state = State.Land;
      leaf.age = 0;
      return;
    }
    if (at) leaf.out ||= lost(p, leaf, at);
    if (at && !leaf.out) {
      const left = Math.max(0.16, (at.y - leaf.y) / Math.max(leaf.vy, 70 * s));
      const near = 1 - smoothstep(0.25, 1.5, left);
      windX = windX * (1 - 0.6 * near) + clamp((at.x - leaf.x) / left, -240 * s, 240 * s) * (0.25 + 0.85 * near);
      leaf.vz += ((at.d - leaf.d) * DEEP * s * 1.4 - leaf.vz) * Math.min(1, 2.4 * dt);
      const dx = Math.abs(leaf.x - at.x);
      if (leaf.y > at.y - 24 * s && dx < 34 * s) {
        leaf.state = State.Land;
        leaf.age = 0;
        return;
      }
      // Too low and not there yet: it slides over the others.
      const level = at.kind === "drift" ? at.y - 18 * s : at.y;
      if (leaf.y > level) {
        leaf.y += (level - leaf.y) * Math.min(1, 9 * dt);
        leaf.vy = Math.min(leaf.vy, 30 * s);
        leaf.vx += (Math.sign(at.x - leaf.x) * 300 * s - leaf.vx) * Math.min(1, 5 * dt);
      }
    }
  }
  if (leaf.y < 150 * s && leaf.vy < 0) leaf.vy *= 1 - Math.min(1, (14 * dt * (150 * s - leaf.y)) / (150 * s));
  fly(leaf, dt, s, windX, windY);
  const on = solid(p, leaf, dt);
  if (on && leaf.slot < 0 && !leaf.out) take(p, leaf);
  const at = p.slots[leaf.slot];
  if (on && at) leaf.out ||= lost(p, leaf, at);
  if (leaf.out && (leaf.x > l.width + 60 * s || leaf.x < -60 * s || leaf.y > l.floor + 50 * s)) comeBack(p, leaf);
  if (!on || !at) return;
  // It slides along the line of text to its place, or round the end of the line when its place is further down.
  const goal = leaf.out ? leaf.x + leaf.out * 200 * s : at.y > on.top ? Math.max(at.x, on.left + on.width + halfAt(s, leaf.d) * leaf.size + 8 * s) : at.x;
  const way = goal - leaf.x;
  leaf.vx += (Math.sign(way) * Math.min(300 * s, Math.abs(way) * 4 + 40 * s) - leaf.vx) * Math.min(1, 6 * dt);
  if (leaf.out || at.y > on.top || Math.abs(way) > 34 * s) return;
  leaf.state = State.Land;
  leaf.age = 0;
}

export function stepLanding(p: Play, leaf: Leaf, dt: number): void {
  const at = p.slots[leaf.slot];
  leaf.age += dt;
  const stiff = 90;
  const drag = 17;
  leaf.vx += ((at.x - leaf.x) * stiff - leaf.vx * drag) * dt;
  leaf.vy += ((at.y - leaf.y) * stiff - leaf.vy * drag) * dt;
  leaf.x += leaf.vx * dt;
  leaf.y += leaf.vy * dt;
  leaf.d += (at.d - leaf.d) * Math.min(1, 9 * dt);
  // It turns on for a moment, then the pile holds it.
  leaf.wx *= 1 - Math.min(1, 7 * dt);
  leaf.wy *= 1 - Math.min(1, 7 * dt);
  towards(leaf.q, at.q, 1 - Math.exp(-(2 + 22 * leaf.age) * dt));
  if (leaf.age < 0.75 || far(at.x - leaf.x, at.y - leaf.y) > 0.6) return;
  put(p, p.who[leaf.slot], leaf.slot);
  leaf.stir = 0.12;
}
