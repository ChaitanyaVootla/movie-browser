/**
 * More of the film's HUD round the reticle, in the same hair-thin cyan:
 * - at rest: a heading tape above it that slides with x, an altitude ladder on
 *   its left with a number that ticks, and the arc-reactor power gauge in the
 *   bottom-left corner (it drains on each blast and recharges);
 * - locked on (empty space): a target-ID panel opens on the right (TGT ACQ,
 *   range, power, a bar that fills), and a faint wireframe scan sweeps the target.
 * All of it fades while the brackets frame a real control, so a button's label
 * is never covered. Generic text only (no names, no brands).
 */

import { drawText } from "./text-sprites";

const TAU = Math.PI * 2;

export interface ExtrasEnv {
  cx: number;
  cy: number;
  /** Power-down squash (1 = full). */
  sx: number;
  sy: number;
  R: number;
  /** Line alpha (scene alpha with the boot flicker). */
  A: number;
  /** Seconds. */
  t: number;
  /** 0..1: rings locked; framing a control. */
  L: number;
  k: number;
  /** 0..1: the boot reveal of these parts. */
  reveal: number;
  /** 0..1: the target panel's fill (time since lock). */
  acquire: number;
  /** 0..1: arc-reactor charge. */
  reactor: number;
  /** Degrees, 0..360. */
  heading: number;
  /** Bracket half-size and the trailing offset of the readouts. */
  bw: number;
  lagX: number;
  lagY: number;
  dpr: number;
  cheap: boolean;
  /** Text is drawn only when it is large enough and the HUD is not collapsing. */
  text: boolean;
}

const CYAN = "206, 243, 255";
const GLOW = "70, 196, 255";
const AMBER = "255, 200, 104";

function stroke(ctx: CanvasRenderingContext2D, path: Path2D, alpha: number, width: number, cheap: boolean, rgb = CYAN): void {
  if (alpha <= 0.004) return;
  if (!cheap) {
    ctx.strokeStyle = `rgba(${GLOW}, ${(alpha * 0.28).toFixed(3)})`;
    ctx.lineWidth = width + 3;
    ctx.stroke(path);
  }
  ctx.strokeStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
  ctx.lineWidth = width;
  ctx.stroke(path);
}

/** The heading tape's ticks for a heading: x offsets (share of the tape's half width) and whether each is a 30° mark. */
export function headingTicks(heading: number, span = 60): { u: number; major: boolean; deg: number }[] {
  const out: { u: number; major: boolean; deg: number }[] = [];
  const first = Math.ceil((heading - span) / 10) * 10;
  for (let d = first; d <= heading + span; d += 10) {
    out.push({ u: (d - heading) / span, major: ((d % 30) + 30) % 30 === 0, deg: ((d % 360) + 360) % 360 });
  }
  return out;
}

/** The altitude read-out: ticks at 8 Hz, wanders slowly (never a loop you can spot). */
export function altitude(t: number): number {
  const q = Math.floor(t * 8) / 8;
  return Math.round(412 + 38 * Math.sin(q * 0.31) + 9 * Math.sin(q * 1.7 + 0.4));
}

export function drawExtras(ctx: CanvasRenderingContext2D, e: ExtrasEnv): void {
  const { cx, cy, sx, sy, R, t, L, k, reveal } = e;
  if (reveal <= 0) return;
  const P = (x: number, y: number): [number, number] => [cx + x * sx, cy + y * sy];
  const line = (p: Path2D, x0: number, y0: number, x1: number, y1: number) => {
    const a = P(x0, y0);
    const b = P(x1, y1);
    p.moveTo(a[0], a[1]);
    p.lineTo(b[0], b[1]);
  };
  const ox = e.lagX * (1 - k);
  const oy = e.lagY * (1 - k);
  const fade = (1 - k) * reveal;
  const A = e.A * fade;
  const fs = Math.max(8, Math.round(R * 0.21));

  // ---- heading tape (above) ---------------------------------------------------------
  const tape = new Path2D();
  const ty = -1.78 * R + oy;
  const half = 1.45 * R * reveal;
  line(tape, -half + ox, ty, half + ox, ty);
  for (const tk of headingTicks(e.heading)) {
    if (Math.abs(tk.u) > 1) continue;
    const x = tk.u * half + ox;
    line(tape, x, ty, x, ty - R * (tk.major ? 0.16 : 0.08));
  }
  // The caret under the tape.
  line(tape, ox - R * 0.07, ty + R * 0.12, ox, ty + R * 0.03);
  line(tape, ox, ty + R * 0.03, ox + R * 0.07, ty + R * 0.12);
  stroke(ctx, tape, A * 0.7, 1, e.cheap);

  // ---- altitude ladder (left) ------------------------------------------------------------
  const ladder = new Path2D();
  const lx = -1.78 * R + ox;
  const alt = altitude(t);
  const off = ((alt % 10) / 10) * R * 0.3;
  line(ladder, lx, -0.9 * R * reveal + oy, lx, 0.9 * R * reveal + oy);
  for (let i = -3; i <= 3; i++) {
    const y = i * R * 0.3 + off + oy;
    if (Math.abs(y - oy) > 0.9 * R * reveal) continue;
    line(ladder, lx, y, lx - R * (i % 2 === 0 ? 0.14 : 0.08), y);
  }
  stroke(ctx, ladder, A * 0.6, 1, e.cheap);

  // ---- arc-reactor power gauge: bottom right (desktop, clear of the logo), far bottom left (phone) ----
  const compact = R < 30;
  const gx = (compact ? -2.05 : 1.62) * R + ox;
  const gy = (compact ? 1.5 : 1.62) * R + oy;
  const gr = 0.27 * R;
  const ring = new Path2D();
  const [px, py] = P(gx, gy);
  ring.ellipse(px, py, gr * sx, gr * sy, 0, 0, TAU);
  stroke(ctx, ring, A * 0.35, 1, e.cheap);
  const charge = new Path2D();
  const a0 = -Math.PI / 2;
  charge.ellipse(px, py, gr * 0.72 * sx, gr * 0.72 * sy, 0, a0, a0 + TAU * Math.max(0.01, e.reactor) * reveal);
  const low = e.reactor < 0.45;
  stroke(ctx, charge, A * 0.95, 2, e.cheap, low ? AMBER : CYAN);

  // ---- target-ID panel and wireframe scan (locked on empty space) -------------------
  const open = L * (1 - k);
  // The panel needs room: on a phone only the scan shows.
  if (open > 0.02 && !compact) {
    const panel = new Path2D();
    const x0 = e.bw + R * 0.3 + ox;
    const y0 = R * 0.12 + oy;
    const w = R * 1.9 * open;
    const h = R * 1.05;
    const arm = R * 0.18;
    // Bracketed corners only.
    line(panel, x0, y0 + arm, x0, y0);
    line(panel, x0, y0, x0 + arm, y0);
    line(panel, x0 + w - arm, y0, x0 + w, y0);
    line(panel, x0 + w, y0, x0 + w, y0 + arm);
    line(panel, x0, y0 + h - arm, x0, y0 + h);
    line(panel, x0, y0 + h, x0 + arm, y0 + h);
    line(panel, x0 + w - arm, y0 + h, x0 + w, y0 + h);
    line(panel, x0 + w, y0 + h, x0 + w, y0 + h - arm);
    // The acquisition bar along its foot.
    const bar = new Path2D();
    const by = y0 + h - R * 0.16;
    line(bar, x0 + R * 0.12, by, x0 + R * 0.12 + (w - R * 0.24) * e.acquire, by);
    const track = new Path2D();
    line(track, x0 + R * 0.12, by, x0 + w - R * 0.12, by);
    const pa = e.A * open;
    stroke(ctx, panel, pa * 0.85, 1, e.cheap);
    stroke(ctx, track, pa * 0.3, 1, e.cheap);
    stroke(ctx, bar, pa * 0.95, 2, e.cheap, e.acquire >= 1 ? AMBER : CYAN);
    if (e.text && open > 0.7) {
      const tx = cx + x0 + R * 0.12;
      const range = (2 + 0.6 * Math.sin(Math.floor(t * 4) * 0.9)).toFixed(1);
      const rows = [e.acquire >= 1 ? "TGT ACQ" : "TGT ...", `RNG ${range}m`, `PWR ${Math.round(e.reactor * 100)}%`];
      rows.forEach((s, i) => drawText(ctx, s, i === 0 && e.acquire >= 1 ? AMBER : CYAN, fs, e.dpr, tx, cy + y0 + R * (0.2 + i * 0.24), pa * 0.9));
    }
  }
  if (open > 0.02) {
    // Wireframe sphere over the target, a scan line sweeping down it.
    const wr = R * 0.5;
    const wire = new Path2D();
    for (const ry of [0.28, 0.62]) wire.ellipse(cx, cy, wr * sx, wr * ry * sy, 0, 0, TAU);
    for (const rx of [0.35, 0.72]) wire.ellipse(cx, cy, wr * rx * sx, wr * sy, 0, 0, TAU);
    const ph = (t * 1.1) % 1;
    const yy = (-1 + 2 * ph) * wr;
    const hw = Math.sqrt(Math.max(0, wr * wr - yy * yy));
    line(wire, -hw, yy, hw, yy);
    stroke(ctx, wire, e.A * open * 0.32, 1, true);
  }

  // ---- text at rest: heading and altitude -------------------------------------------
  if (e.text && fade > 0.5) {
    drawText(ctx, String(Math.round(e.heading) % 360).padStart(3, "0"), CYAN, fs, e.dpr, cx + ox - fs * 0.95, cy + ty - R * 0.34, A * 0.8);
    drawText(ctx, `ALT ${altitude(t)}`, CYAN, fs, e.dpr, cx + lx - R * 0.1 - fs * 3.7, cy + oy - R * 1.08, A * 0.75);
    drawText(ctx, `${Math.round(e.reactor * 100)}`, low ? AMBER : CYAN, fs, e.dpr, cx + gx + gr + R * 0.12, cy + gy, A * 0.75);
  }
}
