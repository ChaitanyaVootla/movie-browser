/** The measuring marks round a drawing: rulers with ticks, and their figures (our own numbers). */
import type { Line, V3 } from "./contours";
import type { OrganName } from "./organs";
import { REACH } from "./sight-gl";

interface Figure { x: number; y: number; text: string; align: "left" | "center" | "right" }
interface Frame { left: number; right: number; top: number; bottom: number; tall: string; wide: string; note: string }
const FRAMES: Record<OrganName, Frame> = {
  heart: { left: -0.86, right: 0.74, top: 1.14, bottom: -0.9, tall: "12.4 cm", wide: "8.7 cm", note: "72 / min" },
  lungs: { left: -1.1, right: 1.06, top: 0.84, bottom: -0.84, tall: "24.1 cm", wide: "26.8 cm", note: "14 / min" },
  hand: { left: -0.86, right: 0.42, top: 1.02, bottom: -1.0, tall: "18.6 cm", wide: "8.2 cm", note: "27 bones" },
};
const flat = (points: V3[], weight: number, from: number, to: number): Line => ({ points, weight, from, to, flat: true });

export function measureLines(name: OrganName): Line[] {
  const { left, right, top, bottom } = FRAMES[name];
  const x = right + 0.16, y = bottom - 0.12;
  const out = [flat([[x, bottom, 0], [x, top, 0]], 0.5, 0.1, 0.6), flat([[left, y, 0], [right, y, 0]], 0.5, 0.25, 0.7)];
  const ticks = 24;
  for (let i = 0; i <= ticks; i++) {
    const k = i / ticks, long = i % 6 === 0 ? 0.07 : i % 3 === 0 ? 0.045 : 0.025, at = 0.1 + k * 0.5;
    const ty = bottom + (top - bottom) * k;
    out.push(flat([[x, ty, 0], [x - long, ty, 0]], i % 6 ? 0.3 : 0.6, at, at + 0.03));
    if (i % 2 === 0) {
      const tx = left + (right - left) * k;
      out.push(flat([[tx, y, 0], [tx, y + long, 0]], i % 6 ? 0.3 : 0.6, 0.25 + k * 0.45, 0.28 + k * 0.45));
    }
  }
  return out;
}
const figures = (name: OrganName): Figure[] => {
  const f = FRAMES[name];
  return [
    { x: f.right + 0.16, y: f.top + 0.1, text: f.tall, align: "center" },
    { x: f.left, y: f.bottom - 0.24, text: f.wide, align: "left" },
    { x: f.left, y: f.top - 0.02, text: f.note, align: "left" },
  ];
};
/** Writes the figures once; the canvas only fades after that. */
export function paintFigures(canvas: HTMLCanvasElement, name: OrganName, side: number, dpr: number): void {
  const g = canvas.getContext("2d");
  if (!g) return;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.font = `500 ${Math.max(9.5, side * 0.036)}px ui-sans-serif, system-ui, sans-serif`;
  g.textBaseline = "middle";
  g.shadowColor = "rgba(40,170,205,.9)";
  g.shadowBlur = 5 * dpr;
  g.fillStyle = "rgba(196,240,250,.88)";
  for (const f of figures(name)) {
    g.textAlign = f.align;
    g.fillText(f.text, (f.x / REACH / 2 + 0.5) * side, (0.5 - f.y / REACH / 2) * side);
  }
}
