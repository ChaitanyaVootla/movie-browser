/** X-ray plate: the vessels of the lungs, drawn once. Red: when the contrast medium gets there. Green: artery or vein. Blue: the lead letter of the film. */
import { createRng } from "../kit/rng";

/** The chest picture reaches this far from its middle (units of the body). */
export const REACH = { x: 1.18, y: 1.08 };

/** How far out the lung goes at this height, and how far in. */
export function inLung(x: number, y: number): boolean {
  const side = Math.abs(x);
  if (y < -0.86 || y > (x < 0 ? 0.74 : 0.82)) return false;
  const out = 0.75 * Math.min(1, Math.sqrt(Math.max(0, (y + 0.88) / 0.62)));
  const dome = 0.8 - 2.2 * Math.max(0, Math.abs(side - 0.36) - 0.05) ** 2;
  const heart = x > 0 ? 0.13 + 0.3 * Math.exp(-(((y - 0.48) / 0.3) ** 2)) : 0.12 + 0.07 * Math.exp(-(((y - 0.45) / 0.25) ** 2));
  return side < out - 0.02 && side > heart - 0.05 && y < dome;
}

export function drawVessels(size: { w: number; h: number }): HTMLCanvasElement | null {
  const canvas = document.createElement("canvas");
  canvas.width = size.w;
  canvas.height = size.h;
  const c = canvas.getContext("2d");
  if (!c) return null;
  const rng = createRng(23);
  const unit = size.w / (2 * REACH.x);
  const at = (x: number, y: number): [number, number] => [(x + REACH.x) * unit, (y + REACH.y) * (size.h / (2 * REACH.y))];
  c.lineCap = "round";
  const piece = (x0: number, y0: number, x1: number, y1: number, w: number, t: number, vein: boolean) => {
    c.strokeStyle = `rgb(${Math.round(Math.min(1, t) * 255)},${vein ? 255 : 0},0)`;
    // Thin ones are faint, not thick.
    c.globalAlpha = Math.min(1, 0.16 + w / 0.0085);
    c.lineWidth = Math.max(1.3, w * unit);
    c.beginPath();
    c.moveTo(...at(x0, y0));
    c.lineTo(...at(x1, y1));
    c.stroke();
  };
  const grow = (x: number, y: number, a: number, w: number, t: number, depth: number, vein: boolean): void => {
    const long = (0.1 + 0.11 * rng()) * (depth === 0 ? 1.15 : 1);
    const turn = (rng() - 0.5) * 1.1;
    const n = 7;
    for (let i = 0; i < n; i++) {
      const b = a + (turn * i) / n;
      const [nx, ny] = [x + (Math.cos(b) * long) / n, y + (Math.sin(b) * long) / n];
      if (depth > 0 && !inLung(nx, ny)) return;
      piece(x, y, nx, ny, w * (1 - (0.25 * i) / n), t, vein);
      [x, y, t] = [nx, ny, t + long / n / 1.05];
    }
    if (w < 0.0012 || depth > 7) return;
    const b = a + turn;
    grow(x, y, b + 0.16 + 0.3 * rng(), w * (0.62 + 0.16 * rng()), t, depth + 1, vein);
    grow(x, y, b - 0.16 - 0.3 * rng(), w * (0.62 + 0.16 * rng()), t, depth + 1, vein);
    if (depth > 1 && rng() < 0.4) grow(x, y, b + (rng() - 0.5) * 2, w * 0.5, t, depth + 2, vein);
  };
  for (const vein of [true, false]) {
    for (const side of [-1, 1]) {
      const [hx, hy] = [side * 0.15, (side > 0 ? -0.06 : 0) + (vein ? 0.1 : 0)];
      // From the heart to where the vessels enter the lung.
      for (let i = 0; i < 12; i++) {
        const u = i / 12;
        piece(0.06 + (hx - 0.06) * u, 0.24 + (hy - 0.24) * u - 0.05 * Math.sin(u * 3.1), 0.06 + (hx - 0.06) * (u + 0.09), 0.24 + (hy - 0.24) * (u + 0.09) - 0.05 * Math.sin((u + 0.09) * 3.1), 0.03, u * 0.12, vein);
      }
      const fan = vein ? 7 : 8;
      for (let i = 0; i < fan; i++) {
        const down = -1.35 + (2.85 * (i + (vein ? 0.5 : 0.1))) / fan;
        grow(hx, hy, side > 0 ? down : Math.PI - down, vein ? 0.013 : 0.0155, 0.12, 0, vein);
      }
    }
  }
  c.globalAlpha = 1;
  c.fillStyle = "rgb(0,0,255)";
  c.font = `700 ${Math.round(0.105 * unit)}px Arial, sans-serif`;
  c.fillText("R", ...at(-0.84, -0.80));
  return canvas;
}
