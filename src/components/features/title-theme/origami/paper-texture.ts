/** One sheet's skin as data: R, G, A = how worn the creases of figure 1, 2, 3 are; B = fibres, blotches, thumb marks. */
import { createRng } from "../kit";
import type { FoldMesh } from "./fold-mesh";

export const SHEET = 512;

/** Crease lines of one figure, drawn as the paper keeps them: a sharp white line, broken where it was pressed less, in a soft dent. */
function creaseLayer(ctx: CanvasRenderingContext2D, m: FoldMesh, seed: number): Uint8ClampedArray {
  const rng = createRng(seed);
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, SHEET, SHEET);
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  for (let i = 0; i < m.creases.length; i += 3) {
    const at = (v: number): [number, number] => [m.uv[v * 2] * SHEET, m.uv[v * 2 + 1] * SHEET];
    const [ax, ay] = at(m.creases[i]);
    const [bx, by] = at(m.creases[i + 1]);
    const steps = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 7));
    for (const [width, light] of [[9, 0.05], [4.5, 0.08], [1.5, 0.5]] as const) {
      ctx.lineWidth = width;
      for (let k = 0; k < steps; k++) {
        const worn = light * (0.55 + 0.6 * rng());
        ctx.strokeStyle = `rgba(255,255,255,${worn.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(ax + ((bx - ax) * k) / steps, ay + ((by - ay) * k) / steps);
        ctx.lineTo(ax + ((bx - ax) * (k + 1)) / steps + (rng() - 0.5) * 0.7, ay + ((by - ay) * (k + 1)) / steps + (rng() - 0.5) * 0.7);
        ctx.stroke();
      }
    }
  }
  return ctx.getImageData(0, 0, SHEET, SHEET).data;
}

function fibreLayer(ctx: CanvasRenderingContext2D): Uint8ClampedArray {
  const rng = createRng(71446);
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "rgb(128,128,128)";
  ctx.fillRect(0, 0, SHEET, SHEET);
  for (let i = 0; i < 46; i++) {
    const r = 30 + 90 * rng();
    const [x, y] = [rng() * SHEET, rng() * SHEET];
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const tone = rng() < 0.5 ? "0,0,0" : "255,255,255";
    g.addColorStop(0, `rgba(${tone},0.1)`);
    g.addColorStop(1, `rgba(${tone},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Pulp fibres: short, curled, every way.
  for (let i = 0; i < 5200; i++) {
    const [x, y] = [rng() * SHEET, rng() * SHEET];
    const a = rng() * Math.PI * 2;
    const l = 3 + 9 * rng();
    ctx.strokeStyle = `rgba(${rng() < 0.5 ? "0,0,0" : "255,255,255"},${(0.05 + 0.13 * rng()).toFixed(3)})`;
    ctx.lineWidth = 0.5 + 0.7 * rng();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (rng() - 0.5) * 4, y + Math.sin(a) * l * 0.5 + (rng() - 0.5) * 4, x + Math.cos(a) * l, y + Math.sin(a) * l);
    ctx.stroke();
  }
  // Where fingers held it: ridged, darker, half wiped.
  for (let i = 0; i < 5; i++) {
    const [x, y, turn] = [SHEET * (0.15 + 0.7 * rng()), SHEET * (0.15 + 0.7 * rng()), rng() * 3];
    for (let r = 3; r < 21; r += 2.3) {
      ctx.strokeStyle = `rgba(0,0,0,${(0.05 + 0.07 * rng()).toFixed(3)})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 0.72, r, turn, rng() * 2, 3.6 + rng() * 2.4);
      ctx.stroke();
    }
  }
  return ctx.getImageData(0, 0, SHEET, SHEET).data;
}

export function paintSheet(figures: readonly FoldMesh[]): Uint8Array | null {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SHEET;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  const [r, g, a] = figures.map((m, i) => creaseLayer(ctx, m, 11 + i));
  const b = fibreLayer(ctx);
  const out = new Uint8Array(SHEET * SHEET * 4);
  for (let i = 0; i < out.length; i += 4) {
    out[i] = r[i];
    out[i + 1] = g[i];
    out[i + 2] = b[i];
    out[i + 3] = a[i];
  }
  return out;
}
