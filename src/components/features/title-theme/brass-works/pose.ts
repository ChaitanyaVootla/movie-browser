/** From the state of the movement to a place and an angle for each part; and the movement taken apart in the air. Pure. */
import { clamp, smoothstep } from "../kit";
import { type Arrangement } from "./layout";
import type { Movement } from "./movement";
import { pawlLift } from "./movement";
import { PART, PART_COUNT, pawlAt, SCREW_AT, Z } from "./parts";
import { meshTurn } from "./teeth";
import { angleOf, FIRST_LOCK, LEVER_SWING, TAU, TEETH, type Wheel } from "./train";

/** Angles at the start: every tooth in its gap, the first tooth of the escape wheel on the lever's stone. */
export function startAngles(a: Arrangement): Record<Wheel, number> {
  const d = (deg: number) => (deg * Math.PI) / 180;
  const escape = d(a.dirs.lever) + FIRST_LOCK;
  const third = meshTurn(escape, TEETH.leaf, TEETH.third, d(a.dirs.escape + 180));
  const centre = meshTurn(third, TEETH.leaf, TEETH.centre, d(a.dirs.third + 180));
  const barrel = meshTurn(centre, TEETH.leaf, TEETH.barrel, d(a.dirs.barrel));
  const hour = meshTurn(centre, TEETH.leaf, TEETH.hour, d(a.dirs.hour));
  const far = meshTurn(hour, TEETH.farLeaf, TEETH.far, d(a.dirs.far));
  return { escape, third, centre, barrel, hour, far };
}

/** Where a part's middle lies in height, for taking it apart in its order. */
const mid = (z: readonly [number, number]) => (z[0] + z[1]) / 2;
const HEIGHT: Partial<Record<number, number>> = {
  [PART.plate]: mid(Z.plate), [PART.barrel]: 13, [PART.spring]: 22, [PART.ratchet]: mid(Z.ratchet), [PART.bridge]: mid(Z.bridge), [PART.centre]: mid(Z.centre), [PART.third]: mid(Z.third),
  [PART.escape]: mid(Z.escape), [PART.lever]: mid(Z.lever), [PART.balance]: mid(Z.balance), [PART.hair]: mid(Z.hair), [PART.cock]: mid(Z.cock), [PART.thirdCock]: mid(Z.thirdCock),
  [PART.escapeCock]: mid(Z.escapeCock) + 4, [PART.leverCock]: mid(Z.leverCock), [PART.hour]: mid(Z.hour), [PART.far]: mid(Z.far), [PART.longHand]: 33, [PART.shortHand]: 60, [PART.click]: mid(Z.ratchet), [PART.hourCock]: mid(Z.hourCock),
};
const SCREW_ON: Record<(typeof SCREW_AT)[number], number> = { balance: Z.cock[1], bridge: Z.bridge[1], third: Z.thirdCock[1], escape: Z.escapeCock[1], lever: Z.leverCock[1], hour: Z.hourCock[1], click: Z.ratchet[1] };
const SPREAD = 3.3;

/** The third go, in ms. */
export const APART = { ms: 5000, open: 1050, close: 3300, shut: 4150, screw: 4700 } as const;

/** How far part `i` is out of its place at time `t` (0..1): the top goes first and comes back last. */
export function apartAt(t: number, height: number, last: boolean): number {
  const h = clamp((height + 13) / 125, 0, 1);
  const out = smoothstep(0, 1, (t - (1 - h) * 380) / (APART.open - 200));
  const from = last ? APART.shut - 60 : APART.close + h * 260;
  const home = smoothstep(0, 1, (t - from) / (last ? APART.screw - APART.shut + 60 : APART.shut - APART.close - 260));
  return out * (1 - home);
}

/** How the whole turns meanwhile: by `side` to where the order of its parts can be read, slowly on there, then round the back and home. */
export const apartTurn = (t: number, side = 0.62): number => {
  const soft = (from: number, to: number) => {
    const x = clamp((t - from) / (to - from), 0, 1);
    return x * x * x * (x * (6 * x - 15) + 10);
  };
  return side * soft(180, 1250) + 0.3 * smoothstep(0, 1, (t - 900) / 1900) + (TAU - side - 0.3) * soft(2250, 3900);
};
/** How far it has drawn together towards the middle of its place (0..1). */
export const apartDraw = (t: number): number => smoothstep(0, 1, t / 900) * (1 - smoothstep(0, 1, (t - APART.close) / 800));

export class Pose {
  readonly parts = new Float32Array(PART_COUNT * 4);
  private from: Record<Wheel, number>;
  private pawl: ReturnType<typeof pawlAt>;
  private hands = { long: -0.75, short: 0.5 };

  constructor(readonly plan: Arrangement) {
    this.from = startAngles(plan);
    this.pawl = pawlAt(plan);
  }

  /** Between two ticks only the balance moves. */
  writeBalance(m: Movement): Float32Array {
    this.parts[PART.balance * 4 + 3] = m.balance;
    return this.parts;
  }

  /** `apart` = ms into the third go, or null. */
  write(m: Movement, apart: number | null): Float32Array {
    const { at, feet } = this.plan;
    const set = (part: number, p: readonly [number, number], z: number, angle: number) => {
      const o = apart === null ? 0 : apartAt(apart, HEIGHT[part] ?? 0, false);
      const float = o * Math.sin(((apart ?? 0) / 1000) * 2.1 + part * 1.7) * 2.5;
      this.parts.set([p[0], p[1], z + o * ((HEIGHT[part] ?? 0) - 38) * SPREAD + float, angle], part * 4);
    };
    const none = [0, 0] as const;
    for (const p of [PART.plate, PART.bridge, PART.cock, PART.thirdCock, PART.escapeCock, PART.hourCock]) set(p, none, 0, 0);
    set(PART.leverCock, none, 9 * m.lifted, 0);
    for (const w of ["barrel", "centre", "third", "escape", "hour", "far"] as const) set(PART[w], at[w], 0, this.from[w] + angleOf(m.train, w));
    set(PART.spring, at.barrel, 0, m.ratchet);
    set(PART.ratchet, at.barrel, 0, this.pawl.angle + m.ratchet);
    set(PART.click, [at.barrel[0] + this.pawl.pivot[0], at.barrel[1] + this.pawl.pivot[1]], 0, 0.13 * pawlLift(m.ratchet));
    set(PART.lever, at.lever, 8 * m.lifted, -LEVER_SWING * m.lever);
    set(PART.balance, at.balance, 0, m.balance);
    set(PART.hair, at.balance, 0, 0);
    set(PART.longHand, at.hour, 0, this.hands.long + angleOf(m.train, "hour"));
    set(PART.shortHand, at.third, 0, this.hands.short + angleOf(m.train, "third"));
    SCREW_AT.forEach((name, i) => {
      const p = name === "click" ? [at.barrel[0] + this.pawl.pivot[0], at.barrel[1] + this.pawl.pivot[1]] as const : feet[name];
      const z = SCREW_ON[name];
      const on = apart === null ? 0 : apartAt(apart, z, false);
      // Out of its thread first, and back in as the last thing.
      const own = apart === null ? 0 : apartAt(apart, 112, i === 0);
      this.parts.set([p[0], p[1], z + (name === "lever" ? 9 * m.lifted : 0) + (on * (z - 38) + own * 17) * SPREAD, 0.5 + i * 1.3 + own * 15], (PART.screws + i) * 4);
    });
    return this.parts;
  }
}
