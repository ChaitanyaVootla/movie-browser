/** Lays the painted cord along the rope, the knot, the hanging coil, and its light. */
import { lerp, type Point } from "../kit";
import { coilTurns, type CoilShape, type Mote, type Slice } from "./motion";
import { TURNS, type RopeArt } from "./rope-art";

/** Px between slices. */
export const GAP = 2.5;
/** Slices are drawn together while the cord runs this straight (radians), up to so many. */
const STRAIGHT = 0.17;
const MOST = 14;
const rowOf = (angle: number) => ((Math.round((angle / (Math.PI * 2)) * TURNS) % TURNS) + TURNS) % TURNS;

export interface Flare {
  /** Px along the cord where the light is now. */
  at: number;
  reach: number;
  /** How hot the cord behind it still is, 0..1. */
  heat: number;
}
/** ctx in device px; `o` = the canvas's corner in the hero. */
export function drawRope(ctx: CanvasRenderingContext2D, art: RopeArt, list: readonly Slice[], o: Point, flare: Flare | null = null, most = MOST): void {
  const { dpr, sheet, row, tile } = art;
  // Pieces overlap by a pixel to hide the joints; added light must not.
  const put = (p: Slice, r: number, angle: number, count: number, over = 1) => {
    const w = over ? Math.ceil(count * GAP * dpr) + over : count * GAP * dpr;
    const sx = Math.min(sheet.width - w, (((p.s % tile) + tile) % tile) * dpr);
    ctx.setTransform(Math.cos(angle), Math.sin(angle), -Math.sin(angle), Math.cos(angle), (p.x - o.x) * dpr, (p.y - o.y) * dpr);
    ctx.drawImage(sheet, sx, r * row, w, row, -over / 2, -row / 2, w, row);
  };
  const run = (light: boolean, until: number) => {
    for (let i = 0; i < list.length && list[i].s <= until; ) {
      const p = list[i];
      let n = 1;
      while (n < most && i + n < list.length && Math.abs(list[i + n].angle - p.angle) < STRAIGHT && (p.s % tile) + (n + 1) * GAP < tile) n++;
      const q = list[Math.min(i + n, list.length - 1)];
      const angle = n > 1 && q !== p ? Math.atan2(q.y - p.y, q.x - p.x) : p.angle;
      if (light) put(p, TURNS, angle, n, 0);
      else put(p, rowOf(angle), angle, n);
      i += n;
    }
  };
  run(false, Infinity);
  if (!flare) return;
  ctx.globalCompositeOperation = "lighter";
  if (flare.heat > 0.02) {
    ctx.globalAlpha = flare.heat * 0.5;
    run(true, flare.at);
  }
  for (let i = 0; i < list.length; i += 2) {
    const d = (list[i].s - flare.at) / flare.reach;
    // Sharp in front, a cooling trail behind.
    const k = d > 0 ? Math.exp(-d * d * 14) : Math.exp(d * 1.7);
    if (k < 0.06) continue;
    ctx.globalAlpha = k;
    put(list[i], TURNS, list[i].angle, 2, 0);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}
/** The glow's canvas is this coarse: scaled up it is soft, and costs next to nothing. */
export const GLOW_DPR = 0.25;
/** The soft light round the cord, on its own coarse canvas under it. */
export function drawGlow(ctx: CanvasRenderingContext2D, art: RopeArt, list: readonly Slice[], o: Point, flare: Flare | null, strength = 1): void {
  const { r, halo } = art;
  const dpr = GLOW_DPR;
  const size = (halo.width / art.dpr) * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, -o.x * dpr, -o.y * dpr);
  ctx.beginPath();
  for (let i = 0; i < list.length; i += 4) ctx.lineTo(list[i].x, list[i].y);
  ctx.lineCap = ctx.lineJoin = "round";
  const hot = 1 + (flare ? flare.heat * 1.6 : 0);
  for (const [width, alpha] of WIDTHS) {
    ctx.strokeStyle = `rgba(255,160,50,${(alpha * hot * strength).toFixed(4)})`;
    ctx.lineWidth = r * width;
    ctx.stroke();
  }
  if (!flare) return;
  ctx.globalCompositeOperation = "lighter";
  const step = Math.max(1, Math.round((r * 3) / GAP));
  for (let i = 0; i < list.length; i += step) {
    const d = (list[i].s - flare.at) / flare.reach;
    const k = d > 0 ? Math.exp(-d * d * 14) : Math.exp(d * 2.2);
    if (k < 0.08) continue;
    ctx.globalAlpha = k * 0.75;
    ctx.setTransform(1, 0, 0, 1, (list[i].x - o.x) * dpr, (list[i].y - o.y) * dpr);
    ctx.drawImage(halo, -size / 2, -size / 2, size, size);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}
/** Wide and faint to narrow and brighter: together a soft fall-off. */
const WIDTHS = [
  [17, 0.012],
  [14, 0.014],
  [11.5, 0.018],
  [9, 0.022],
  [7, 0.03],
  [5, 0.045],
  [3.4, 0.07],
] as const;

export function drawEnd(ctx: CanvasRenderingContext2D, art: RopeArt, last: Slice, o: Point): void {
  const { dpr, end } = art;
  ctx.setTransform(Math.cos(last.angle), Math.sin(last.angle), -Math.sin(last.angle), Math.cos(last.angle), (last.x - o.x) * dpr, (last.y - o.y) * dpr);
  ctx.drawImage(end, -art.r * 0.9 * dpr, -end.height / 2);
}
/** Two turns round the letter's stem and one across them. `x` = middle of the stem, `y` = middle of the knot. */
export function drawHitch(ctx: CanvasRenderingContext2D, art: RopeArt, x: number, y: number, stem: number, o: Point): void {
  const { r, dpr } = art;
  const half = stem / 2 + r * 1.05;
  const turn = (y0: number, y1: number, from: number) => {
    const list: Slice[] = [];
    const n = Math.ceil((half * 2.3) / GAP) * 2;
    for (let i = 0; i <= n; i++) {
      const a = -1.35 + (2.7 * i) / n; // round the front of the post
      const k = i / n;
      const slope = (y1 - y0) / (half * 2) - Math.sin(a) * 0.32;
      list.push({ x: x + Math.sin(a) * half, y: lerp(y0, y1, k) + Math.cos(a) * r * 0.32, angle: Math.atan(slope), s: from + k * half * 3 });
    }
    drawRope(ctx, art, list, o, null, 1);
  };
  ctx.setTransform(dpr, 0, 0, dpr, -o.x * dpr, -o.y * dpr);
  // Its shadow on the letter.
  ctx.fillStyle = "rgba(20,9,3,0.42)";
  ctx.beginPath();
  ctx.ellipse(x - r * 0.35, y + r * 0.35, half * 1.02, r * 2.1, 0, 0, 7);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  for (const top of [-1.72, -0.12]) ctx.roundRect(x - half * 1.03, y + r * top, half * 2.06, r * 2.06, r * 0.85);
  ctx.clip();
  turn(y - r * 0.8, y - r * 0.62, 11);
  turn(y + r * 0.84, y + r * 0.98, 47);
  turn(y + r * 0.8, y - r * 0.8, 83);
  // The turns go round the back: they darken towards both sides.
  ctx.globalCompositeOperation = "source-atop";
  ctx.setTransform(dpr, 0, 0, dpr, -o.x * dpr, -o.y * dpr);
  const g = ctx.createLinearGradient(x - half - 1, 0, x + half + 1, 0);
  g.addColorStop(0, "rgba(22,9,3,0.9)");
  g.addColorStop(0.32, "rgba(22,9,3,0.2)");
  g.addColorStop(0.6, "rgba(22,9,3,0)");
  g.addColorStop(0.84, "rgba(22,9,3,0.08)");
  g.addColorStop(1, "rgba(22,9,3,0.7)");
  ctx.fillStyle = g;
  ctx.fillRect(x - half - r, y - r * 2, half * 2 + r * 2, r * 4);
  ctx.restore();
  ctx.globalCompositeOperation = "source-over";
}
/** The coil that hangs from the knot: painted once, then only turned. */
export function drawCoil(ctx: CanvasRenderingContext2D, art: RopeArt, shape: CoilShape, o: Point): void {
  const { r, dpr } = art;
  for (const turn of coilTurns(shape, GAP)) {
    // Each turn lies on the ones behind it.
    ctx.setTransform(dpr, 0, 0, dpr, -o.x * dpr, -o.y * dpr);
    ctx.globalCompositeOperation = "source-atop";
    ctx.beginPath();
    for (let i = 0; i < turn.length; i += 2) ctx.lineTo(turn[i].x - r * 0.45, turn[i].y + r * 0.55);
    ctx.lineJoin = "round";
    for (const [width, alpha] of [[3.4, 0.3], [2.4, 0.4]] as const) {
      ctx.strokeStyle = `rgba(16,6,2,${alpha})`;
      ctx.lineWidth = r * width;
      ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
    drawRope(ctx, art, turn, o, null, 3);
  }
}
/** Makes what is painted on the canvas glow: the same picture, far brighter, its dark lay kept. */
export function heat(ctx: CanvasRenderingContext2D): void {
  const { canvas } = ctx;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = "rgba(255,132,20,0.26)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = "lighter";
  ctx.drawImage(canvas, 0, 0);
  ctx.globalCompositeOperation = "source-over";
}
/** The light the cord throws on the letter it is tied to. */
export function drawLetterLight(ctx: CanvasRenderingContext2D, dpr: number, size: number): void {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const g = ctx.createRadialGradient(size, size, 0, size, size, size);
  g.addColorStop(0, "rgba(255,184,66,0.62)");
  g.addColorStop(0.22, "rgba(255,178,62,0.4)");
  g.addColorStop(0.5, "rgba(255,166,52,0.13)");
  g.addColorStop(1, "rgba(255,140,40,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size * 2, size * 2);
}
export function drawMotes(ctx: CanvasRenderingContext2D, art: RopeArt, motes: readonly Mote[], o: Point): void {
  const { dpr, halo } = art;
  ctx.globalCompositeOperation = "lighter";
  for (const m of motes) {
    if (m.t < 0) continue;
    const u = m.t / m.life;
    ctx.globalAlpha = Math.min(1, u * 8) * (1 - u) * (0.75 + 0.25 * Math.sin(m.t * m.flicker));
    const size = m.r * 9 * dpr;
    ctx.setTransform(1, 0, 0, 1, (m.x - o.x) * dpr, (m.y - o.y) * dpr);
    ctx.drawImage(halo, -size / 2, -size / 2, size, size);
    ctx.fillStyle = "rgb(255,232,178)";
    ctx.fillRect((-m.r * dpr) / 2, (-m.r * dpr) / 2, m.r * dpr, m.r * dpr);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}
