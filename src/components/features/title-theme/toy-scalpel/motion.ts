/** The toy in the unseen fingers, and what he sees: pure state. */
import { clamp, smoothstep, springAtRest, stepSpring, type Spring } from "../kit";

/** Seconds of the drawing: the pen, the look at it, the fading. */
export const DRAW = 1.9;
export const LOOK = 2.3;
export const FADE = 1.0;
/** How it is held: turned a little, tipped toward us, blade up to the right. */
export const HOLD = { yaw: -0.5, nod: 0.2, roll: -0.68 };

export interface Toy {
  /** Half turns made in the fingers so far. */
  halves: number;
  turn: Spring;
  roll: Spring;
  nod: Spring;
  /** Up, as a share of its height. */
  up: Spring;
  /** Which organ is or was seen, and since when; -1 = nothing now. */
  organ: number;
  t: number;
  /** A second look asked for while the first still hangs there. */
  again: boolean;
}
const spring = (): Spring => ({ x: 0, v: 0 });
export const createToy = (): Toy => ({ halves: 0, turn: spring(), roll: spring(), nod: spring(), up: spring(), organ: 0, t: -1, again: false });
export const seeing = (toy: Toy): boolean => toy.t >= 0;

/** The fingers turn it over. */
export function turnOver(toy: Toy, way = 1): void {
  toy.halves += way;
  toy.up.v += 0.22;
  toy.roll.v -= 0.5 * way;
}
/** He sees it. While one drawing is still being made, a click only nudges the toy. */
export function see(toy: Toy): void {
  toy.nod.v += 1.9;
  toy.roll.v -= 1.1;
  if (toy.t < 0) toy.t = 0;
  else if (toy.t > DRAW * 0.7) {
    toy.again = true;
    toy.t = Math.max(toy.t, DRAW + LOOK);
  }
}
export function stepToy(toy: Toy, dt: number, lean: { roll: number; yaw: number }, organs: number): boolean {
  const over = toy.halves * Math.PI;
  stepSpring(toy.turn, over + lean.yaw, dt, 0.95, 0.72);
  stepSpring(toy.roll, lean.roll, dt, 1.25, 0.55);
  stepSpring(toy.nod, 0, dt, 1.2, 0.5);
  stepSpring(toy.up, 0, dt, 1.1, 0.6);
  if (toy.t >= 0) {
    toy.t += dt;
    if (toy.t > DRAW + LOOK + (toy.again ? FADE * 0.45 : FADE)) {
      toy.organ = (toy.organ + 1) % organs;
      toy.t = toy.again ? 0 : -1;
      toy.again = false;
    }
  }
  return toy.t >= 0 || !(springAtRest(toy.turn, over + lean.yaw, 0.004) && springAtRest(toy.roll, lean.roll, 0.003) && springAtRest(toy.nod, 0, 0.003) && springAtRest(toy.up, 0, 0.002));
}
/** The drawing now: how far the pen is, how bright, how far turned, how much it beats. */
export function sightOf(toy: Toy, name: string): { drawn: number; light: number; turn: number; swell: number; figures: number } {
  const t = Math.max(0, toy.t);
  const drawn = clamp(t / DRAW, 0, 1);
  const end = toy.again ? FADE * 0.45 : FADE;
  const light = toy.t < 0 ? 0 : smoothstep(0, 0.12, t) * (1 - smoothstep(DRAW + LOOK, DRAW + LOOK + end, t));
  // Turns fast while it is drawn and slows to face us, never quite stopping.
  const turn = -1.75 * (1 - drawn) ** 2.2 - 0.42 + 0.66 * smoothstep(0, DRAW + LOOK + FADE, t);
  const on = smoothstep(DRAW * 0.8, DRAW, t), age = Math.max(0, t - DRAW * 0.8);
  const beat = (at: number) => Math.exp(-(((age % 0.83) - at) ** 2) / 0.0035);
  const swell = name === "heart" ? -0.045 * on * (beat(0.12) + 0.5 * beat(0.34)) : name === "lungs" ? 0.035 * on * Math.sin(age * 2.1) : 0;
  return { drawn: drawn * (2 - drawn) * 0.5 + drawn * 0.5, light, turn, swell, figures: light * smoothstep(DRAW * 0.45, DRAW * 0.9, t) };
}
