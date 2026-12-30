/** The straw hat on its cord (pure): it swings in the wind, and the cloth behind it pushes it out: it lies on the sail, never in it. */
import type { Vec3 } from "../kit/mesh/mesh";
import { ACROSS, BEFORE, DOWN, Swing, type Rig, type Sail } from "./sail";

/** Css px before the sail where the cord is made fast, times the size of the title. */
export const HOOK = 27;
/** Hung up by its rim, the crown towards us: how far it leans. */
export const LEAN = 0.42;
/** What of the hat lies behind the plane of its brim, and how wide it is at most (shares of its radius). */
const BACK = 0.04;
const WIDE = 1.04;
/** Half as thick as the rope sewn to the sail's edge; what is left between hat and cloth where they touch. */
const EDGE = 2.7;
const TOUCH = 0.8;
/** This near the cord there is no cloth. */
const CORD = 2.6;
/** The cord never points higher than this, and the hat never turns over on it. */
const MOST = 2.3;
const OVER = 0.8;
/** How far to the right the gale carries it while the sail goes by, and how far it is flung when the cloth leaves it no other place. */
const AWAY = 1.3;
const FLUNG = 1.6;

/** Turned about a point: roll in the picture, pitch towards us, yaw about the rope. */
export function about(p: Vec3, roll: number, pitch: number, yaw: number): number[] {
  const [a, b, c, d, e, f] = [Math.cos(roll), Math.sin(roll), Math.cos(pitch), Math.sin(pitch), Math.cos(yaw), Math.sin(yaw)];
  const turn = (x: number, y: number, z: number) => {
    const [x1, z1] = [x * e + z * f, -x * f + z * e];
    const [y2, z2] = [y * c - z1 * d, y * d + z1 * c];
    return [x1 * a - y2 * b, x1 * b + y2 * a, z2];
  };
  const [x, y, z, o] = [turn(1, 0, 0), turn(0, 1, 0), turn(0, 0, 1), turn(...p)];
  return [...x, 0, ...y, 0, ...z, 0, p[0] - o[0], p[1] - o[1], p[2] - o[2], 1];
}
const times = (a: number[], b: number[]) => Array.from({ length: 16 }, (_, n) => [0, 1, 2, 3].reduce((m, i) => m + a[i * 4 + (n % 4)] * b[(n >> 2) * 4 + i], 0));
export const move = (m: readonly number[], [x, y, z]: Vec3, w = 1): Vec3 => [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w];

export class Hat {
  readonly swing = new Swing(0.05, 0.05, 5.2, 1.3);
  readonly tip = new Swing(-0.12, -0.12, 7.5, 1.7);
  readonly lift = new Swing(0, 0, 5.5, 1.9);
  readonly spin = new Swing(0.16, 0.16, 4.2, 1.5);
  private readonly all = [this.swing, this.tip, this.lift, this.spin];
  /** How far the cloth holds the cord off, and how fast that changes. */
  out = 0;
  private fast = 0;
  /** 0 .. 1 = the gale carries it out to the right, past the edge of the sail. */
  away = 0;
  /** How far the cloth itself has flung it to that side. */
  private side = 0;
  private readonly home: number;
  /** The cloth near it: x, y, z and how thick it is there. */
  private readonly cloth = new Float32Array(ACROSS * DOWN * 16);
  private count = 0;

  constructor(private readonly rig: Rig, sail: Sail) {
    this.feel(sail);
    this.home = this.out = this.need() ?? 0;
  }

  /** The cord's turn and the hat's own, as the mesh needs them. */
  bones(out = this.out, side = this.side): [cord: number[], hat: number[]] {
    const { x, y, rope } = this.rig.hat;
    const z = BEFORE + HOOK * this.rig.k;
    // Streaming out in the gale it only flutters.
    const calm = (1 - 0.75 * this.away) * (1 - Math.min(1, side / 1.2));
    const [roll, lift] = [this.swing.x * calm - Math.max(AWAY * this.away, side), this.lift.x * calm];
    const cord = about([x, y, z], Math.max(-1.75, roll), Math.min(MOST, lift * 0.55 + out), 0);
    // Its lower rim lies on the cloth; the more it is lifted, the flatter it lies on it.
    const lie = Math.min(0.1, out ** 3 / 2.25 - out);
    return [cord, times(cord, about([x, y + rope, z], this.tip.x * calm, Math.max(-OVER, Math.min(OVER, lift * 0.9 + lie)), this.spin.x))];
  }

  /** The middle of the brim and the way its crown points. */
  brim(bone = this.bones()[1]): { at: Vec3; way: Vec3 } {
    const { x, y, rope, r } = this.rig.hat;
    const [c, s] = [Math.cos(LEAN), Math.sin(LEAN) * 0.5];
    const l = Math.hypot(c, s);
    return { at: move(bone, [x, y + rope + 0.97 * c * r, BEFORE + HOOK * this.rig.k - 0.97 * s * r]), way: move(bone, [0, s / l, c / l], 0) };
  }

  /** Remembers the cloth it can reach, twice as fine as its knots. */
  private feel({ at }: Sail) {
    const { x, y, rope, r } = this.rig.hat;
    const { k } = this.rig;
    const [z, far] = [BEFORE + HOOK * k, (rope + 2 * r + 16 * k) ** 2];
    let n = 0;
    for (let j = 0; j < DOWN; j++) for (let i = 0; i < ACROSS; i++) {
      const a = (j * ACROSS + i) * 3;
      if ((at[a] - x) ** 2 + (at[a + 1] - y) ** 2 + (at[a + 2] - z) ** 2 > far) continue;
      const [ri, dn] = [i < ACROSS - 1 ? 3 : 0, j < DOWN - 1 ? ACROSS * 3 : 0];
      for (const b of [a, a + ri, a + dn, a + ri + dn]) {
        for (let c = 0; c < 3; c++) this.cloth[n + c] = (at[a + c] + at[b + c]) / 2;
        this.cloth[n + 3] = i === ACROSS - 1 ? EDGE * k : 0;
        n += 4;
      }
    }
    this.count = n;
  }

  /** Is the hat clear of the cloth? Cloth before the hat counts as in it. */
  private clear(out: number, side: number): boolean {
    const { cloth, rig: { k, hat: { x: hx, y: hy, rope, r } } } = this;
    const [cord, bone] = this.bones(out, side);
    const { at: [x, y, z], way: [a, b, c] } = this.brim(bone);
    // The cord runs from the hook along its own downward way.
    const [hz, cx, cy, cz] = [BEFORE + HOOK * k, cord[4], cord[5], cord[6]];
    const [wide, back] = [WIDE * r + 4.5 * k, BACK * r];
    for (let n = 0; n < this.count; n += 4) {
      const [ox, oy, oz] = [cloth[n] - hx, cloth[n + 1] - hy, cloth[n + 2] - hz];
      const along = Math.max(0, Math.min(rope, ox * cx + oy * cy + oz * cz));
      if ((ox - cx * along) ** 2 + (oy - cy * along) ** 2 + (oz - cz * along) ** 2 < (CORD * k) ** 2) return false;
      const [dx, dy, dz, far] = [cloth[n] - x, cloth[n + 1] - y, cloth[n + 2] - z, TOUCH * k + cloth[n + 3]];
      const over = dx * a + dy * b + dz * c;
      const behind = -over - back;
      if (behind >= far) continue;
      const beside = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - over * over)) - wide;
      if (beside >= far || (beside > 0 && behind > 0 && Math.hypot(beside, behind) >= far)) continue;
      return false;
    }
    return true;
  }

  /** The least number in 0 .. `most` that will do (true), or null. */
  private least(most: number, will: (v: number) => boolean): number | null {
    if (will(0)) return 0;
    let [low, high] = [0, 0];
    while (high < most) {
      [low, high] = [high, high + most / 8];
      if (!will(high)) continue;
      for (let i = 0; i < 8; i++) {
        const mid = (low + high) / 2;
        if (will(mid)) high = mid;
        else low = mid;
      }
      return high;
    }
    return null;
  }

  /** How far the cord has to stand off so that the hat only just touches the cloth. */
  private need(side = this.side): number | null {
    return this.least(MOST, (out) => this.clear(out, side));
  }

  /** After the sail has moved. True while it swings. */
  step(dt: number, sail: Sail): boolean {
    let most = 0;
    for (const h of this.all) most = Math.max(most, h.step(dt));
    this.feel(sail);
    this.side *= Math.exp(-2.6 * dt);
    if (this.side < 0.01) this.side = 0;
    let need = this.need();
    if (need === null) {
      // No room before the cloth: out to the side.
      this.side = this.least(FLUNG, (side) => side >= this.side && this.need(side) !== null) ?? FLUNG;
      need = this.need() ?? 0;
    }
    // It falls back by its weight; the cloth throws it off, and it knocks against the cloth.
    this.fast += ((need - this.out) * 34 - this.fast * 7) * dt;
    this.out += this.fast * dt;
    if (this.out <= need) {
      const push = Math.min(5, (need - this.out) / Math.max(dt, 1 / 120));
      this.fast = Math.max(this.fast, push * 0.45);
      this.out = need;
      if (this.lift.v < 0) this.lift.v *= -0.3;
    }
    // Swung out so far that it would come down behind the cloth: back onto it.
    else if (this.out > MOST || !this.clear(this.out, this.side)) [this.out, this.fast] = [need, 0];
    const moves = sail.moving || this.away > 0 || this.side > 0 || most > 0.006 || Math.abs(this.out - this.home) + Math.abs(this.fast) * 0.2 > 0.006;
    if (!moves) {
      for (const h of this.all) h.rest();
      [this.out, this.fast] = [this.home, 0];
    }
    return moves;
  }
}
