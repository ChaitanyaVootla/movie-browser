/** The lamp over the title on its cable, and how the lamps of the still answer it. Pure. */
import { clamp } from "../kit";

export interface Lights {
  /** Swing of the lamp, radians, and its speed. */
  swing: number;
  push: number;
  /** Light of the lamp: 1 at rest. */
  glow: number;
  /** A loose contact: seconds left. */
  flicker: number;
  /** The four lamps of the still. */
  answer: [number, number, number, number];
  time: number;
}
export const createLights = (): Lights => ({ swing: 0, push: 0, glow: 1, flicker: 0, answer: [0, 0, 0, 0], time: 0 });

/** A knock on the title makes a lamp of the corridor blink. */
export function blink(l: Lights, i: number, by: number): void {
  const k = ((i % 4) + 4) % 4;
  l.answer[k] = Math.max(l.answer[k], clamp(by, 0, 1.2));
}

/** Returns false when all is as at rest. */
export function stepLights(l: Lights, dt: number): boolean {
  l.time += dt;
  // Small swings die sooner: a cable is stiff.
  l.push += (-l.swing * 30 - l.push * (0.9 + 1.6 * Math.exp(-(Math.abs(l.push) + Math.abs(l.swing) * 5.5) / 0.16))) * dt;
  l.swing += l.push * dt;
  const still = Math.abs(l.swing) + Math.abs(l.push) * 0.2 < 0.0035;
  if (still) l.swing = l.push = 0;
  l.flicker = Math.max(0, l.flicker - dt);
  const want = l.flicker > 0 ? (Math.sin(l.time * 61) + Math.sin(l.time * 37) > 0.1 ? 1.45 : 0.42) : 1;
  l.glow += (want - l.glow) * (1 - Math.exp(-dt * (l.flicker > 0 ? 70 : 18)));
  let busy = l.flicker > 0 || !still || Math.abs(l.glow - 1) > 0.004;
  l.answer.forEach((a, i) => {
    l.answer[i] = a < 0.006 ? 0 : a * Math.exp(-dt * 3.1);
    if (l.answer[i]) busy = true;
  });
  return busy;
}
