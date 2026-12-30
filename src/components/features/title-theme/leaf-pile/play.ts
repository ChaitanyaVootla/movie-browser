/** What happens to the pile, by itself and by a click: the gust, the kick, the run through it, the column of gold. Pure. */
import { between, clamp } from "../kit";
import { comeBack, stepFlying, stepLanding } from "./air";
import { State, type Leaf } from "./flight";
import { plough } from "./hand";
import { burst, covered, heapEnds, launch, nearestLeaf, ridgeAt, shadeOf, type Play } from "./pile";
import { createWhirl, stepWhirl } from "./whirl";

export function wave(p: Play, dir: 1 | -1, power: number): void {
  const xs = p.slots.map((q) => q.x);
  const [a, b] = [Math.min(...xs) - 20, Math.max(...xs) + 20];
  p.waves.push({ x: dir > 0 ? a : b, dir, speed: (p.l.phone ? 420 : 820) * p.l.s, power, to: dir > 0 ? b : a });
}

/** One go: a kick, a kick with the wind behind it, and the column. */
export function go(p: Play, x: number, y: number): void {
  p.touched = p.time;
  if (p.whirl) return;
  shed(p);
  const at = nearestLeaf(p, x, y);
  if (!at) return;
  const turn = p.goes % 3;
  p.goes++;
  p.lastGo = p.time;
  if (turn === 2) {
    p.whirl = createWhirl(p);
    return;
  }
  if (turn === 0) {
    burst(p, at.x, at.y);
    return;
  }
  // Somebody runs through it: four steps, each throws up its own splash.
  const [left, right] = heapEnds(p);
  const way = at.x - left > right - at.x ? -1 : 1;
  const stride = Math.min((right - left) * 0.27, 190 * p.l.s);
  for (let i = 0; i < 4; i++) {
    const x = at.x + way * stride * i;
    if (x < left || x > right) break;
    p.kicks.push({ x, y: ridgeAt(p, x) + 45 * p.l.s, at: p.time + i * 0.23, power: 0.92 + 0.06 * i, lean: way * 0.55 });
  }
}

/** The leaves on the letters slide off. */
export function shed(p: Play): void {
  if (p.hatUntil < 0) return;
  p.hatUntil = -1;
  for (const leaf of p.leaves) {
    if (leaf.state !== State.Rest || p.slots[leaf.slot].kind !== "hat") continue;
    launch(p, leaf, between(p.rng, 90, 420) * p.l.s, between(p.rng, -320, -90) * p.l.s, between(p.rng, 0, 120), 0.15, p.rng() * 0.35);
  }
}

function stepResting(p: Play, leaf: Leaf, dt: number): boolean {
  const { want } = leaf;
  const dim = Math.abs(want - leaf.shade) > 0.004;
  leaf.shade = dim ? leaf.shade + (want - leaf.shade) * Math.min(1, 7 * dt) : want;
  if (leaf.stir <= 0) return dim;
  leaf.stir = Math.max(0, leaf.stir - (0.35 + leaf.stir) * dt);
  leaf.ovx += (-leaf.ox * 70 - leaf.ovx * 9) * dt;
  leaf.ovy += (-leaf.oy * 70 - leaf.ovy * 9) * dt;
  leaf.ox = clamp(leaf.ox + leaf.ovx * dt, -16, 16);
  leaf.oy = clamp(leaf.oy + leaf.ovy * dt, -12, 6);
  if (leaf.stir === 0) leaf.ox = leaf.oy = leaf.ovx = leaf.ovy = 0;
  return true;
}

function stepWaves(p: Play, dt: number): void {
  for (const w of p.waves) {
    const from = w.x;
    w.x += w.dir * w.speed * dt;
    for (const leaf of p.leaves) {
      if (leaf.state !== State.Rest || (leaf.x - from) * w.dir < 0 || (leaf.x - w.x) * w.dir >= 0) continue;
      const kind = p.slots[leaf.slot].kind;
      if (covered(p, leaf.slot) > 1 || kind === "perch") continue;
      const up = (kind === "drift" ? 0.45 : 1) * w.power * p.params.wind;
      if (p.rng() < 0.42 * Math.min(1.5, w.power)) launch(p, leaf, w.dir * between(p.rng, 60, 240) * up * p.l.s, -between(p.rng, 190, 520) * up * p.l.s, between(p.rng, -20, 120), 0.18);
      else leaf.stir = 1;
    }
  }
  p.waves = p.waves.filter((w) => (w.to - w.x) * w.dir > 0);
}

/** A slope whose foot was taken away comes down after it. */
function slide(p: Play): void {
  const { rng, l, slots, who } = p;
  for (const leaf of p.leaves) {
    if (leaf.state !== State.Rest) continue;
    const { under } = slots[leaf.slot];
    if (under.length < 4 || rng() > 0.6) continue;
    let held = 0;
    for (const j of under) if (who[j] >= 0) held++;
    if (held / under.length < 0.5) launch(p, leaf, between(rng, -70, 70) * l.s, between(rng, -50, 30) * l.s, between(rng, 40, 160) * l.s, 0);
  }
}

/** Small things that happen by themselves. */
function idle(p: Play): void {
  if (p.time < p.nextIdle || p.whirl) return;
  const { rng, l } = p;
  p.nextIdle = p.time + p.params.every * between(rng, 0.8, 1.3);
  const perch = p.leaves.find((q) => q.state === State.Rest && p.slots[q.slot].kind === "perch" && rng() < 0.5);
  if (perch) {
    launch(p, perch, between(rng, 30, 90) * l.s, -40 * l.s, 60, 0);
    return;
  }
  // One comes in from the picture. It is one that lay out of sight, deep in the pile.
  const hidden = p.leaves.findIndex((q) => q.state === State.Rest && covered(p, q.slot) >= 4);
  if (hidden < 0) return;
  const leaf = p.leaves[hidden];
  const from = leaf.slot;
  launch(p, leaf, -between(rng, 60, 130) * l.s, 60 * l.s, 40, 0);
  if (l.roof) {
    leaf.slot = from;
    p.who[from] = hidden;
    comeBack(p, leaf);
    return;
  }
  const edge = l.faces[1].x - l.faces[1].rx;
  Object.assign(leaf, { x: Math.min(edge - 60 * l.s, l.column.x + 0.6 * l.column.r), y: -40 * l.s, d: 0.5, shade: 1 });
}

export function stepPlay(p: Play, dt: number): boolean {
  const { hand } = p;
  p.time += dt;
  hand.blow *= Math.exp(-3.2 * dt);
  if (p.time >= p.nextGust) {
    p.nextGust = p.time + p.params.every * between(p.rng, 2.4, 3.4);
    if (p.time - p.touched > 4 || p.touched < 0) wave(p, p.rng() < 0.7 || p.time < 5 ? -1 : 1, p.time < 5 ? 1.05 : 0.7);
  }
  idle(p);
  if (p.hatUntil > 0 && p.time > p.hatUntil) shed(p);
  if (hand.down) plough(p);
  if (Math.floor(p.time * 12) !== Math.floor((p.time - dt) * 12)) {
    // Who lies on whom changes slowly: often enough for shade and slopes.
    for (const leaf of p.leaves) if (leaf.state === State.Rest) leaf.want = shadeOf(p, leaf.slot);
    if (!p.whirl) slide(p);
  }
  stepWaves(p, dt);
  while (p.kicks.length && p.time >= p.kicks[0].at) {
    const k = p.kicks.shift();
    if (k) burst(p, k.x, k.y, k.power, 62, k.lean);
  }
  if (p.whirl && !stepWhirl(p, p.whirl, dt)) p.whirl = null;
  let busy = hand.down || p.waves.length > 0 || p.kicks.length > 0 || p.whirl !== null || p.glow > 0;
  for (const leaf of p.leaves) {
    if (leaf.state === State.Fly) stepFlying(p, leaf, dt);
    else if (leaf.state === State.Land) stepLanding(p, leaf, dt);
    if (leaf.state === State.Rest) busy = stepResting(p, leaf, dt) || busy;
    else busy = true;
  }
  if (!hand.down) {
    hand.vx *= Math.exp(-4 * dt);
    hand.vy *= Math.exp(-4 * dt);
  }
  p.busy = busy;
  return busy;
}

/** Seconds until something happens by itself. */
export const quietFor = (p: Play): number => Math.max(0.05, Math.min(p.nextIdle, p.nextGust, p.hatUntil > 0 ? p.hatUntil : 1e9) - p.time);
