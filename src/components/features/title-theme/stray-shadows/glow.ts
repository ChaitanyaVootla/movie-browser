/** The colour of the lamp's light: a dying wire is red long before it is dark. Linear rgb. Pure. */
import { clamp, smoothstep } from "../kit";

export function tintOf(power: number): [number, number, number] {
  const p = clamp(power, 0, 1);
  return [1, 0.13 + 0.65 * smoothstep(0, 0.85, p), 0.012 + 0.51 * smoothstep(0.08, 1, p)];
}
/** How much light it gives: far less than its glow. */
export const lightOfPower = (power: number): number => clamp(power, 0, 1) ** 1.6;
/** Seen from below: the shade shows its white side. */
export const LOOK_UP = 0.27;
