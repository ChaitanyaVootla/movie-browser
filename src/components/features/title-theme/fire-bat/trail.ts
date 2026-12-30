/** The spilled fuel as a picture: how wet each spot is (red) and where it catches the light (green). Painted once. */
import { between, createRng } from "../kit";
import type { FuelLine } from "./line";

export function paintTrail(line: FuelLine, phone: boolean, dpr: number): { canvas: HTMLCanvasElement; box: [number, number, number, number] } | null {
  const pad = 9;
  let [l, t, r, b] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < line.n; i++) {
    l = Math.min(l, line.at[i * 2]);
    r = Math.max(r, line.at[i * 2]);
    t = Math.min(t, line.at[i * 2 + 1]);
    b = Math.max(b, line.at[i * 2 + 1]);
  }
  const box: [number, number, number, number] = [l - pad, t - pad, r - l + 2 * pad, b - t + 2 * pad];
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(box[2] * dpr);
  canvas.height = Math.ceil(box[3] * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.scale(dpr, dpr);
  ctx.translate(-box[0], -box[1]);
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  const rng = createRng(49);
  const w = phone ? 2.5 : 3.6;
  const at = (i: number) => [line.at[i * 2], line.at[i * 2 + 1]] as const;
  for (let i = 1; i < line.n; i++) {
    const [x0, y0] = at(i - 1);
    const [x1, y1] = at(i);
    const wide = w * (0.45 + 0.75 * line.wet[i]);
    ctx.strokeStyle = "rgb(150 0 0)";
    ctx.lineWidth = wide;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    // The light runs along its upper lip, broken where the film is thin.
    const shine = line.wet[i] > 0.42 ? 0.35 + 0.65 * rng() : 0.14 * rng();
    const [dx, dy] = [x1 - x0, y1 - y0];
    const len = Math.hypot(dx, dy) || 1;
    const [ox, oy] = [(dy / len) * wide * 0.28, (-dx / len) * wide * 0.28];
    ctx.strokeStyle = `rgb(0 ${Math.round(235 * shine)} 0)`;
    ctx.lineWidth = Math.max(0.6, wide * 0.24);
    ctx.beginPath();
    ctx.moveTo(x0 + ox, y0 + oy);
    ctx.lineTo(x1 + ox, y1 + oy);
    ctx.stroke();
    // Splashes beside it.
    if (rng() < 0.3) {
      const [x, y, s] = [x1 + between(rng, -4, 4), y1 + between(rng, -1, 1) * w * 1.3, between(rng, 0.3, 0.95)];
      ctx.fillStyle = "rgb(150 0 0)";
      ctx.beginPath();
      ctx.ellipse(x, y, s * 1.5, s, 0, 0, 7);
      ctx.fill();
      ctx.fillStyle = `rgb(0 ${Math.round(between(rng, 60, 200))} 0)`;
      ctx.fillRect(x - s * 0.5, y - s * 0.7, s, 0.6);
    }
  }
  return { canvas, box };
}
