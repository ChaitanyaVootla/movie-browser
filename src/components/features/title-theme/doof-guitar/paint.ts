/** What is drawn on 2D canvases: the bungee cords (once), the strings (while they ring), the pilot light (once). */
import { createRng } from "../kit";
import { GUITAR } from "./guitar.glsl";

/** Where object point (x, y, z) lands, in object units on the picture plane, for the shader's camera at `cam`. `m` = `rotation(...)`. */
export function project(m: readonly number[], x: number, y: number, z: number, cam: number): { x: number; y: number } {
  const wx = m[0] * x + m[1] * y + m[2] * z;
  const wy = m[3] * x + m[4] * y + m[5] * z;
  const wz = m[6] * x + m[7] * y + m[8] * z;
  const k = cam / (cam - wz);
  return { x: wx * k, y: wy * k };
}

interface StringLine {
  y0: number;
  x1: number;
  y1: number;
  gauge: number;
}
/** Four strings on the short neck, four fat ones on the long neck. */
export const STRINGS: readonly StringLine[] = [1, -1].flatMap((side) => {
  const len = side > 0 ? GUITAR.nut[0] : GUITAR.nut[1];
  return [-1.5, -0.5, 0.5, 1.5].map((i) => ({
    y0: side * (GUITAR.pocket - GUITAR.slope * 0.16) + i * 0.024,
    x1: -0.2 + len + 0.12,
    y1: side * (GUITAR.pocket + GUITAR.slope * (len + 0.12)) + i * 0.019,
    gauge: side > 0 ? 0.5 : 0.85,
  }));
});

/** The strings over the guitar; `ring` 0..1 = how hard they swing (a struck string is a blur between its two ends). */
export function paintStrings(ctx: CanvasRenderingContext2D, m: readonly number[], cam: number, unit: number, ring: number, fire: number): void {
  for (const s of STRINGS) {
    const a = project(m, GUITAR.bridge, s.y0, 0.125, cam);
    const b = project(m, s.x1, s.y1, 0.118, cam);
    const [ax, ay, bx, by] = [a.x * unit, -a.y * unit, b.x * unit, -b.y * unit];
    const nx = (ay - by) / Math.hypot(bx - ax, by - ay);
    const ny = (bx - ax) / Math.hypot(bx - ax, by - ay);
    const swing = ring * unit * 0.052 * (s.gauge > 0.6 ? 1.15 : 0.8);
    const [cx, cy] = [ax + (bx - ax) * 0.42, ay + (by - ay) * 0.42];
    const hot = `rgb(${200 + 55 * fire},${188 + 20 * fire},${164 - 40 * fire})`;
    if (swing > 0.4) {
      ctx.fillStyle = hot;
      ctx.globalAlpha = 0.2;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo(cx + nx * swing * 2, cy + ny * swing * 2, bx, by);
      ctx.quadraticCurveTo(cx - nx * swing * 2, cy - ny * swing * 2, ax, ay);
      ctx.fill();
    }
    ctx.strokeStyle = hot;
    ctx.lineWidth = s.gauge;
    for (const side of swing > 0.4 ? [-1, 1] : [0]) {
      ctx.globalAlpha = side === 0 ? 0.62 : 0.3;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo(cx + side * nx * swing * 2, cy + side * ny * swing * 2, bx, by);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

/** One bungee cord, hanging straight down `len` px from the canvas's top middle: a woven sheath, frayed, a bent hook at its end. Stretching the canvas stretches the weave. */
export function paintCord(ctx: CanvasRenderingContext2D, cx: number, len: number, w: number, seed: number): void {
  const rng = createRng(seed);
  const shade = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
  shade.addColorStop(0, "#0a0908");
  shade.addColorStop(0.45, "#2b241d");
  shade.addColorStop(0.75, "#54432f");
  shade.addColorStop(1, "#171310");
  ctx.fillStyle = shade;
  ctx.fillRect(cx - w / 2, 0, w, len);
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - w / 2, 0, w, len);
  ctx.clip();
  ctx.lineWidth = Math.max(0.5, w * 0.2);
  for (let y = -w; y < len + w; y += w * 0.62) {
    const worn = 0.35 + 0.65 * rng();
    ctx.strokeStyle = `rgba(214,150,62,${(0.5 * worn).toFixed(2)})`;
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, y);
    ctx.lineTo(cx + w / 2, y + w * 0.8);
    ctx.stroke();
    ctx.strokeStyle = `rgba(6,5,4,${(0.7 * worn).toFixed(2)})`;
    ctx.beginPath();
    ctx.moveTo(cx + w / 2, y + w * 0.3);
    ctx.lineTo(cx - w / 2, y + w * 1.1);
    ctx.stroke();
  }
  ctx.restore();
  ctx.lineWidth = 0.4;
  for (let i = 0; i < 26; i++) {
    const y = len * (0.2 + 0.8 * rng());
    const side = rng() < 0.5 ? -1 : 1;
    ctx.strokeStyle = `rgba(190,150,96,${(0.25 + 0.4 * rng()).toFixed(2)})`;
    ctx.beginPath();
    ctx.moveTo(cx + (side * w) / 2, y);
    ctx.lineTo(cx + side * (w / 2 + 0.6 + 1.8 * rng()), y + 1 + 3 * rng());
    ctx.stroke();
  }
}

/** The hook and the wire lashing where a cord meets the guitar; painted round (0, 0) = the hook point. */
export function paintHook(ctx: CanvasRenderingContext2D, w: number): void {
  ctx.lineCap = "round";
  for (const [color, lw, off] of [
    ["#0c0a08", w * 0.62, 0.5],
    ["#4a4038", w * 0.42, 0],
    ["#a58c6a", w * 0.13, -w * 0.12],
  ] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(off, -w * 2.6);
    ctx.lineTo(off, -w * 1.1);
    ctx.arc(off - w * 0.72, -w * 0.5, w * 0.92, -0.7, Math.PI * 0.98);
    ctx.stroke();
  }
  ctx.fillStyle = "#1a1512";
  ctx.fillRect(-w * 0.72, -w * 4.4, w * 1.44, w * 2);
  ctx.fillStyle = "rgba(196,150,92,0.4)";
  for (let i = 0; i < 4; i++) ctx.fillRect(-w * 0.72, -w * (4.3 - i * 0.5), w * 1.44, w * 0.14);
}

/** The pilot light at the burner's mouth: a small gas flame leaning up, blue at its root. (x, y) = its root. */
export function paintPilot(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  const tongue = (k: number, color: string, alpha: number) => {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x - s * 0.1, y + s * 0.2 * k);
    ctx.bezierCurveTo(x + s * 0.55 * k, y + s * 0.3 * k, x + s * 0.8 * k, y - s * 0.4 * k, x + s * 0.72 * k, y - s * 1.35 * k);
    ctx.bezierCurveTo(x + s * 0.35 * k, y - s * 0.7 * k, x - s * 0.05, y - s * 0.55 * k, x - s * 0.1, y + s * 0.2 * k);
    ctx.fill();
  };
  const g = ctx.createRadialGradient(x + s * 0.4, y - s * 0.4, 0, x + s * 0.4, y - s * 0.4, s * 2.3);
  g.addColorStop(0, "rgba(255,150,50,0.42)");
  g.addColorStop(0.4, "rgba(255,110,30,0.12)");
  g.addColorStop(1, "rgba(255,90,20,0)");
  ctx.fillStyle = g;
  ctx.fillRect(x - s * 2.4, y - s * 2.8, s * 5, s * 5);
  tongue(1.12, "rgb(255,120,28)", 0.35);
  tongue(0.95, "rgb(255,168,58)", 0.7);
  tongue(0.62, "rgb(255,232,170)", 0.9);
  ctx.globalAlpha = 0.6;
  ctx.fillStyle = "rgb(90,140,255)";
  ctx.beginPath();
  ctx.ellipse(x + s * 0.1, y, s * 0.24, s * 0.16, 0, 0, 7);
  ctx.fill();
  ctx.globalAlpha = 1;
}
