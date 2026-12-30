/** How a mouse holds itself, in its own units: hips and chest from the point between its hind feet, the way it looks along x. */
export interface Posture {
  /** Forward and up. */
  hips: readonly [number, number];
  chest: readonly [number, number];
  /** Pitch of chest, neck and head, radians: up is positive. */
  cp: number;
  np: number;
  hp: number;
  /** How far ahead of the hind feet the front ones stand; null = it holds them up. */
  front: number | null;
  /** Ears laid back 0..1. */
  ears: number;
  /** How high the tail is carried 0..1. */
  lift: number;
}
const base: Posture = { hips: [-11.5, 16.6], chest: [9.5, 20], cp: 0.1, np: 0.3, hp: -0.12, front: 18, ears: 0, lift: 0 };
const of = (p: Partial<Posture>): Posture => ({ ...base, ...p });
export const HUNCH = of({});
export const STAND = of({ hips: [-13.5, 17.4], chest: [12.4, 18.6], cp: 0.05, np: 0.3, hp: -0.08, front: 21.5 });
/** Frozen: low, everything pulled in, only the head up. */
export const FREEZE = of({ hips: [-12, 14.6], chest: [9.5, 16.8], cp: 0.08, np: 0.34, hp: -0.02, front: 18.5, ears: -0.1 });
/** Long and low: how it comes up to what it does not trust. */
export const STRETCH = of({ hips: [-14.5, 13.2], chest: [12.4, 12.8], cp: 0, np: 0.12, hp: 0.02, front: 22, ears: 0.12 });
export const NOSE_DOWN = of({ hips: [-12.5, 17.6], chest: [11.5, 16.4], cp: -0.25, np: -0.3, hp: -0.38, front: 20 });
export const SIT = of({ hips: [-8.4, 14.6], chest: [3.6, 33], cp: 0.98, np: 0.62, hp: 0.12, front: null });
export const TALL = of({ hips: [-5.5, 18.6], chest: [1.2, 44.6], cp: 1.2, np: 0.85, hp: 0.3, front: null, ears: -0.1 });
/** Its mouth over something on the floor, forty-four units ahead of its hind feet. */
export const GRAB = of({ hips: [-12, 17], chest: [11.5, 18.6], cp: -0.2, np: -0.22, hp: -0.34, front: 20 });
export const EAT = of({ hips: [-10, 14], chest: [2.2, 28.4], cp: 0.72, np: 0.12, hp: -0.42, front: null });
/** Ready to jump: weight over the hind feet, back round. */
export const CROUCH = of({ hips: [-13, 12.4], chest: [4.6, 14.6], cp: 0.22, np: 0.4, hp: 0.08, front: 16, ears: 0.05 });
export const mixed = (a: Posture, b: Posture, k: number): Posture => {
  const m = (x: number, y: number) => x + (y - x) * k;
  return {
    hips: [m(a.hips[0], b.hips[0]), m(a.hips[1], b.hips[1])], chest: [m(a.chest[0], b.chest[0]), m(a.chest[1], b.chest[1])],
    cp: m(a.cp, b.cp), np: m(a.np, b.np), hp: m(a.hp, b.hp), front: a.front === null || b.front === null ? b.front : m(a.front, b.front), ears: m(a.ears, b.ears), lift: m(a.lift, b.lift),
  };
};
