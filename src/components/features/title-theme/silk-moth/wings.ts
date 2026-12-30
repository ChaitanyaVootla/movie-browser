/** What drives the four wings: slow muscles at rest, strokes in flight. The hind wings follow the fore wings late, and all of them bend against the air. Pure. */
import { clamp, lerp, stepSpring, type Spring } from "../kit";
import { DOWN, stroke, type Beat } from "./flight";
import { flatWing, type Wing } from "./pose";

export interface WingAim {
  lift: number;
  sweep: number;
  /** Hind wings: how far forward (tucked under the fore wings, or drawn back to show). */
  hind: number;
  feather: number;
  /** How quick the muscles are. */
  hz: number;
  zeta: number;
  /** Trembling, radians. */
  shake: number;
}
/** At rest: broad and nearly flat, the hind wings' rings under the fore wings. */
export const SPREAD: WingAim = { lift: 0.24, sweep: -0.2, hind: 0.68, feather: 0, hz: 1.1, zeta: 0.85, shake: 0 };

export interface WingDrive {
  wings: Wing[];
  /** Per side: lift, sweep, hind sweep, feather. */
  side: { lift: Spring; sweep: Spring; hind: Spring; feather: Spring; low: number; bend: Spring[]; was: number[]; speed: number[] }[];
  /** 0 = its muscles hold the wings, 1 = they beat. */
  beating: number;
  t: number;
}
const spring = (x: number): Spring => ({ x, v: 0 });

export function newWings(aim: WingAim): WingDrive {
  return {
    // Posed at once: this is also the picture for who wants no motion.
    wings: [0, 1, 2, 3].map((i) => ({ ...flatWing(), lift: aim.lift * (i > 1 ? 0.82 : 1), sweep: i > 1 ? aim.hind : aim.sweep, bend: -0.16, curl: 0.08 })),
    side: [0, 1].map(() => ({
      lift: spring(aim.lift), sweep: spring(aim.sweep), hind: spring(aim.hind), feather: spring(aim.feather), low: aim.lift * 0.85,
      bend: [spring(0), spring(0)], was: [aim.lift, aim.lift * 0.85], speed: [0, 0],
    })),
    beating: 0,
    t: 0,
  };
}

/** Middle of the stroke and half its width in flight. */
const MEAN = 0.3;
const HALF = 0.98;

export function stepWings(d: WingDrive, dt: number, aim: WingAim, beat: Beat | null): void {
  d.t += dt;
  d.beating += ((beat ? 1 : 0) - d.beating) * (1 - Math.exp(-dt * (beat ? 26 : 9)));
  if (d.beating < 0.004) d.beating = 0;
  const k = d.beating;
  for (let s = 0; s < 2; s++) {
    const w = d.side[s];
    stepSpring(w.lift, aim.lift, dt, aim.hz, aim.zeta);
    stepSpring(w.sweep, aim.sweep, dt, aim.hz * 1.15, aim.zeta);
    stepSpring(w.hind, aim.hind, dt, aim.hz * 0.9, aim.zeta);
    stepSpring(w.feather, aim.feather, dt, aim.hz, aim.zeta);
    const shake = aim.shake * Math.sin(d.t * 85 + s * 0.5) * (0.75 + 0.25 * Math.sin(d.t * 9 + s));
    let fore = w.lift.x + shake;
    // Late and a little lower, like two sails on one mast.
    w.low += (w.lift.x * 0.82 - w.low) * (1 - Math.exp(-dt * 7.5));
    // Coming down the fore wing takes the hind wing with it: it never passes through.
    w.low = Math.min(w.low, w.lift.x * 0.88 - 0.01);
    let hind = w.low + shake * 0.55;
    let [sweep, back, feather] = [w.sweep.x, w.hind.x, w.feather.x];
    if (k > 0 && beat) {
      const u = beat.hold > 0 ? 0 : beat.u;
      const wide = HALF * beat.wide;
      fore = lerp(fore, MEAN + wide * stroke(u), k);
      hind = lerp(hind, MEAN * 0.8 + wide * 0.86 * stroke((u + 0.93) % 1), k);
      const down = u < DOWN ? Math.sin((Math.PI * u) / DOWN) : -Math.sin((Math.PI * (u - DOWN)) / (1 - DOWN));
      sweep = lerp(sweep, 0.1 + 0.2 * stroke(u) * -1, k);
      back = lerp(back, 0.16, k);
      feather = lerp(feather, -0.3 * down, k);
    }
    [fore, hind].forEach((lift, j) => {
      const v = dt > 1e-4 ? (lift - w.was[j]) / dt : w.speed[j];
      w.was[j] = lift;
      w.speed[j] += (v - w.speed[j]) * (1 - Math.exp(-dt * 60));
      const b = stepSpring(w.bend[j], -Math.tanh(w.speed[j] / 4.2), dt, lerp(4, 11, k), 0.55);
      const out = d.wings[j * 2 + s];
      out.lift = lift;
      out.sweep = j ? back : sweep;
      out.feather = j ? feather * 0.6 : feather;
      // At rest the tips hang a little under their own weight.
      out.bend = clamp(b.x * 0.58, -0.8, 0.8) - 0.16 * (1 - k);
      out.twist = b.x * 0.42;
      out.curl = clamp(b.x * 0.3, -0.4, 0.4) + 0.08 * (1 - k);
      out.ripple = b.x * 0.12;
    });
  }
}

/** The wings are still (to the eye). */
export const wingsRest = (d: WingDrive, aim: WingAim): boolean =>
  d.beating === 0 && aim.shake === 0 && d.side.every((w) => Math.abs(w.lift.x - aim.lift) < 0.012 && Math.abs(w.lift.v) < 0.03 && Math.abs(w.sweep.x - aim.sweep) < 0.012 && Math.abs(w.hind.x - aim.hind) < 0.012 && Math.abs(w.low - w.lift.x * 0.82) < 0.01 && Math.abs(w.bend[0].x) < 0.02);
