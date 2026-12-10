/**
 * The quill beside Riddle's diary: a dark feather quill with an ink-stained
 * nib. At rest it lies across the book's right edge; while the visitor writes,
 * its nib is the pen (it follows the pointer, tilts with the stroke and lifts
 * a little between strokes); when the diary writes back by itself, the quill
 * lies aside.
 *
 * Drawn once into two small canvases (the quill and its soft shadow); a frame
 * only moves them with CSS transforms. Sprite space: the nib's point at the
 * pivot, the plume along +x. Our own drawing.
 */

import { inkLimit, type BookPlacement, type InkTops, type Rect } from "./layout";
import { createRng } from "./script";

export interface QuillPose {
  /** The nib's point, layer space (CSS px). */
  x: number;
  y: number;
  /** Radians: the direction from the nib to the plume's tip. */
  a: number;
  /** 0 = lying / nib on the paper, 1 = held up off the page. */
  lift: number;
}

export interface QuillSprite {
  pivotX: number;
  pivotY: number;
}

/** How a writing hand holds it: the plume up and to the right. */
export const WRITE_ANGLE = -0.95;

export function quillLength(bookW: number): number {
  return Math.round(bookW * 0.95);
}

/** Sprite box (CSS px) for a quill of length L, with room for the shadow's blur. */
function spriteBox(L: number): { w: number; h: number; px: number; py: number } {
  const pad = Math.ceil(L * 0.06);
  return { w: Math.ceil(L + 2 * pad), h: Math.ceil(L * 0.25 + 2 * pad), px: pad, py: pad + Math.ceil(L * 0.15) };
}

/** Half-widths of the vane at u = x / L (above = the wide side, -y). */
export function vaneWidth(u: number, L: number): { up: number; down: number } {
  if (u < 0.3 || u > 1) return { up: 0, down: 0 };
  const tip = Math.min(1, Math.sqrt(Math.max(0, (1 - u) / 0.09)));
  const body = (k: number) => Math.pow(Math.max(0, 1 - ((u - 0.68) / k) ** 2), 0.7);
  return { up: L * 0.12 * body(0.42) * tip, down: L * 0.05 * body(0.45) * tip };
}

function shaftWidth(u: number, L: number): number {
  return L * (u < 0.3 ? 0.03 : 0.022 - 0.017 * ((u - 0.3) / 0.7));
}

/**
 * Where it lies at rest: the nib on the right page's lower half, across the
 * book's right edge, at the flattest angle whose plume stays clear of the
 * logo's letters and under the top limit.
 */
export function quillRest(place: BookPlacement, logo: Rect | null, ink: InkTops | null, L: number, topMin: number, width: number): QuillPose {
  const { g, cx, cy, angle } = place;
  const lx = g.pw * 0.5;
  const ly = g.ph * 0.3;
  const nx = cx + lx * Math.cos(angle) - ly * Math.sin(angle);
  const ny = cy + lx * Math.sin(angle) + ly * Math.cos(angle);
  const candidates = [-0.2, -0.32, -0.46, -0.62, -0.8].map((a) => a + angle);
  for (const a of candidates) {
    let ok = true;
    for (let s = L * 0.1; s <= L && ok; s += 3) {
      const x = nx + Math.cos(a) * s;
      const y = ny + Math.sin(a) * s;
      const below = y + L * 0.065;
      const above = y - L * 0.13;
      if (x > width - 4 || above < topMin - 6) ok = false;
      else if (below > inkLimit(x - 2, x + 2, logo, ink) - 3) ok = false;
    }
    if (ok) return { x: nx, y: ny, a, lift: 0 };
  }
  return { x: nx, y: ny, a: candidates[candidates.length - 1] ?? -0.8, lift: 0 };
}

/**
 * One step toward the target pose. `tight`: the nib is on the paper under
 * the visitor's hand (it keeps up with the ink); otherwise it glides, lifted,
 * and settles. Returns true while it still moves.
 */
export function stepQuill(p: QuillPose, t: QuillPose, dt: number, tight: boolean): boolean {
  const kp = 1 - Math.exp(-dt / (tight ? 0.018 : 0.2));
  const ka = 1 - Math.exp(-dt / (tight ? 0.1 : 0.24));
  const far = Math.hypot(t.x - p.x, t.y - p.y);
  // Travelling between places it is carried a little above the paper.
  const liftTarget = !tight && far > 8 ? Math.max(t.lift, 0.8) : t.lift;
  const kl = 1 - Math.exp(-dt / 0.12);
  p.x += (t.x - p.x) * kp;
  p.y += (t.y - p.y) * kp;
  let da = t.a - p.a;
  while (da > Math.PI) da -= Math.PI * 2;
  while (da < -Math.PI) da += Math.PI * 2;
  p.a += da * ka;
  p.lift += (liftTarget - p.lift) * kl;
  return far > 0.3 || Math.abs(da) > 0.003 || Math.abs(liftTarget - p.lift) > 0.01;
}

/** Paints the quill (and, into `shadow`, its blurred silhouette). Returns the pivot in CSS px. */
export function paintQuill(canvas: HTMLCanvasElement, shadow: HTMLCanvasElement, L: number, dpr: number): QuillSprite | null {
  const box = spriteBox(L);
  for (const c of [canvas, shadow]) {
    c.width = Math.round(box.w * dpr);
    c.height = Math.round(box.h * dpr);
    c.style.width = `${box.w}px`;
    c.style.height = `${box.h}px`;
    c.style.transformOrigin = `${box.px}px ${box.py}px`;
  }
  const ctx = canvas.getContext("2d");
  const sctx = shadow.getContext("2d");
  if (!ctx || !sctx) return null;
  const rng = createRng(31);
  ctx.setTransform(dpr, 0, 0, dpr, box.px * dpr, box.py * dpr);
  ctx.clearRect(-box.px, -box.py, box.w, box.h);
  ctx.lineCap = "round";

  // ---- the vane: a soft fill, then barbs (dense, matte, thinning to translucent edges)
  const outline = (scale: number) => {
    const p = new Path2D();
    p.moveTo(L * 0.3, 0);
    for (let u = 0.3; u <= 1.0001; u += 0.01) p.lineTo(u * L, -vaneWidth(u, L).up * scale);
    for (let u = 1; u >= 0.2999; u -= 0.01) p.lineTo(u * L, vaneWidth(u, L).down * scale);
    p.closePath();
    return p;
  };
  ctx.fillStyle = "rgb(34 31 30 / 0.78)";
  ctx.fill(outline(0.86));
  ctx.fillStyle = "rgb(40 37 36 / 0.32)";
  ctx.fill(outline(1));
  const splits = [0.47 + rng() * 0.05, 0.72 + rng() * 0.06, 0.86 + rng() * 0.04];
  for (const side of [-1, 1] as const) {
    for (let u = 0.31; u < 0.995; u += 0.0055) {
      const vw = vaneWidth(u, L);
      const w = side < 0 ? vw.up : vw.down;
      if (w < 0.4) continue;
      const split = side < 0 && splits.some((s) => Math.abs(u - s) < 0.006);
      const lean = (split ? 1.05 : 0.62) + (rng() - 0.5) * 0.12;
      const x0 = u * L;
      const ex = x0 + w * lean;
      const ey = side * w;
      const cx = x0 + w * lean * 0.35;
      const cy = side * w * 0.62;
      const shade = 26 + rng() * 22;
      // Inner part dense, outer part translucent.
      ctx.lineWidth = 0.35 + rng() * 0.2;
      ctx.strokeStyle = `rgb(${shade} ${shade - 2} ${shade - 3} / 0.85)`;
      ctx.beginPath();
      ctx.moveTo(x0, 0);
      ctx.quadraticCurveTo(cx, cy, x0 + (ex - x0) * 0.7, ey * 0.72);
      ctx.stroke();
      // The thin outer barbs let the light through: paler, so the vane reads against the dark Chamber.
      ctx.strokeStyle = `rgb(${shade + 48} ${shade + 52} ${shade + 50} / ${0.3 + rng() * 0.15})`;
      ctx.beginPath();
      ctx.moveTo(x0 + (ex - x0) * 0.7, ey * 0.72);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }
  }
  // Light catching the barbs along the shaft (matte, not glossy).
  ctx.strokeStyle = "rgb(120 116 110 / 0.16)";
  ctx.lineWidth = L * 0.02;
  ctx.beginPath();
  ctx.moveTo(L * 0.34, -L * 0.012);
  ctx.lineTo(L * 0.95, -L * 0.006);
  ctx.stroke();
  // The down at the base of the vane: loose wisps.
  for (let i = 0; i < 26; i++) {
    const x0 = L * (0.28 + rng() * 0.08);
    const side = rng() < 0.6 ? -1 : 1;
    const len = L * (0.03 + rng() * 0.05);
    ctx.strokeStyle = `rgb(${90 + rng() * 40} ${84 + rng() * 36} ${78 + rng() * 30} / ${0.22 + rng() * 0.2})`;
    ctx.lineWidth = 0.3 + rng() * 0.25;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.bezierCurveTo(x0 + len * 0.2, side * len * 0.6, x0 + len * (rng() - 0.3), side * len, x0 + len * (0.2 + rng() * 0.6), side * len * (0.8 + rng() * 0.6));
    ctx.stroke();
  }

  // ---- the shaft: a horn-coloured barrel, a pale rachis darkening to the tip
  const barrel = ctx.createLinearGradient(0, -L * 0.016, 0, L * 0.016);
  barrel.addColorStop(0, "rgb(222 206 168 / 0.85)");
  barrel.addColorStop(0.5, "rgb(176 154 112 / 0.78)");
  barrel.addColorStop(1, "rgb(110 92 62 / 0.85)");
  ctx.fillStyle = barrel;
  ctx.beginPath();
  ctx.moveTo(L * 0.055, -shaftWidth(0.06, L) / 2);
  ctx.lineTo(L * 0.31, -shaftWidth(0.3, L) / 2);
  ctx.lineTo(L * 0.31, shaftWidth(0.3, L) / 2);
  ctx.lineTo(L * 0.055, shaftWidth(0.06, L) / 2);
  ctx.closePath();
  ctx.fill();
  for (let u = 0.3; u < 0.995; u += 0.01) {
    const k = (u - 0.3) / 0.7;
    ctx.strokeStyle = `rgb(${172 - 80 * k} ${162 - 76 * k} ${142 - 64 * k})`;
    ctx.lineWidth = shaftWidth(u, L);
    ctx.beginPath();
    ctx.moveTo(u * L, 0);
    ctx.lineTo((u + 0.011) * L, 0);
    ctx.stroke();
  }
  // ---- the nib: the barrel cut to a point, dark with old ink, its slit
  const nib = ctx.createLinearGradient(0, 0, L * 0.12, 0);
  nib.addColorStop(0, "rgb(6 12 10)");
  nib.addColorStop(0.55, "rgb(24 26 20)");
  nib.addColorStop(1, "rgb(70 60 40 / 0.85)");
  ctx.fillStyle = nib;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(L * 0.03, -shaftWidth(0.06, L) * 0.2, L * 0.065, -shaftWidth(0.06, L) / 2);
  ctx.lineTo(L * 0.1, -shaftWidth(0.06, L) / 2);
  ctx.lineTo(L * 0.1, shaftWidth(0.06, L) / 2);
  ctx.lineTo(L * 0.065, shaftWidth(0.06, L) / 2);
  ctx.quadraticCurveTo(L * 0.025, shaftWidth(0.06, L) * 0.3, 0, 0);
  ctx.fill();
  ctx.strokeStyle = "rgb(150 140 110 / 0.45)";
  ctx.lineWidth = 0.35;
  ctx.beginPath();
  ctx.moveTo(L * 0.006, 0);
  ctx.lineTo(L * 0.04, 0);
  ctx.stroke();
  // Ink stains crept up the barrel.
  for (let i = 0; i < 7; i++) {
    const x = L * (0.08 + rng() * 0.07);
    const r = L * (0.004 + rng() * 0.007);
    ctx.fillStyle = `rgb(8 22 16 / ${0.35 + rng() * 0.35})`;
    ctx.beginPath();
    ctx.ellipse(x, (rng() - 0.5) * shaftWidth(0.1, L) * 0.7, r * 1.6, r, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- the shadow: the silhouette, blurred
  sctx.setTransform(dpr, 0, 0, dpr, box.px * dpr, box.py * dpr);
  sctx.clearRect(-box.px, -box.py, box.w, box.h);
  const blur = Math.max(1, L * 0.012) * dpr;
  if ("filter" in sctx) sctx.filter = `blur(${blur.toFixed(1)}px)`;
  sctx.fillStyle = "rgb(4 6 4)";
  sctx.fill(outline(0.92));
  sctx.fillRect(0, -shaftWidth(0.1, L) / 2, L * 0.32, shaftWidth(0.1, L));
  sctx.filter = "none";
  return { pivotX: box.px, pivotY: box.py };
}

/** Writes a pose to the two elements (transforms and the shadow's opacity only). */
export function applyQuill(quill: HTMLElement, shadow: HTMLElement, sprite: QuillSprite, p: QuillPose): void {
  const s = 1 + 0.06 * p.lift;
  const rot = `rotate(${p.a.toFixed(4)}rad) scale(${s.toFixed(3)})`;
  quill.style.transform = `translate3d(${(p.x - sprite.pivotX).toFixed(1)}px, ${(p.y - sprite.pivotY).toFixed(1)}px, 0) ${rot}`;
  // The light falls from above left: the higher it is held, the further and softer its shadow.
  const ox = 1.5 + 9 * p.lift;
  const oy = 2.5 + 13 * p.lift;
  shadow.style.transform = `translate3d(${(p.x + ox - sprite.pivotX).toFixed(1)}px, ${(p.y + oy - sprite.pivotY).toFixed(1)}px, 0) ${rot}`;
  shadow.style.opacity = (0.62 - 0.3 * p.lift).toFixed(3);
}
