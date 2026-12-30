/** The break: which pieces the chain falls into and where each is thrown. Pure. */
import { between, clamp, type Rng } from "../kit";
import type { Layout } from "./layout";
import { PITCH } from "./meshes";
import { cutOut, push, STEP, type Rope } from "./rope";
import { atDepth, crestZ, groundY, onScreen, type V } from "./view";

export interface Part {
  rope: Rope;
  /** Its first node in the whole chain. */
  from: number;
  held: boolean;
}
interface Break {
  rope: Rope;
  /** The piece that gave way. */
  at: number;
  exit: number;
  /** The node in the visitor's hand, or -1. */
  inHand: number;
  dir: { x: number; y: number };
  l: Layout;
  rng: Rng;
  gravity: number;
}

const middle = (r: Rope): V => {
  const n = r.nodes.length;
  return r.nodes.reduce((s, p) => ({ x: s.x + p.x / n, y: s.y + p.y / n, z: s.z + p.z / n }), {
    x: 0,
    y: 0,
    z: 0,
  });
};

/** Throws a piece so that it comes down at `to` after `t` seconds, turning as it goes. */
function toss(r: Rope, to: V, t: number, gravity: number, spin: V, drag = 0): void {
  const c = middle(r);
  // The air holds it back: a far throw starts that much faster.
  const far = drag ? drag / (1 - Math.exp(-drag * t)) : 1 / t;
  const v = { x: (to.x - c.x) * far, y: (to.y - c.y) / t - (gravity * t) / 2, z: (to.z - c.z) / t };
  for (const n of r.nodes) {
    const [dx, dy, dz] = [n.x - c.x, n.y - c.y, n.z - c.z];
    n.px = n.x;
    n.py = n.y;
    n.pz = n.z;
    push(
      n,
      v.x + spin.y * dz - spin.z * dy,
      v.y + spin.z * dx - spin.x * dz,
      v.z + spin.x * dy - spin.y * dx,
      STEP
    );
  }
}

export function scatter({ rope, at, exit, inHand, dir, l, rng, gravity }: Break): Part[] {
  const { view, link, side, yard } = l;
  const scale = link / 47;
  const total = rope.pieces.length;
  const parts: Part[] = [];
  let taken = false;
  const cut = (from: number, to: number, mayHold = true): Part => {
    const held = mayHold && !taken && inHand >= from && inHand <= to + 1;
    taken = taken || held;
    const part = { rope: cutOut(rope, from, to), from, held };
    part.rope.pieces.forEach((p) => {
      p.roll = between(rng, -16, 16);
      p.snow *= 0.25;
    });
    parts.push(part);
    return part;
  };
  const spin = (k: number): V => ({
    x: between(rng, -k, k),
    y: between(rng, -k, k),
    z: between(rng, -k, k),
  });
  const back = crestZ(view);
  // Up on the crest it stays left of the two men; low in front of them it may roll on.
  const men = view.still[0] + view.men[0] * view.still[2];
  /** A place in the grass near a point across the screen. */
  const ground = (share: number, depth: number): V => {
    const x = yard.from + (yard.to + (depth > 0.5 ? yard.more : 0) - yard.from) * share;
    const z = back + (l.near - back) * (yard.low ? 0.36 + 0.5 * depth : clamp(depth, 0.08, 0.94));
    const p = atDepth(view, x, 0, z);
    return { x: p.x, y: groundY(view, z), z };
  };

  // What stays hanging from above ends over the title; on a stake close to the words, over the ground.
  const pitch = link * PITCH;
  const drop = l.hold === "sky" ? l.band[0] - link * 0.2 : yard.low ? l.foot.y : Infinity;
  const hang = Math.max(1, Math.floor((drop - l.ring.y) / pitch));
  const tied = Math.max(at + 1, total - hang);
  // What still hangs on the stake whips back to it and drops.
  if (tied < total) {
    const tail = cut(tied, total - 1);
    const end = tail.rope.nodes[tail.rope.nodes.length - 1];
    end.pin = true;
    const n = tail.rope.nodes.length;
    tail.rope.nodes.forEach((m, i) => {
      if (m.pin || (tail.held && i === inHand - tail.from)) return;
      const free = 1 - i / n;
      m.px = m.x;
      m.py = m.y;
      m.pz = m.z;
      push(
        m,
        side * (yard.low ? 260 : 760) * scale * free,
        -(330 + 520 * free) * scale,
        between(rng, 60, 320) * scale * free,
        STEP
      );
    });
  }
  // The link that gave way comes straight at us and past the lens.
  const broken = cut(at, at, false);
  const seenAt = onScreen(view, middle(broken.rope));
  const depth = view.eye[2];
  // Where there is little room beside the men it comes straight on, so that it never passes in front of them.
  const aside =
    l.hold === "sky" || (side > 0 && men - l.wall < link * 5)
      ? -between(rng, 0, 0.03)
      : side * between(rng, 0.03, 0.09);
  const past = {
    x: view.eye[0] + (seenAt.x - view.eye[0]) * 0.1 + aside * depth,
    y: view.eye[1] + between(rng, -0.02, 0.05) * depth,
    z: depth * 1.02,
  };
  broken.rope.lens = true;
  toss(broken.rope, past, 0.62, gravity * 0.6, spin(13));
  // The rest of it, letter by letter.
  let nth = 0;
  const start = rng();
  for (const [first, end] of [
    [0, at],
    [at + 1, tied],
  ])
    for (let i = first; i < end; ) {
      const woven = i < exit;
      const size = i === 0 ? 2 : woven ? 1 + Math.floor(rng() * 3.4) : 3 + Math.floor(rng() * 4);
      const j = Math.min(end - 1, i + size - 1);
      const part = cut(i, j);
      if (!part.held) {
        const seen = onScreen(view, middle(part.rope));
        // Spread by a stride that never lands twice in the same place.
        const share = i === 0 ? (yard.low ? 0.4 : 0.13) : (start + nth * 0.618) % 1;
        const to = ground(share, i === 0 ? 0.4 : 0.12 + 0.82 * ((start * 3 + nth * 0.382) % 1));
        const far = Math.abs(to.x - seen.x) / view.width;
        part.rope.lens = nth === 2 || (yard.low && nth > 2 && nth % 3 !== 0);
        if (part.rope.lens)
          toss(
            part.rope,
            {
              x: view.eye[0] - 0.2 * view.eye[2],
              y: view.eye[1] - 0.06 * view.eye[2],
              z: view.eye[2],
            },
            0.95,
            gravity,
            spin(11)
          );
        else
          toss(
            part.rope,
            to,
            clamp(0.46 + far * 0.55 + rng() * 0.16, 0.45, 0.95) *
              Math.sqrt(clamp(view.still[3] / 540, 0.4, 1.4)) *
              (l.hold === "hill" ? 1.6 : yard.low ? 0.78 : 1),
            gravity,
            spin(i === 0 ? 6 : 11),
            yard.low ? 0.5 : 0
          );
      } else
        for (const n of part.rope.nodes) push(n, dir.x * 200 * scale, dir.y * 200 * scale, 0, STEP);
      i = j + 1;
      nth++;
    }
  return parts;
}
