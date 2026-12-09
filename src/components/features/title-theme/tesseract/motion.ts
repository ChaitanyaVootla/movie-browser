/**
 * How the Tesseract moves. Pure and deterministic (time in seconds, positions
 * in hero CSS px, angles in degrees, randomness from a seeded generator), so
 * it is unit-tested without a browser.
 *
 * The motion is the likeness: the cube is calm, the energy inside it is not.
 * - It floats beside the title, turning on a tilted axis (one turn in 40 s)
 *   and bobbing about 4 px on two unrelated periods, so the drift never loops
 *   visibly. Its own axis is canted, so the faces tumble past instead of
 *   wheeling round like a sign.
 * - The cloud inside is never still. Every 8 to 14 s the energy surges for
 *   half a second (a quick swell, a slower ebb) and a thin arc may crawl off
 *   an edge; between surges it rests at its glow.
 * - A pointer coming near makes it brighter and its cloud faster, and thin
 *   arcs reach from the nearest edge toward the pointer (at most 3, 150 ms
 *   each). A click on empty hero space is a pulse: a strong surge (the runner
 *   adds the portal ring). Scrolling turns it, through a damped spring.
 */

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** What the cube needs to know about the hero (measured on resize, never per frame). */
export interface CubeScene {
  /** Hero width and height, CSS px. */
  width: number;
  height: number;
  /** Where it floats, CSS px. */
  homeX: number;
  homeY: number;
  /** Edge length, CSS px. */
  edge: number;
  phone: boolean;
  logo: Box | null;
}

export interface CubePointer {
  x: number;
  y: number;
  touch: boolean;
}

export interface CubeInputs {
  pointer: CubePointer | null;
  /** Page scroll, px. */
  scrollY: number;
}

/** One arc of energy, in CSS px relative to the cube's centre. */
export interface Arc {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  born: number;
  life: number;
  /** 0..1: how bright (pointer arcs are brighter than the idle crawl). */
  strength: number;
  seed: number;
}

export interface CubeState {
  time: number;
  rng: number;
  /** Turn on the tilted axis, degrees. */
  spin: number;
  /** Scroll turn, a damped spring following the scroll. */
  scrollTurn: number;
  scrollVel: number;
  /** The inner cloud's clock (it runs faster when the pointer is near or the energy surges). */
  phase: number;
  /** 0..1 smoothed pointer nearness. */
  near: number;
  surgeAt: number;
  surgeAmp: number;
  /** Arcs the current surge still has to throw. */
  surgeArcs: number;
  nextSurge: number;
  nextCrawl: number;
  nextReach: number;
  lastPulse: number;
  arcs: Arc[];
}

export interface CubePose {
  x: number;
  y: number;
  /** Object-to-view rotation, row-major 3x3 (view: x right, y up, z toward the viewer). */
  rot: number[];
  /** Brightness multiplier of the energy (1 at rest). */
  glow: number;
  /** 0..1: the surge envelope now. */
  surge: number;
  phase: number;
  near: number;
  arcs: Arc[];
}

export const TURN_SECONDS = 40;
export const BOB_PX = 4;
export const SURGE_MIN = 8;
export const SURGE_MAX = 14;
/** The surge: a quick swell, then an ebb; half a second above half strength. */
export const SURGE_RISE = 0.12;
export const SURGE_FALL = 0.55;
export const MAX_REACH_ARCS = 3;
export const REACH_LIFE = 0.15;
export const CRAWL_LIFE = 0.42;
/** Clicks closer together than this make no new pulse. */
export const PULSE_GAP = 1.4;
/** Degrees of turn per px of page scroll. */
export const SCROLL_TURN = 0.3;
/** Camera distance in half-edges: the renderer and the arcs share this perspective. */
export const CAM_DIST = 7;

// ---- seeded randomness ------------------------------------------------------------------
/** mulberry32: advances the state's generator, returns a value in 0..1. */
function rand(state: CubeState): number {
  let t = (state.rng = (state.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const between = (s: CubeState, a: number, b: number) => a + (b - a) * rand(s);

export function createCube(seed: number): CubeState {
  const s: CubeState = {
    time: 0,
    rng: seed | 0 || 1,
    spin: 0,
    scrollTurn: 0,
    scrollVel: 0,
    phase: 0,
    near: 0,
    surgeAt: -10,
    surgeAmp: 0,
    surgeArcs: 0,
    nextSurge: 0,
    nextCrawl: 0,
    nextReach: 0,
    lastPulse: -10,
    arcs: [],
  };
  // The first surge comes soon (so a visitor sees one), the rest every 8 to 14 s.
  s.nextSurge = between(s, 3, 5);
  s.nextCrawl = between(s, 1.5, 3);
  s.spin = between(s, 0, 360);
  return s;
}

// ---- rotation -----------------------------------------------------------------------------
type M3 = number[];
const rad = (d: number) => (d * Math.PI) / 180;
function mul(a: M3, b: M3): M3 {
  const o: number[] = [];
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++) {
      let v = 0;
      for (let k = 0; k < 3; k++) v += (a[r * 3 + k] ?? 0) * (b[k * 3 + c] ?? 0);
      o.push(v);
    }
  return o;
}
const rx = (a: number): M3 => [1, 0, 0, 0, Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a)];
const ry = (a: number): M3 => [Math.cos(a), 0, Math.sin(a), 0, 1, 0, -Math.sin(a), 0, Math.cos(a)];
const rz = (a: number): M3 => [Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0, 0, 0, 1];

/** The axis leans back toward the viewer and a little to the side; the cube is canted on it. */
const AXIS_PITCH = 18;
const AXIS_ROLL = -9;
const CANT_X = 24;
const CANT_Z = 30;

/** Object-to-view rotation for a turn angle (degrees). Row-major. */
export function cubeRotation(turn: number): M3 {
  const view = mul(rx(rad(AXIS_PITCH)), rz(rad(AXIS_ROLL)));
  const cant = mul(rx(rad(CANT_X)), rz(rad(CANT_Z)));
  return mul(mul(view, ry(rad(turn))), cant);
}

/** A point in object space (half-edges) to CSS px from the cube's centre (y down). */
export function project(rot: M3, p: readonly [number, number, number], edge: number): [number, number] {
  const vx = (rot[0] ?? 0) * p[0] + (rot[1] ?? 0) * p[1] + (rot[2] ?? 0) * p[2];
  const vy = (rot[3] ?? 0) * p[0] + (rot[4] ?? 0) * p[1] + (rot[5] ?? 0) * p[2];
  const vz = (rot[6] ?? 0) * p[0] + (rot[7] ?? 0) * p[1] + (rot[8] ?? 0) * p[2];
  const k = (CAM_DIST / (CAM_DIST - vz)) * (edge / 2);
  return [vx * k, -vy * k];
}

const CORNERS: ReadonlyArray<readonly [number, number, number]> = [
  [-1, -1, -1],
  [1, -1, -1],
  [-1, 1, -1],
  [1, 1, -1],
  [-1, -1, 1],
  [1, -1, 1],
  [-1, 1, 1],
  [1, 1, 1],
];

// ---- the surge -----------------------------------------------------------------------------
export function surgeEnvelope(since: number): number {
  if (since < 0 || since > SURGE_RISE + SURGE_FALL) return 0;
  if (since < SURGE_RISE) {
    const x = since / SURGE_RISE;
    return x * x * (3 - 2 * x);
  }
  const x = (since - SURGE_RISE) / SURGE_FALL;
  return (1 - x) * (1 - x);
}

function startSurge(s: CubeState, amp: number): void {
  s.surgeAt = s.time;
  s.surgeAmp = amp;
}

/** A click or tap on empty hero space. False when it comes too soon after the last one. */
export function pulse(s: CubeState): boolean {
  if (s.time - s.lastPulse < PULSE_GAP) return false;
  s.lastPulse = s.time;
  startSurge(s, 1.6);
  s.surgeArcs = 2;
  return true;
}

// ---- arcs -----------------------------------------------------------------------------------
/** A point on the silhouette edge facing `dir` (unit, screen px space, y down). */
function edgePointToward(s: CubeState, rot: M3, edge: number, dx: number, dy: number): [number, number] {
  const pts = CORNERS.map((c) => project(rot, c, edge));
  let best = 0;
  let bestDot = -Infinity;
  pts.forEach((p, i) => {
    const d = p[0] * dx + p[1] * dy;
    if (d > bestDot) {
      bestDot = d;
      best = i;
    }
  });
  // Walk part way along one of the three edges leaving that corner, toward the side that also faces `dir`.
  const c = CORNERS[best] ?? [1, 1, 1];
  let along = 0;
  let alongDot = -Infinity;
  for (let axis = 0; axis < 3; axis++) {
    const n: [number, number, number] = [c[0], c[1], c[2]];
    n[axis] = -n[axis];
    const p = project(rot, n, edge);
    const d = p[0] * dx + p[1] * dy;
    if (d > alongDot) {
      alongDot = d;
      along = axis;
    }
  }
  const t = between(s, 0.05, 0.55);
  const q: [number, number, number] = [c[0], c[1], c[2]];
  q[along] = c[along] * (1 - 2 * t);
  return project(rot, q, edge);
}

function spawnArc(s: CubeState, rot: M3, edge: number, dx: number, dy: number, reach: number, life: number, strength: number): void {
  const [x0, y0] = edgePointToward(s, rot, edge, dx, dy);
  const jitter = rad(between(s, -16, 16));
  const ex = dx * Math.cos(jitter) - dy * Math.sin(jitter);
  const ey = dx * Math.sin(jitter) + dy * Math.cos(jitter);
  s.arcs.push({ x0, y0, x1: x0 + ex * reach, y1: y0 + ey * reach, born: s.time, life, strength, seed: between(s, 0, 100) });
}

// ---- the step ------------------------------------------------------------------------------
const approach = (v: number, target: number, dt: number, tau: number) => v + (target - v) * (1 - Math.exp(-dt / tau));

/** Pointer nearness 0..1: full within about one edge of the centre, none past 4.5 edges. */
export function nearness(dist: number, edge: number): number {
  const a = edge * 0.9;
  const b = edge * 4.5;
  if (dist <= a) return 1;
  if (dist >= b) return 0;
  const x = 1 - (dist - a) / (b - a);
  return x * x * (3 - 2 * x);
}

export function stepCube(s: CubeState, dt: number, scene: CubeScene, input: CubeInputs): void {
  s.time += dt;
  s.spin = (s.spin + (360 / TURN_SECONDS) * dt) % 360;

  // Scroll turns it: a critically damped spring toward the scroll's angle.
  const target = input.scrollY * SCROLL_TURN;
  const w = 7;
  const acc = w * w * (target - s.scrollTurn) - 2 * w * s.scrollVel;
  s.scrollVel += acc * dt;
  s.scrollTurn += s.scrollVel * dt;

  // Pointer nearness, eased in faster than out.
  const p = input.pointer;
  const dist = p ? Math.hypot(p.x - scene.homeX, p.y - scene.homeY) : Infinity;
  const wanted = p ? nearness(dist, scene.edge) : 0;
  s.near = approach(s.near, wanted, dt, wanted > s.near ? 0.3 : 0.8);

  // Surges, on their own irregular clock.
  if (s.time >= s.nextSurge) {
    startSurge(s, between(s, 0.85, 1.1));
    s.nextSurge = s.time + between(s, SURGE_MIN, SURGE_MAX);
    // The surge throws an arc off the cube at once, and another just after.
    s.surgeArcs = 2;
  }
  const surge = surgeEnvelope(s.time - s.surgeAt) * s.surgeAmp;
  s.phase += dt * (1 + 1.6 * s.near + 2.2 * surge);

  const rot = cubeRotation(s.spin + s.scrollTurn);
  s.arcs = s.arcs.filter((a) => s.time - a.born < a.life);

  // A faint arc crawls off an edge now and then; a surge throws brighter ones.
  const surging = s.surgeArcs > 0 && s.time - s.surgeAt > (2 - s.surgeArcs) * 0.16;
  if (s.time >= s.nextCrawl || surging) {
    const a = between(s, 0, Math.PI * 2);
    const reach = scene.edge * (surging ? between(s, 0.6, 1.1) : between(s, 0.35, 0.7));
    spawnArc(s, rot, scene.edge, Math.cos(a), Math.sin(a), reach, CRAWL_LIFE, surging ? 0.9 : 0.55);
    if (surging) s.surgeArcs--;
    else s.nextCrawl = s.time + between(s, 2.5, 6);
  }

  // Near: arcs reach toward the pointer (at most 3 alive, each 150 ms).
  if (p && s.near > 0.25 && s.time >= s.nextReach) {
    const reaching = s.arcs.filter((a) => a.life === REACH_LIFE).length;
    if (reaching < MAX_REACH_ARCS && dist > scene.edge * 0.7) {
      const dx = (p.x - scene.homeX) / dist;
      const dy = (p.y - scene.homeY) / dist;
      const reach = Math.min(dist - scene.edge * 0.55, scene.edge * 1.5) * between(s, 0.75, 1);
      if (reach > scene.edge * 0.2) spawnArc(s, rot, scene.edge, dx, dy, reach, REACH_LIFE, 1);
    }
    s.nextReach = s.time + between(s, 0.08, 0.32) / Math.max(0.4, s.near);
  }
}

export function cubePose(s: CubeState, scene: CubeScene): CubePose {
  const t = s.time;
  const bob = BOB_PX * (0.72 * Math.sin((t * Math.PI * 2) / 5.3) + 0.28 * Math.sin((t * Math.PI * 2) / 3.1 + 1.3));
  const sway = 1.2 * Math.sin((t * Math.PI * 2) / 7.7 + 0.4);
  const surge = surgeEnvelope(t - s.surgeAt) * s.surgeAmp;
  return {
    x: scene.homeX + sway,
    y: scene.homeY + bob,
    rot: cubeRotation(s.spin + s.scrollTurn),
    glow: 1 + 0.5 * s.near + 0.85 * surge,
    surge,
    phase: s.phase,
    near: s.near,
    arcs: s.arcs,
  };
}

/** True while something needs the full frame rate (otherwise the slow cloud runs at 30). */
export function isLively(s: CubeState): boolean {
  return s.near > 0.02 || s.arcs.length > 0 || surgeEnvelope(s.time - s.surgeAt) > 0 || Math.abs(s.scrollVel) > 0.5;
}
