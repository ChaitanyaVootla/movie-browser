/**
 * One card's life over the hero: it falls (the plate model in `aero.ts`),
 * lands leaning against the bottom of the hero, lies there, burns from one
 * corner, leaves a curl of smoke, and after a gap the next card falls from a
 * new place. Plus the visitor's moves: a passing pointer bats a falling card,
 * scrolling is a wind that takes it up and back, a click flicks a second card
 * spinning flat across the hero (`flick.ts`).
 *
 * Pure: time, pointer and layout come in as arguments; randomness from `rng`.
 */

import { clamp, lerp, smooth, stepPlate, type Aero, type PlateState, type Rng } from "./aero";
import { lowestY, rotation, type Pose } from "./pose";
import { stuckPose, TRICK_MS, trickPose, type Trick } from "./trick";

export interface Band {
  l: number;
  r: number;
}

export interface CardScene {
  width: number;
  height: number;
  /** The card's long and short side, px. */
  L: number;
  W: number;
  /** Centre y where a new card comes in (above the hero's top). */
  spawnY: number;
  /** The floor: a landed card's lowest corner rests on it. */
  groundY: number;
  /** Where the falling card's centre may be (x), and the stretches of floor it may land on. */
  band: Band;
  lands: Band[];
  /** The scene's tilt (see `pose.ts`). */
  cam: number;
  phone: boolean;
}

export interface CardTraits {
  restMs: number;
  burnMs: number;
  smokeMs: number;
  gapMinMs: number;
  gapMaxMs: number;
}

export type Mode = "wait" | "fall" | "settle" | "rest" | "trick" | "burn" | "smoke";

export interface JokerCard {
  mode: Mode;
  /** Which stretch of floor (scene.lands) it heads for. */
  landBand: number;
  /** The trick before the burn; after it, the card burns where it stuck. */
  trick: Trick | null;
  /** performance.now() at which the current mode ends (wait, settle, rest, burn, smoke). */
  until: number;
  x: number;
  y: number;
  /** Depth, px (+ toward the viewer). */
  z: number;
  zv: number;
  plate: PlateState;
  /** Where the autorotation drive is heading and when it picks again (sim s). */
  driveTarget: number;
  driveAt: number;
  yaw: number;
  twist: number;
  twistV: number;
  /** Rising air from scrolling down (px/s, negative = up); it dies away. */
  lift: number;
  /** Settle: from (touchdown) and to (rest pose). */
  from: { x: number; phi: number; yaw: number; twist: number; z: number } | null;
  to: { x: number; phi: number; yaw: number; twist: number } | null;
  settleAt: number;
  /** Which bottom corner the fire starts at: -1 left, 1 right. */
  burnCorner: -1 | 1;
  /** Where the last card came in (x), so the next one comes from somewhere else. */
  lastSpawnX: number;
  /** Sim clock, s. */
  t: number;
  batAt: number;
}

/** The scene tilt: we look a little down on the card, so lying flat it still shows. */
export const CAM = -0.34;
/** A landed card leans back this far (total, with the scene tilt), and tips sideways. */
const LEAN = 0.32;
export const SETTLE_MS = 720;
/** Screen x per unit of the plate's horizontal motion (the rest goes into depth). */
const SLIDE_X = 0.85;
/** Soft walls: px/s of air per px outside the band. */
const WALL = 4;

const TAU = Math.PI * 2;

export function wrapAngle(a: number): number {
  return a - TAU * Math.round(a / TAU);
}

/** The tumble angle of the pose: flat in the plate model (th = 0) is edge on to the viewer. */
export function phiOf(c: JokerCard): number {
  return c.plate.th + Math.PI / 2;
}

function newPlate(rng: Rng, L: number): PlateState {
  return {
    u: lerp(-0.6, 0.6, rng()) * L,
    v: lerp(0.4, 1.2, rng()) * L,
    th: lerp(-Math.PI, Math.PI, rng()),
    om: (rng() < 0.5 ? -1 : 1) * lerp(1.2, 3, rng()),
    drive: lerp(0.4, 1.4, rng()),
  };
}

export function createCard(scene: CardScene, rng: Rng, now: number, firstFallInMs: number, landBand = 0): JokerCard {
  const c: JokerCard = {
    mode: "wait",
    landBand: landBand % Math.max(1, scene.lands.length),
    trick: null,
    until: now + firstFallInMs,
    x: lerp(scene.band.l, scene.band.r, 0.5),
    y: scene.spawnY,
    z: 0,
    zv: 0,
    plate: newPlate(rng, scene.L),
    driveTarget: 1,
    driveAt: 0,
    yaw: 0,
    twist: 0,
    twistV: 0,
    lift: 0,
    from: null,
    to: null,
    settleAt: 0,
    burnCorner: 1,
    lastSpawnX: -1,
    t: rng() * 50,
    batAt: -1e9,
  };
  return c;
}

/** A new card comes in at the top, somewhere other than the last one. */
export function spawn(c: JokerCard, scene: CardScene, rng: Rng, _now: number, others: readonly JokerCard[] = []): void {
  const { l, r } = scene.band;
  // Somewhere new, and clear of the other cards in the air: a scattered hand, not a stack.
  const crowded = (x: number) =>
    (c.lastSpawnX >= 0 && Math.abs(x - c.lastSpawnX) < (r - l) * 0.3) ||
    others.some((o) => o !== c && o.mode === "fall" && Math.abs(o.x - x) < (r - l) * 0.22);
  let x = lerp(l, r, rng());
  for (let i = 0; i < 8 && crowded(x); i++) x = lerp(l, r, rng());
  c.lastSpawnX = x;
  c.mode = "fall";
  c.until = 0;
  c.x = x;
  c.y = scene.spawnY;
  c.z = lerp(-40, 40, rng());
  c.zv = 0;
  c.plate = newPlate(rng, scene.L);
  // Toward the middle of the band, so the first swoop does not run into a wall.
  c.plate.u = Math.abs(c.plate.u) * (x < (l + r) / 2 ? 1 : -1);
  c.driveTarget = c.plate.drive;
  c.driveAt = c.t + lerp(0.8, 2, rng());
  c.yaw = 0;
  c.twist = lerp(-0.2, 0.2, rng());
  c.twistV = lerp(-0.4, 0.4, rng());
  c.lift = 0;
  c.from = null;
  c.to = null;
  c.trick = null;
}

export function poseOf(c: JokerCard, scene: CardScene, now: number): Pose {
  const base: Pose = {
    x: c.x,
    y: c.y,
    scale: 1100 / (1100 - clamp(c.z, -260, 260)),
    cam: scene.cam,
    yaw: c.yaw,
    phi: phiOf(c),
    twist: c.twist,
  };
  if (c.trick && c.mode === "trick") return trickPose(c.trick, now, scene.cam, scene.L);
  if (c.trick && (c.mode === "burn" || c.mode === "smoke")) return stuckPose(c.trick, scene.cam);
  if (c.mode === "settle" && c.from && c.to) {
    const t = clamp((now - c.settleAt) / SETTLE_MS, 0, 1);
    // Flops over fast and lands; a small rock as it settles.
    const e = 1 - Math.pow(1 - t, 3);
    const rock = 0.16 * Math.sin(t * Math.PI * 2.2) * (1 - t) * (1 - t);
    base.phi = lerp(c.from.phi, c.to.phi, e) + rock;
    base.yaw = lerp(c.from.yaw, c.to.yaw, e);
    base.twist = lerp(c.from.twist, c.to.twist, e) - rock * 0.5;
    base.x = lerp(c.from.x, c.to.x, 1 - Math.pow(1 - t, 2));
    base.scale = 1100 / (1100 - clamp(lerp(c.from.z, 0, e), -260, 260));
  } else if (c.mode === "rest" || c.mode === "burn" || c.mode === "smoke") {
    if (c.to) {
      base.phi = c.to.phi;
      base.yaw = c.to.yaw;
      base.twist = c.to.twist;
      base.x = c.to.x;
    }
    base.scale = 1;
  }
  // Keep a landed (or landing) card on the floor: its lowest corner touches the ground.
  if (c.mode !== "fall" && c.mode !== "wait") {
    const m = rotation({ ...base, y: 0 });
    base.y = scene.groundY - lowestY({ ...base, y: 0 }, m, scene.W, scene.L);
  }
  return base;
}

/** The rest pose for a card landing at x: face on, leaning back, tipped onto one corner. */
function restPoseAt(x: number, scene: CardScene, rng: Rng, side: -1 | 1): { x: number; phi: number; yaw: number; twist: number } {
  return {
    x,
    phi: LEAN - scene.cam,
    yaw: lerp(-0.18, 0.18, rng()),
    twist: side * lerp(0.1, 0.26, rng()),
  };
}

/** Card `index` of a few lying at the foot of the hero, for reduced motion (and for shoot scripts). */
export function restingCard(scene: CardScene, rng: Rng, now: number, index = 0): JokerCard {
  const n = scene.lands.length;
  const band = scene.lands[index % n];
  const c = createCard(scene, rng, now, 0, index % n);
  c.mode = "rest";
  c.until = Number.POSITIVE_INFINITY;
  // On one stretch of floor they lie spread out, the first on the left.
  const share = n > 1 ? 0.5 : [0.12, 0.55, 0.95][Math.floor(index / n) % 3];
  const side: -1 | 1 = index % 2 ? 1 : -1;
  c.to = restPoseAt(lerp(band.l, band.r, share), scene, rng, side);
  c.to.twist = side * (0.12 + 0.06 * index);
  c.to.yaw = side * 0.08;
  c.x = c.to.x;
  return c;
}

/** Where a card lies or will lie on the floor (null while it falls or between cards). */
export function spotOf(c: JokerCard): number | null {
  if (c.trick && (c.mode === "trick" || c.mode === "burn" || c.mode === "smoke")) return c.trick.tx;
  if (c.to && (c.mode === "settle" || c.mode === "rest" || c.mode === "trick")) return c.to.x;
  return null;
}

/** The free x in `band` nearest to `want`, at least `gap` from every taken spot (or `want` clamped). */
export function freeSpot(band: Band, want: number, taken: readonly number[], gap: number): number {
  const ok = (x: number) => taken.every((t) => Math.abs(t - x) >= gap);
  const x0 = clamp(want, band.l, band.r);
  if (ok(x0)) return x0;
  for (let d = gap * 0.25; d <= band.r - band.l + gap; d += gap * 0.25) {
    for (const x of [x0 - d, x0 + d]) if (x >= band.l && x <= band.r && ok(x)) return x;
  }
  return x0;
}

/** The air the falling card is in at (x, y): soft walls that narrow toward the landing band, and the scroll wind. */
function airAt(c: JokerCard, scene: CardScene): { u: number; v: number } {
  const p = clamp((c.y - scene.spawnY) / Math.max(1, scene.groundY - scene.spawnY), 0, 1);
  const k = smooth(0.5, 0.95, p);
  const land = scene.lands[c.landBand] ?? scene.lands[0];
  const l = lerp(scene.band.l, land.l, k);
  const r = lerp(scene.band.r, land.r, k);
  let u = 0;
  if (c.x < l) u = (l - c.x) * WALL;
  else if (c.x > r) u = (r - c.x) * WALL;
  return { u: u / SLIDE_X, v: c.lift };
}

function taken(c: JokerCard, others: readonly JokerCard[]): number[] {
  const out: number[] = [];
  for (const o of others) {
    const s = o === c ? null : spotOf(o);
    if (s !== null) out.push(s);
  }
  return out;
}

function touchDown(c: JokerCard, scene: CardScene, rng: Rng, now: number, others: readonly JokerCard[]): void {
  const phi = phiOf(c);
  const land = scene.lands[c.landBand] ?? scene.lands[0];
  const x = freeSpot(land, c.x + c.plate.u * SLIDE_X * 0.12, taken(c, others), scene.W * 1.3);
  // It tips the way it was sliding (on a phone, always away from the controls).
  const side: -1 | 1 = scene.phone ? (land.l > scene.width / 2 ? 1 : -1) : c.plate.u >= 0 ? 1 : -1;
  const to = restPoseAt(x, scene, rng, side);
  // Flop onto the face by the shorter way round.
  to.phi = phi + wrapAngle(to.phi - phi);
  to.twist = c.twist + wrapAngle(to.twist - c.twist);
  c.from = { x: c.x, phi, yaw: c.yaw, twist: c.twist, z: c.z };
  c.to = to;
  c.mode = "settle";
  c.settleAt = now;
  c.until = now + SETTLE_MS;
  c.burnCorner = rng() < 0.5 ? -1 : 1;
}

/**
 * Plans the trick for a card lying on the floor: where the flick sends it (a free
 * spot on any stretch of floor, a few card widths away), and how it sticks there.
 */
export function planTrick(c: JokerCard, scene: CardScene, rng: Rng, now: number, others: readonly JokerCard[]): Trick {
  const p = poseOf(c, scene, now);
  const W = scene.W;
  const busy = taken(c, others);
  let tx = p.x;
  for (let i = 0; i < 16; i++) {
    const band = scene.lands[Math.floor(rng() * scene.lands.length)];
    const x = lerp(band.l, band.r, rng());
    const d = Math.abs(x - p.x);
    if (d >= W * 1.6 && d <= W * 6 && busy.every((b) => Math.abs(b - x) >= W * 1.3)) {
      tx = x;
      break;
    }
  }
  // No room (a phone gutter): it hops up and sticks back down where it was.
  const dir: -1 | 1 = tx === p.x ? (rng() < 0.5 ? -1 : 1) : tx > p.x ? 1 : -1;
  const twistT = dir * lerp(0.42, 0.6, rng());
  const phiT = LEAN - scene.cam;
  // Buried a little past the foot of the hero, so it reads as stuck into the floor.
  const probe: Pose = { x: tx, y: 0, scale: 1, cam: scene.cam, yaw: 0, phi: phiT, twist: twistT };
  const ty = scene.height + scene.L * 0.08 - lowestY(probe, rotation(probe), W, scene.L);
  return { at: now, x0: p.x, y0: p.y, phi0: p.phi, yaw0: p.yaw, twist0: p.twist, hy: p.y - scene.L * 0.75, tx, ty, phiT, twistT, dir };
}

/** Advance one frame. dt in s, now in ms. `others` are the other cards in play (spots on the floor). */
export function stepCard(
  c: JokerCard,
  dt: number,
  now: number,
  scene: CardScene,
  traits: CardTraits,
  rng: Rng,
  aero: Aero,
  others: readonly JokerCard[] = []
): void {
  c.t += dt;
  switch (c.mode) {
    case "wait":
      if (now >= c.until) spawn(c, scene, rng, now, others);
      return;
    case "settle":
      if (now >= c.until) {
        c.mode = "rest";
        c.until = now + traits.restMs;
      }
      return;
    case "rest":
      if (now >= c.until) {
        c.trick = planTrick(c, scene, rng, now, others);
        c.mode = "trick";
        c.until = now + TRICK_MS;
        // The fire starts at the bottom corner that is still above the floor.
        c.burnCorner = c.trick.dir > 0 ? -1 : 1;
      }
      return;
    case "trick":
      if (now >= c.until) {
        c.mode = "burn";
        c.until = now + traits.burnMs;
      }
      return;
    case "burn":
      if (now >= c.until) {
        c.mode = "smoke";
        c.until = now + traits.smokeMs;
      }
      return;
    case "smoke":
      if (now >= c.until) {
        c.mode = "wait";
        c.until = now + lerp(traits.gapMinMs, traits.gapMaxMs, rng());
      }
      return;
    case "fall":
      break;
  }
  // The regime wanders: a few swoops of flutter, then it catches and tumbles.
  if (c.t >= c.driveAt) {
    c.driveTarget = rng() < 0.72 ? lerp(0.85, 1.5, rng()) : lerp(0, 0.45, rng());
    c.driveAt = c.t + lerp(1.1, 2.6, rng());
  }
  c.plate.drive += (c.driveTarget - c.plate.drive) * Math.min(1, dt * 1.6);
  const air = airAt(c, scene);
  // Small steps: the plate model is stiff when the card is on edge and fast.
  const n = Math.max(1, Math.ceil(dt / (1 / 120)));
  for (let i = 0; i < n; i++) stepPlate(c.plate, dt / n, aero, air.u, air.v);
  // A bat or a gust can spin it up a lot; keep it a card, not a propeller.
  c.plate.om = clamp(c.plate.om, -16, 16);
  c.x += c.plate.u * SLIDE_X * dt;
  c.y += c.plate.v * dt;
  // It turns toward where it slides; a slow wander in its own plane.
  const yawTarget = clamp(c.plate.u / (3 * scene.L), -1, 1) * 0.55;
  c.yaw += (yawTarget - c.yaw) * Math.min(1, dt * 2.2);
  c.twistV += (lerp(-0.5, 0.5, rng()) - c.twist * 0.8) * dt * 1.4;
  c.twistV *= Math.exp(-dt * 0.9);
  c.twist += c.twistV * dt;
  // Depth: the scroll wind takes it back; otherwise it drifts home.
  c.zv += -c.z * 0.6 * dt;
  c.zv *= Math.exp(-dt * 1.2);
  c.z += c.zv * dt;
  c.lift *= Math.exp(-dt * 1.3);
  // Blown up out of the top: hold it at the edge, it falls back in.
  if (c.y < scene.spawnY) {
    c.y = scene.spawnY;
    c.plate.v = Math.max(c.plate.v, 0);
  }
  if (c.plate.v > 0 && c.y > scene.groundY - scene.L) {
    const pose = poseOf(c, scene, now);
    if (lowestY(pose, rotation(pose), scene.W, scene.L) >= scene.groundY) touchDown(c, scene, rng, now, others);
  }
}

/**
 * The pointer passing a falling card: a puff of air. It spins faster (the way
 * the pointer's motion turns it) and slides away. Returns true if it hit.
 */
export function bat(
  c: JokerCard,
  now: number,
  px: number,
  py: number,
  pvx: number,
  pvy: number,
  scene: CardScene
): boolean {
  if (c.mode !== "fall" || now - c.batAt < 260) return false;
  const speed = Math.hypot(pvx, pvy);
  if (speed < 260) return false;
  const dx = c.x - px;
  const dy = c.y - py;
  const reach = scene.L * 0.95;
  if (dx * dx + dy * dy > reach * reach) return false;
  c.batAt = now;
  const k = clamp(speed / 1400, 0.25, 1);
  const L = scene.L;
  c.plate.u += clamp(pvx * 0.4, -5 * L, 5 * L) / SLIDE_X;
  c.plate.v += clamp(pvy * 0.3, -3 * L, 2 * L);
  // Torque from a push off centre: which way it spins depends on which side was hit.
  const torque = (dx * pvy - dy * pvx) / Math.max(1, Math.hypot(dx, dy) * speed);
  const dir = Math.abs(torque) > 0.15 ? Math.sign(torque) : Math.sign(c.plate.om || 1);
  c.plate.om += dir * lerp(4, 9, k);
  c.plate.drive = Math.max(c.plate.drive, 1.2);
  c.driveTarget = Math.max(c.driveTarget, 1.1);
  c.twistV += dir * 1.5 * k;
  return true;
}

/** Scrolling: a wind that takes the falling card up and back. delta = px scrolled (down +). */
export function scrollWind(c: JokerCard, delta: number, scene: CardScene): void {
  if (c.mode !== "fall") return;
  const d = clamp(delta, -200, 200);
  c.lift = clamp(c.lift - d * 7, -scene.L * 9, scene.L * 3);
  if (d > 0) {
    c.zv -= d * 2.2;
    c.plate.om += Math.sign(c.plate.om || 1) * d * 0.02;
  }
}
