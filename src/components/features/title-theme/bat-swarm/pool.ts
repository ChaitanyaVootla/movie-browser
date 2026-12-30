/** The bats as flat arrays: where each is, how it is turned, what it is doing; and the list the GPU gets. No DOM. */
import { clamp, smoothstep, type Rect, type Rng } from "../kit";
import { STRIDE } from "./gl-swarm";
import { LENS, RUSH, rushMiddle } from "./rush";
import type { V3 } from "./skeleton";
import { ARMS, FEET, funnelOf, LENGTH, Mode, NEAR_Z, SHOW, WIND, type Counts, type Shared, type World } from "./world";

export type Pool = ReturnType<typeof createPool>;

/** Order in every array: the photo's painted bats, the roost, the cape's pieces. */
export function createPool(W: World, rng: Rng) {
  const [nPainted, nRoost, nSwarm] = [W.painted.length, W.roost, W.pieces.length];
  const roost0 = nPainted;
  const swarm0 = nPainted + nRoost;
  const n = swarm0 + nSwarm;
  const f = () => new Float32Array(n);
  const r = (a: number, b: number) => a + (b - a) * rng();
  const p = {
    n,
    nPainted,
    nRoost,
    nSwarm,
    roost0,
    swarm0,
    x: f(),
    y: f(),
    z: f(),
    vx: f(),
    vy: f(),
    vz: f(),
    /** Where the nose points, and the back. */
    hx: f(),
    hy: f(),
    hz: f(),
    ux: f(),
    uy: f(),
    uz: f(),
    size: f(),
    /** Wing beat 0..1 and beats per second. */
    phase: f(),
    rate: f(),
    foldL: f(),
    foldR: f(),
    /** How shut its wings are while it hangs: most sleep, a few hold one a little open. */
    restL: f(),
    restR: f(),
    /** Lean towards us or away while flying. */
    tilt: f(),
    until: f(),
    since: f(),
    /** Its own numbers for life: distance from the middle, angle, side. */
    ring: f(),
    spin: f(),
    lane: f(),
    /** Its place in the funnel: height -1..1 (top to bottom), angle, distance from the wall. */
    high: f(),
    arm: f(),
    wall: f(),
    /** Two directions at right angles: the plane it circles the hand in. */
    plane: new Float32Array(n * 6),
    /** Up to three points of a way it is on. */
    way: new Float32Array(n * 9),
    leg: new Uint8Array(n),
    legs: new Uint8Array(n),
    mode: new Uint8Array(n),
    /** A piece of the cape that has not come back yet. */
    out: new Uint8Array(n),
    holdOf: new Int16Array(n).fill(-1),
    turnTo: f(),
    /** Until when a hanging bat has a wing open. */
    stretch: f(),
  };

  for (let i = 0; i < n; i++) {
    const j = i - swarm0;
    const start = i < nPainted ? W.painted[i] : j < 0 ? null : W.pieces[j];
    p.size[i] = start ? start.size : 0;
    p.rate[i] = r(4.2, 6.4) * (start && start.size > 40 * W.k ? 0.72 : 1);
    p.phase[i] = rng();
    // Mostly towards us or away, so the open wings are seen, not their edge.
    p.tilt[i] = (rng() < 0.5 ? -1 : 1) * r(0.3, 0.85);
    p.ring[i] = r(0.4, 1);
    p.spin[i] = r(0, Math.PI * 2);
    p.lane[i] = r(-1, 1);
    // Along one of the arms, which wind down the funnel; one in eight strays inside or out.
    const h = r(-1, 1);
    const stray = rng() < 0.12;
    p.high[i] = h + r(-0.1, 0.1) + r(-0.1, 0.1);
    p.arm[i] = ((i % ARMS) / ARMS) * Math.PI * 2 + (h * WIND) / 2;
    p.wall[i] = stray ? r(0.45, 1.3) : r(0.92, 1.08);
    const a = r(0, Math.PI * 2);
    const c = r(-1, 1);
    const s = Math.sqrt(1 - c * c);
    const [px, py, pz] = [Math.cos(a) * s, c, Math.sin(a) * s];
    // Any other direction, made square to it.
    const [qx, qy, qz] = Math.abs(py) < 0.9 ? [-pz, 0, px] : [0, pz, -py];
    const l = Math.hypot(qx, qy, qz) || 1;
    p.plane.set([px, py, pz, qx / l, qy / l, qz / l], i * 6);
  }

  const homeOf = (i: number): V3 => {
    if (i < nPainted) return [W.painted[i].x, W.painted[i].y, 2];
    if (i >= swarm0) return [W.pieces[i - swarm0].x, W.pieces[i - swarm0].y, 2];
    const h = W.holds[Math.max(0, p.holdOf[i])];
    return [h.x, h.y + p.size[i] * FEET, 6];
  };
  // The roost: feet up, wings shut, each turned its own way.
  for (let j = 0; j < nRoost; j++) {
    const i = roost0 + j;
    p.holdOf[i] = j;
    p.size[i] = W.holds[j].length / LENGTH;
    p.mode[i] = Mode.Hang;
    [p.x[i], p.y[i], p.z[i]] = homeOf(i);
    // Two of three look out at us from between their wings; the others show a shoulder, one wing a little open.
    const side = j % 3 === 1;
    p.restL[i] = p.foldL[i] = side ? 0.76 : 1;
    p.restR[i] = p.foldR[i] = 1;
    p.turnTo[i] = side ? (rng() < 0.5 ? -1 : 1) * r(0.35, 0.55) : r(-0.32, 0.32);
    [p.hx[i], p.hy[i], p.hz[i]] = [0, 1, 0.1];
    [p.ux[i], p.uy[i], p.uz[i]] = [Math.sin(p.turnTo[i]), 0, -Math.cos(p.turnTo[i])];
  }
  return { ...p, homeOf };
}

/** How far something of this reach gets into the box, px. */
function inside(b: Rect, x: number, y: number, reach: number): number {
  const dx = Math.max(b.left - x, x - b.left - b.width, 0);
  const dy = Math.max(b.top - y, y - b.top - b.height, 0);
  return reach * 0.6 - Math.sqrt(dx * dx + dy * dy);
}

/** Writes the bats in view for the GPU: those over the letters (for their shadow), the sharp ones, the near ones. */
export function createWriter(p: Pool, W: World, s: Shared): (o: Float32Array) => Counts {
  const cone = funnelOf(W);
  const axis = 2 * cone.x;
  const most = p.n * 2;
  const [shadowIds, sharpIds, nearIds] = [new Int16Array(most), new Int16Array(most), new Int16Array(most)];
  /** How much of it is seen, and where its copy is: across the funnel, or across the tube of the rush. `id` past the end is that copy: twice the cave for no more thinking. */
  const seen = new Float32Array(most);
  const twin = new Float32Array(p.n * 3);
  const middle: [number, number] = [0, 0];
  let [echo, rushing] = [0, false];
  const usual = W.pieces.length ? W.pieces.reduce((sum, q) => sum + q.size, 0) / W.pieces.length : Infinity;

  const put = (o: Float32Array, at: number, id: number): void => {
    const k = at * STRIDE;
    const across = id >= p.n;
    const i = across ? id - p.n : id;
    const hangs = p.mode[i] === Mode.Hang;
    o[k] = p.x[i];
    o[k + 1] = p.y[i];
    o[k + 2] = p.z[i];
    // Coming at us they are larger than the scraps of cloth they were, and the sleepers no larger than those.
    o[k + 3] = rushing && p.mode[i] === Mode.Rush ? Math.min(p.size[i], usual * 1.3) * 1.3 : p.size[i];
    o[k + 4] = p.hx[i];
    o[k + 5] = p.hy[i];
    o[k + 6] = p.hz[i];
    o[k + 7] = p.phase[i];
    o[k + 8] = p.ux[i];
    o[k + 9] = p.uy[i];
    o[k + 10] = p.uz[i];
    o[k + 11] = seen[id];
    o[k + 12] = p.foldL[i];
    o[k + 13] = p.foldR[i];
    o[k + 14] = hangs ? 0 : Math.sqrt(p.vx[i] * p.vx[i] + p.vy[i] * p.vy[i] + p.vz[i] * p.vz[i]);
    o[k + 15] = hangs ? 0 : p.rate[i];
    if (!across) return;
    o[k] = twin[i * 3];
    o[k + 1] = twin[i * 3 + 1];
    o[k + 2] = twin[i * 3 + 2];
    o[k + 7] = (p.phase[i] + 0.37) % 1;
    if (rushing) return;
    // On the far side of the funnel, going the other way.
    o[k + 4] = -p.hx[i];
    o[k + 6] = -p.hz[i];
    o[k + 8] = -p.ux[i];
  };
  /** Over the words only one in fourteen is seen, over the ratings and buttons nobody: 0..1 by how far it reaches into them.
   *  On a phone the cape ends on the letters: those that fall off it or come home are kept off them too. */
  const above = W.phone && W.words ? { ...W.words, top: W.title.top, height: W.words.top + W.words.height - W.title.top } : W.words;
  const clear = (id: number, sx: number, sy: number, reach: number, words: Rect | null): number => {
    if (!words || sy + reach < words.top || sx - reach > words.left + words.width) return 1;
    if (id % 14 === 0 && !(W.controls && inside(W.controls, sx, sy, reach) > 0)) return 1;
    return clamp(1 - inside(words, sx, sy, reach) / (reach * 0.25 + 8), 0, 1);
  };
  let [a, b, c] = [0, 0, 0];
  const t = W.title;
  const sort = (id: number, mode: Mode, size: number, x: number, y: number, z: number, alpha: number): void => {
    const w = Math.max(0.05, (W.eye[2] - z) / W.eye[2]);
    const sx = W.eye[0] + (x - W.eye[0]) / w;
    const sy = W.eye[1] + (y - W.eye[1]) / w;
    const reach = size / w + 6;
    if (sx < -reach || sy < -reach || sx > W.width + reach || sy > W.height + reach) return;
    // Those round the hand and in the roost are where they were asked to be; the rush is over the words for a blink.
    const free = mode === Mode.Follow || mode === Mode.Burst || mode === Mode.Hang || mode === Mode.Land || mode === Mode.Rush;
    const last = mode === Mode.Rush ? 1 - (z - 880) / 70 : 1 - (z - 560) / 200;
    const v = alpha * Math.min(1, last) * (free ? 1 : clear(id, sx, sy, reach, mode === Mode.Vortex ? W.words : above));
    if (v < 0.02) return;
    seen[id] = v;
    if (z > NEAR_Z) nearIds[c++] = id;
    else {
      sharpIds[b++] = id;
      // In the shows nobody looks for shadows.
      if (!s.show && !s.closing && mode !== Mode.Hang && z > -30 && sx > t.left - reach && sx < t.left + t.width + reach && sy > t.top - reach && sy < t.top + t.height + reach) shadowIds[a++] = id;
    }
  };
  return (o) => {
    [a, b, c] = [0, 0, 0];
    const { show } = s;
    const since = show ? s.time - show.at : 0;
    rushing = !!show?.rush;
    // Two of them where one flies, once they are up there and until they turn back.
    echo = !show ? 0 : show.rush ? smoothstep(RUSH.out + 0.8, RUSH.out + 1.4, since) : smoothstep(0.25, 0.6, since) * (1 - smoothstep(SHOW.back, SHOW.back + 0.5, since));
    for (let i = 0; i < p.n; i++) {
      const m = p.mode[i];
      if (m === Mode.Home || m === Mode.Gone) continue;
      sort(i, m, p.size[i], p.x[i], p.y[i], p.z[i], 1);
      // Every other one has a copy: behind the big blurred ones nobody counts them.
      if (echo < 0.01 || i & 1 || rushing !== (m === Mode.Rush)) continue;
      const q = i * 3;
      let v = echo;
      if (rushing) {
        const w = (LENS - p.z[i]) / LENS;
        rushMiddle(W.rush, w, middle);
        twin[q] = 2 * (W.eye[0] + (middle[0] - W.eye[0]) * w) - p.x[i];
        twin[q + 1] = 2 * (W.eye[1] + (middle[1] - W.eye[1]) * w) - p.y[i];
        twin[q + 2] = p.z[i];
      } else {
        twin[q] = axis - p.x[i];
        twin[q + 1] = p.y[i] + p.lane[i] * 40 * W.k;
        twin[q + 2] = -p.z[i];
        // None of these over him.
        if (!W.phone) v *= smoothstep(0.62, 0.5, twin[q] / W.width);
      }
      if (v > 0.01) sort(i + p.n, m, p.size[i], twin[q], twin[q + 1], twin[q + 2], v);
    }
    for (let j = 0; j < a; j++) put(o, j, shadowIds[j]);
    for (let j = 0; j < b; j++) put(o, a + j, sharpIds[j]);
    for (let j = 0; j < c; j++) put(o, a + b + j, nearIds[j]);
    return { shadows: a, sharp: b, near: c };
  };
}
