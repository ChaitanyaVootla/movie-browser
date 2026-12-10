/**
 * The paint can and its rope, drawn once into two small canvases (our own
 * drawing: a dented one-gallon tin with a torn paper label, red paint slopped
 * over the rim and run down the side, a wire handle and a hemp rope). Nothing
 * here runs per frame: the runner moves the canvases with transforms.
 */

import { sizeCanvas } from "../kit/canvas";
import { createRng, type Rng } from "../kit/rng";
import { CAN } from "./layout";

export interface Sprite {
  /** CSS size. */
  w: number;
  h: number;
  /** The point of the sprite that sits on its anchor (the rope's top / the knot). */
  ox: number;
  oy: number;
}

const PAINT = { hi: "#f0525a", mid: "#d21f2b", low: "#96101a", edge: "#6d0a12" };

/** Twisted three-strand hemp, `length` long, hanging straight down from (ox, 0). */
export function paintRope(canvas: HTMLCanvasElement, W: number, length: number, dpr: number): Sprite | null {
  const t = Math.max(4.5, W * 0.07); // rope thickness
  const w = Math.ceil(t * 3);
  const h = Math.ceil(length + 2);
  const sized = sizeCanvas(canvas, w, h, dpr);
  if (!sized) return null;
  const { ctx } = sized;
  const rng = createRng(771);
  const cx = w / 2;
  // The body: a soft cylinder.
  const body = ctx.createLinearGradient(cx - t / 2, 0, cx + t / 2, 0);
  body.addColorStop(0, "#5d4426");
  body.addColorStop(0.3, "#b08a55");
  body.addColorStop(0.55, "#d9bd88");
  body.addColorStop(0.85, "#9a7646");
  body.addColorStop(1, "#4e391f");
  ctx.fillStyle = body;
  ctx.fillRect(cx - t / 2, 0, t, h);
  // The lay of the strands: slanted dark grooves, a light ridge beside each.
  const pitch = t * 0.95;
  ctx.lineCap = "round";
  for (let y = -t; y < h + t; y += pitch) {
    ctx.strokeStyle = "rgba(58, 40, 20, 0.6)";
    ctx.lineWidth = Math.max(0.8, t * 0.16);
    ctx.beginPath();
    ctx.moveTo(cx - t / 2, y + t * 0.75);
    ctx.quadraticCurveTo(cx, y + t * 0.5, cx + t / 2, y - t * 0.1);
    ctx.stroke();
    ctx.strokeStyle = "rgba(244, 226, 180, 0.4)";
    ctx.lineWidth = Math.max(0.6, t * 0.1);
    ctx.beginPath();
    ctx.moveTo(cx - t * 0.3, y + t * 0.95);
    ctx.quadraticCurveTo(cx, y + t * 0.75, cx + t * 0.32, y + t * 0.3);
    ctx.stroke();
  }
  // Loose fibres standing off the edges.
  ctx.lineWidth = 0.6;
  for (let i = 0; i < h / 5; i++) {
    const y = rng() * h;
    const side = rng() < 0.5 ? -1 : 1;
    const len = 1.5 + rng() * t * 0.5;
    ctx.strokeStyle = `rgba(214, 190, 140, ${0.35 + rng() * 0.4})`;
    ctx.beginPath();
    ctx.moveTo(cx + side * t * 0.46, y);
    ctx.lineTo(cx + side * (t * 0.5 + len), y - 1 - rng() * 3);
    ctx.stroke();
  }
  canvas.style.visibility = "visible";
  return { w, h, ox: cx, oy: 0 };
}

interface CanGeo {
  cx: number;
  rx: number;
  ry: number;
  top: number;
  bottom: number;
  knotY: number;
}

function bodyPath(ctx: CanvasRenderingContext2D, g: CanGeo): void {
  ctx.beginPath();
  ctx.ellipse(g.cx, g.top, g.rx, g.ry, 0, Math.PI, 0); // back of the top rim
  ctx.lineTo(g.cx + g.rx, g.bottom);
  ctx.ellipse(g.cx, g.bottom, g.rx, g.ry, 0, 0, Math.PI); // front of the bottom rim
  ctx.closePath();
}

/** y of the front of an ellipse rim at horizontal offset dx from its centre. */
const rimY = (g: CanGeo, cy: number, dx: number) => cy + g.ry * Math.sqrt(Math.max(0, 1 - (dx / g.rx) ** 2));

function drip(ctx: CanvasRenderingContext2D, x: number, y0: number, len: number, wd: number): void {
  // A run of paint: narrow neck, a heavy rounded end.
  const r = wd * 0.62;
  ctx.beginPath();
  ctx.moveTo(x - wd * 0.7, y0);
  ctx.bezierCurveTo(x - wd * 0.45, y0 + len * 0.3, x - wd * 0.42, y0 + len * 0.6, x - r, y0 + len - r);
  ctx.arc(x, y0 + len - r, r, Math.PI, 0, true);
  ctx.bezierCurveTo(x + wd * 0.42, y0 + len * 0.6, x + wd * 0.45, y0 + len * 0.3, x + wd * 0.7, y0);
  ctx.closePath();
}

function paintFill(ctx: CanvasRenderingContext2D, x0: number, x1: number): CanvasGradient {
  const gr = ctx.createLinearGradient(x0, 0, x1, 0);
  gr.addColorStop(0, PAINT.low);
  gr.addColorStop(0.28, PAINT.mid);
  gr.addColorStop(0.42, PAINT.hi);
  gr.addColorStop(0.6, PAINT.mid);
  gr.addColorStop(1, PAINT.edge);
  return gr;
}

function label(ctx: CanvasRenderingContext2D, g: CanGeo, rng: Rng): void {
  const H = g.bottom - g.top;
  const y0 = g.top + H * 0.2;
  const y1 = g.bottom - H * 0.13;
  ctx.save();
  bodyPath(ctx, g);
  ctx.clip();
  // The paper, wrapped: its edges follow the rim's curve; a corner is torn away.
  ctx.beginPath();
  ctx.moveTo(g.cx - g.rx, y0);
  ctx.ellipse(g.cx, y0, g.rx, g.ry, 0, Math.PI, 0, true);
  ctx.lineTo(g.cx + g.rx, y1 - H * 0.2);
  // the tear, lower right
  let tx = g.cx + g.rx;
  let ty = y1 - H * 0.2;
  for (let i = 0; i < 7; i++) {
    tx -= g.rx * (0.05 + rng() * 0.06);
    ty += H * (0.02 + rng() * 0.04);
    ctx.lineTo(tx, ty);
  }
  ctx.lineTo(tx - g.rx * 0.04, rimY(g, y1, tx - g.cx));
  ctx.ellipse(g.cx, y1, g.rx, g.ry, 0, Math.acos(Math.min(1, (tx - g.cx) / g.rx)), Math.PI);
  ctx.closePath();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = "#e6dcc3";
  ctx.fillRect(g.cx - g.rx, y0 - g.ry, g.rx * 2, y1 - y0 + g.ry * 3);
  // A deep green band, curved with the can.
  const bandTop = y0 + (y1 - y0) * 0.1;
  const bandH = (y1 - y0) * 0.34;
  ctx.fillStyle = "#1d5a37";
  ctx.beginPath();
  ctx.ellipse(g.cx, bandTop, g.rx, g.ry, 0, Math.PI, 0, true);
  ctx.lineTo(g.cx + g.rx, bandTop + bandH);
  ctx.ellipse(g.cx, bandTop + bandH, g.rx, g.ry, 0, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  // A cream oval on the band with the colour chip (the red inside the can).
  const oy = bandTop + bandH * 0.5 + g.ry * 0.9;
  ctx.fillStyle = "#efe7d2";
  ctx.beginPath();
  ctx.ellipse(g.cx - g.rx * 0.12, oy, g.rx * 0.46, bandH * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PAINT.mid;
  ctx.beginPath();
  ctx.ellipse(g.cx - g.rx * 0.12, oy, g.rx * 0.2, bandH * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  // Lines of small print, too small to read.
  ctx.fillStyle = "rgba(60, 56, 48, 0.55)";
  const py = bandTop + bandH + g.ry + (y1 - bandTop - bandH) * 0.25;
  for (let i = 0; i < 4; i++) {
    const wd = g.rx * (0.9 - i * 0.16 + rng() * 0.1);
    const yy = py + i * (y1 - y0) * 0.085 + g.ry * 0.3;
    ctx.fillRect(g.cx - g.rx * 0.6, yy, wd, Math.max(1, (y1 - y0) * 0.025));
  }
  // Age: foxing and scuffs on the paper.
  for (let i = 0; i < 26; i++) {
    const x = g.cx + (rng() * 2 - 1) * g.rx;
    const y = y0 + rng() * (y1 - y0 + g.ry);
    const r = 1 + rng() * g.rx * 0.09;
    ctx.fillStyle = rng() < 0.6 ? `rgba(120, 92, 48, ${0.05 + rng() * 0.09})` : `rgba(255, 255, 255, ${0.06 + rng() * 0.1})`;
    ctx.beginPath();
    ctx.ellipse(x, y, r * (1 + rng()), r, rng() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();
}

/** The can, hanging from its knot at (ox, oy). */
export function paintCan(canvas: HTMLCanvasElement, W: number, dpr: number): Sprite | null {
  const w = Math.ceil(W * 1.5);
  const pad = W * 0.3;
  const g: CanGeo = { cx: w / 2, rx: W / 2, ry: W * 0.085, knotY: pad, top: pad + CAN.bail * W, bottom: pad + (CAN.bail + CAN.body) * W };
  const h = Math.ceil(g.bottom + g.ry + W * 0.26);
  const sized = sizeCanvas(canvas, w, h, dpr);
  if (!sized) return null;
  const { ctx } = sized;
  const rng = createRng(1990);
  const H = g.bottom - g.top;
  const earY = g.top + H * 0.13;

  // ---- the wire handle (behind the rim where it meets the ears) ----
  const bail = () => {
    ctx.beginPath();
    ctx.moveTo(g.cx - g.rx - W * 0.03, earY);
    ctx.bezierCurveTo(g.cx - g.rx - W * 0.06, g.top - CAN.bail * W * 0.55, g.cx - W * 0.2, g.knotY + W * 0.02, g.cx, g.knotY);
    ctx.bezierCurveTo(g.cx + W * 0.2, g.knotY + W * 0.02, g.cx + g.rx + W * 0.06, g.top - CAN.bail * W * 0.55, g.cx + g.rx + W * 0.03, earY);
  };
  ctx.lineCap = "round";
  ctx.strokeStyle = "#2c2f33";
  ctx.lineWidth = Math.max(1.8, W * 0.028);
  bail();
  ctx.stroke();
  ctx.strokeStyle = "rgba(214, 220, 226, 0.75)";
  ctx.lineWidth = Math.max(0.7, W * 0.009);
  ctx.save();
  ctx.translate(-0.6, -0.6);
  bail();
  ctx.stroke();
  ctx.restore();

  // ---- the tin body ----
  bodyPath(ctx, g);
  const metal = ctx.createLinearGradient(g.cx - g.rx, 0, g.cx + g.rx, 0);
  metal.addColorStop(0, "#474a4f");
  metal.addColorStop(0.1, "#7d8389");
  metal.addColorStop(0.27, "#d3d7da");
  metal.addColorStop(0.36, "#eceeef");
  metal.addColorStop(0.5, "#a4a9ae");
  metal.addColorStop(0.74, "#6c7177");
  metal.addColorStop(0.9, "#8f959b");
  metal.addColorStop(1, "#3c3f44");
  ctx.fillStyle = metal;
  ctx.fill();
  ctx.save();
  bodyPath(ctx, g);
  ctx.clip();
  // Brushed streaks, tarnish, a couple of dents.
  for (let i = 0; i < 46; i++) {
    const x = g.cx + (rng() * 2 - 1) * g.rx;
    ctx.fillStyle = rng() < 0.5 ? `rgba(255,255,255,${0.02 + rng() * 0.05})` : `rgba(0,0,0,${0.02 + rng() * 0.05})`;
    ctx.fillRect(x, g.top - g.ry, 0.6 + rng() * 1.6, H + g.ry * 2);
  }
  for (let i = 0; i < 9; i++) {
    const x = g.cx + (rng() * 2 - 1) * g.rx * 0.9;
    const y = g.bottom - rng() * H * 0.22;
    const r = W * (0.05 + rng() * 0.1);
    const t = ctx.createRadialGradient(x, y, 0, x, y, r);
    t.addColorStop(0, `rgba(122, 74, 34, ${0.2 + rng() * 0.2})`);
    t.addColorStop(1, "rgba(122, 74, 34, 0)");
    ctx.fillStyle = t;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (const [dx, dy, r] of [
    [-0.26, 0.86, 0.13],
    [0.3, 0.12, 0.1],
  ] as const) {
    const x = g.cx + dx * W;
    const y = g.top + dy * H;
    const d = ctx.createRadialGradient(x - r * W * 0.3, y - r * W * 0.3, 0, x, y, r * W);
    d.addColorStop(0, "rgba(0,0,0,0.26)");
    d.addColorStop(0.7, "rgba(0,0,0,0.05)");
    d.addColorStop(1, "rgba(255,255,255,0.1)");
    ctx.fillStyle = d;
    ctx.beginPath();
    ctx.ellipse(x, y, r * W, r * W * 0.7, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  label(ctx, g, rng);

  // The label takes the can's roundness: shade over everything on the body.
  ctx.save();
  bodyPath(ctx, g);
  ctx.clip();
  const round = ctx.createLinearGradient(g.cx - g.rx, 0, g.cx + g.rx, 0);
  round.addColorStop(0, "rgba(0,0,0,0.5)");
  round.addColorStop(0.18, "rgba(0,0,0,0.12)");
  round.addColorStop(0.34, "rgba(255,255,255,0.16)");
  round.addColorStop(0.55, "rgba(0,0,0,0.04)");
  round.addColorStop(0.82, "rgba(0,0,0,0.3)");
  round.addColorStop(1, "rgba(0,0,0,0.58)");
  ctx.fillStyle = round;
  ctx.fillRect(g.cx - g.rx, g.top - g.ry, g.rx * 2, H + g.ry * 2);
  // Rolled beads at the top and the bottom.
  for (const [cy, a] of [
    [g.top + H * 0.035, 1],
    [g.bottom - H * 0.04, 1],
    [g.bottom - H * 0.012, 0.7],
  ] as const) {
    ctx.strokeStyle = `rgba(20, 22, 26, ${0.45 * a})`;
    ctx.lineWidth = Math.max(1, W * 0.014);
    ctx.beginPath();
    ctx.ellipse(g.cx, cy, g.rx, g.ry, 0, 0, Math.PI);
    ctx.stroke();
    ctx.strokeStyle = `rgba(245, 247, 250, ${0.5 * a})`;
    ctx.lineWidth = Math.max(0.6, W * 0.008);
    ctx.beginPath();
    ctx.ellipse(g.cx, cy - W * 0.012, g.rx, g.ry, 0, 0.25, Math.PI - 0.9);
    ctx.stroke();
  }
  ctx.restore();

  // ---- the top: rim ring, the lid pressed in, paint slopped across it ----
  ctx.fillStyle = "#8d9399";
  ctx.beginPath();
  ctx.ellipse(g.cx, g.top, g.rx, g.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  const lid = ctx.createLinearGradient(g.cx - g.rx, 0, g.cx + g.rx, 0);
  lid.addColorStop(0, "#5b6066");
  lid.addColorStop(0.4, "#c6cace");
  lid.addColorStop(1, "#555a60");
  ctx.fillStyle = "#33363b";
  ctx.beginPath();
  ctx.ellipse(g.cx, g.top + g.ry * 0.06, g.rx * 0.86, g.ry * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = lid;
  ctx.beginPath();
  ctx.ellipse(g.cx, g.top + g.ry * 0.14, g.rx * 0.8, g.ry * 0.74, 0, 0, Math.PI * 2);
  ctx.fill();
  // The puddle on the lid, reaching the front rim.
  ctx.fillStyle = paintFill(ctx, g.cx - g.rx, g.cx + g.rx);
  ctx.beginPath();
  ctx.ellipse(g.cx - g.rx * 0.08, g.top + g.ry * 0.3, g.rx * 0.82, g.ry * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(245, 247, 250, 0.7)";
  ctx.lineWidth = Math.max(0.7, W * 0.01);
  ctx.beginPath();
  ctx.ellipse(g.cx, g.top, g.rx - 0.5, g.ry, 0, Math.PI * 1.08, Math.PI * 1.7);
  ctx.stroke();

  // ---- paint over the front rim and down the side ----
  const runs: [number, number, number][] = [
    // offset from centre (can widths), length (body heights), width (can widths)
    [-0.4, 0.3, 0.05],
    [-0.29, 0.62, 0.062],
    [-0.17, 0.2, 0.045],
    [-0.05, 0.86, 0.07],
    [0.07, 0.4, 0.05],
    [0.19, 1.06, 0.058],
    [0.29, 0.16, 0.04],
    [0.4, 0.34, 0.045],
  ];
  ctx.fillStyle = paintFill(ctx, g.cx - g.rx, g.cx + g.rx);
  // The band of paint that came over the rim, its lower edge uneven.
  ctx.beginPath();
  ctx.ellipse(g.cx, g.top, g.rx * 0.985, g.ry, 0, Math.PI * 0.93, Math.PI * 0.07, true);
  for (let i = 0; i <= 24; i++) {
    const dx = g.rx * 0.98 * (1 - (i / 24) * 2);
    ctx.lineTo(g.cx + dx, rimY(g, g.top, dx) + H * (0.05 + 0.035 * Math.sin(i * 1.7) + rng() * 0.02));
  }
  ctx.closePath();
  ctx.fill();
  for (const [dx, len, wd] of runs) {
    const x = g.cx + dx * W;
    drip(ctx, x, rimY(g, g.top, dx * W) + H * 0.03, len * H, wd * W);
    ctx.fill();
  }
  // Wet light on the runs' ends and along the rim.
  ctx.fillStyle = "rgba(255, 236, 232, 0.75)";
  for (const [dx, len, wd] of runs) {
    const x = g.cx + dx * W - wd * W * 0.2;
    const y = rimY(g, g.top, dx * W) + H * 0.03 + len * H - wd * W * 0.75;
    ctx.beginPath();
    ctx.ellipse(x, y, wd * W * 0.14, wd * W * 0.24, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(255, 214, 208, 0.55)";
  ctx.lineWidth = Math.max(0.7, W * 0.012);
  ctx.beginPath();
  ctx.ellipse(g.cx, g.top + H * 0.012, g.rx * 0.9, g.ry, 0, Math.PI * 0.62, Math.PI * 0.84);
  ctx.stroke();
  // Old splashes of white from another job.
  for (let i = 0; i < 7; i++) {
    const x = g.cx + (rng() * 2 - 1) * g.rx * 0.85;
    const y = g.top + H * (0.5 + rng() * 0.45);
    ctx.fillStyle = `rgba(238, 234, 222, ${0.5 + rng() * 0.35})`;
    ctx.beginPath();
    ctx.ellipse(x, y, W * (0.008 + rng() * 0.018), W * (0.008 + rng() * 0.03), rng(), 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- the ears the handle hooks into ----
  for (const s of [-1, 1]) {
    const x = g.cx + s * (g.rx + W * 0.012);
    const e = ctx.createRadialGradient(x - W * 0.012, earY - W * 0.012, 0, x, earY, W * 0.05);
    e.addColorStop(0, "#e2e5e8");
    e.addColorStop(0.6, "#7d8389");
    e.addColorStop(1, "#2f3236");
    ctx.fillStyle = e;
    ctx.beginPath();
    ctx.arc(x, earY, W * 0.046, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1d1f22";
    ctx.beginPath();
    ctx.arc(x, earY, W * 0.014, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- the knot on the handle, and the rope's loose end ----
  const t = Math.max(4.5, W * 0.07);
  const rope = (x0: number, y0: number, x1: number, y1: number, wd: number) => {
    ctx.lineCap = "round";
    ctx.strokeStyle = "#4e391f";
    ctx.lineWidth = wd + 1.4;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.strokeStyle = "#b08a55";
    ctx.lineWidth = wd;
    ctx.stroke();
    ctx.strokeStyle = "rgba(236, 214, 164, 0.7)";
    ctx.lineWidth = wd * 0.32;
    ctx.beginPath();
    ctx.moveTo(x0 - wd * 0.12, y0 - wd * 0.12);
    ctx.lineTo(x1 - wd * 0.12, y1 - wd * 0.12);
    ctx.stroke();
  };
  // loose end, hanging off to the left, frayed
  rope(g.cx - t * 0.2, g.knotY, g.cx - t * 1.5, g.knotY + W * 0.2, t * 0.9);
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 6; i++) {
    ctx.strokeStyle = `rgba(214, 190, 140, ${0.5 + rng() * 0.4})`;
    ctx.beginPath();
    ctx.moveTo(g.cx - t * 1.5, g.knotY + W * 0.2);
    ctx.lineTo(g.cx - t * 1.5 + (rng() - 0.6) * t * 1.6, g.knotY + W * 0.2 + t * (0.5 + rng() * 0.9));
    ctx.stroke();
  }
  // three turns round the wire
  for (let i = 0; i < 3; i++) {
    const y = g.knotY - t * 0.5 + i * t * 0.62;
    rope(g.cx - t * 0.95, y + t * 0.18, g.cx + t * 0.95, y - t * 0.18, t * 0.8);
  }
  canvas.style.visibility = "visible";
  return { w, h, ox: g.cx, oy: g.knotY };
}
