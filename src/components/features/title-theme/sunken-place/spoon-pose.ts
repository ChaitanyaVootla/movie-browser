/** How the spoon stands in the cup: its bowl in the tea, its neck on the rim, the handle towards the hand. Pure. */
import { TEA } from "./shapes";
import { add, cross, EYE, multiply, unit, type Vec } from "./view";

export interface SpoonPose {
  /** Where it leans on the rim: radians round the cup, 0 = right, growing towards us. */
  angle: number;
  /** Its speed round the cup (rad/s): it drags and digs in. */
  speed: number;
  /** Lifted off the rim towards upright before a strike (rad). */
  cocked: number;
  /** 0 = it leans on the rim, 1 = a hand holds it up while it stirs. */
  held: number;
}

/** The rim under the spoon. */
const REST: readonly [number, number] = [0.968, 1.43];
/** Its tip in the tea, leaning and held: how far out towards the handle's side, and how high over the table. */
const TIP: readonly [number, number] = [-0.2, 0.42];
const HELD_TIP: readonly [number, number] = [0.3, 0.44];
/** Held, it stands steeper than we look down: it never points at us. */
const HELD_LEAN = 1.3;

/** The spoon's matrix, and where it goes into the tea (shares of the tea's radius). */
export function spoonModel({ angle, speed, cocked, held }: SpoonPose, body: readonly number[]): { model: number[]; dip: [number, number] } {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  // Against the tea the bowl lags behind the hand.
  const lag = Math.max(-0.5, Math.min(0.5, -speed * 0.05));
  const [lc, ls] = [Math.cos(angle + lag), Math.sin(angle + lag)];
  const out = TIP[0] + (HELD_TIP[0] - TIP[0]) * held;
  const tip: Vec = [out * lc, TIP[1] + (HELD_TIP[1] - TIP[1]) * held, out * ls];
  const rest = Math.atan2(REST[1] - TIP[1], REST[0] - TIP[0]);
  const lean = rest + (HELD_LEAN - rest) * held + cocked;
  // Leaning, it goes from the tip over the rim; held, straight outwards (from the tip's place that would swing about).
  const flat = unit([c * REST[0] - TIP[0] * lc, 0, s * REST[0] - TIP[0] * ls]);
  const x: Vec = [flat[0] * Math.cos(lean), Math.sin(lean), flat[2] * Math.cos(lean)];
  // Its broad side stays turned to us, as a hand would hold it: from the side it would be a wire.
  const z = unit(cross(x, EYE));
  const y = cross(z, x);
  const local = [...x, 0, ...y, 0, ...z, 0, ...tip, 1];
  const t = (TEA.y - tip[1]) / x[1];
  const at = add(tip, x, t);
  return { model: multiply(body, local), dip: [at[0] / TEA.r, at[2] / TEA.r] };
}
