/** The space the locket is modelled in. Units: the case is about 1.3 high, y = 0 its middle; it hangs from HANG. */
export const HANG = 1.02;
export const BOTTOM = -0.69;
/** The body on screen, units (chain included). */
export const BODY = { w: 1.3, h: HANG - BOTTOM };
export const VIEW = { w: 2.1, h: 2.04, y: 0.23 };
export const CAM = 6;
/** Hinge on the left; the lid turns about this line. */
export const HINGE_X = -0.585;
/** The smoke's own canvas: units wide and high, and its middle (the open edge). */
export const SMOKE = { size: 4.4, x: 0.5, y: 0.02 };

export interface Stone {
  x: number;
  y: number;
  r: number;
}
/** Our own snake: two and a half bends from a broad head to a tail that curls under. Stones evenly along it, smaller to the tail. */
export function snake(count = 15): Stone[] {
  const at = (t: number) => {
    const swing = 0.215 * (0.62 + 0.38 * Math.sin(Math.PI * Math.min(1, t * 1.15)));
    return { x: swing * Math.sin(2 * Math.PI * (t * 1.22 + 0.07)) - 0.01, y: 0.335 - 0.68 * t + 0.05 * Math.sin(2 * Math.PI * t * 2.44) };
  };
  const steps = 600;
  const path = Array.from({ length: steps + 1 }, (_, i) => at(i / steps));
  const along = [0];
  for (let i = 1; i <= steps; i++) along.push(along[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y));
  const radius = (k: number) => (k === 0 ? 0.058 : 0.047 - 0.022 * (k / (count - 1)));
  // Spacing follows the size, so the settings touch all the way down.
  const gaps = Array.from({ length: count - 1 }, (_, k) => radius(k) + radius(k + 1));
  const total = gaps.reduce((a, b) => a + b, 0);
  let want = 0;
  return Array.from({ length: count }, (_, k) => {
    if (k > 0) want += (gaps[k - 1] / total) * along[steps];
    const i = along.findIndex((d) => d >= want - 1e-9);
    const p = path[i < 0 ? steps : i];
    return { x: p.x, y: p.y, r: radius(k) };
  });
}
