/**
 * The compass's moving and lit parts, each painted once into its own small
 * canvas: the needle and its shadow (flat; a CSS matrix lays them on the
 * dial), the glass over the dial with the pivot cap, the glint the glass
 * catches, the shade the lid throws into the well, and the lid's faces and
 * edges (flat; a CSS matrix swings them on the hinge).
 */

import { faceAffine, pivotScreen, project, type CompassGeometry } from "./geometry";
import { COL, brassPlate, chips, createRng, css, grain, lambert, mix, onFace, onScreen, rgb, sheet, type Sheet } from "./texture";

export interface FlatSprite {
  /** Pivot (needle) or origin, in sprite CSS px. */
  px: number;
  py: number;
}

export interface PlacedSprite {
  /** CSS box relative to the footprint centre. */
  left: number;
  top: number;
}

function needleShape(g: CompassGeometry) {
  const r = g.dialR;
  return { tip: r * 0.86, tail: r * 0.52, half: Math.max(2.6, r * 0.145) };
}

function needleOutline(ctx: CanvasRenderingContext2D, tip: number, tail: number, half: number): void {
  ctx.beginPath();
  ctx.moveTo(0, -half * 0.55);
  ctx.lineTo(tip * 0.2, -half);
  ctx.lineTo(tip, 0);
  ctx.lineTo(tip * 0.2, half);
  ctx.lineTo(0, half * 0.55);
  ctx.lineTo(-tail * 0.78, half * 0.62);
  ctx.lineTo(-tail, half * 1.2);
  ctx.lineTo(-tail * 0.84, 0);
  ctx.lineTo(-tail, -half * 1.2);
  ctx.lineTo(-tail * 0.78, -half * 0.62);
  ctx.closePath();
}

/** The needle, pointing along +x, pivot returned. Blued iron, one face lit, a little rust. */
export function paintNeedle(canvas: HTMLCanvasElement, g: CompassGeometry, dpr: number): FlatSprite | null {
  const { tip, tail, half } = needleShape(g);
  const pad = 3;
  const w = tip + tail + pad * 2;
  const h = half * 2.6 + pad * 2;
  const s = sheet(canvas, dpr, 0, 0, w, h);
  if (!s) return null;
  const { ctx } = s;
  const px = pad + tail;
  const py = h / 2;
  ctx.setTransform(dpr, 0, 0, dpr, px * dpr, py * dpr);
  // A thin pale halo, so the dark needle never melts into the ink of the rose.
  needleOutline(ctx, tip, tail, half);
  ctx.lineJoin = "round";
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = css(COL.ivory, 0.7);
  ctx.stroke();
  needleOutline(ctx, tip, tail, half);
  ctx.fillStyle = css(COL.iron);
  ctx.fill();
  // The lit bevel (upper half of the blade).
  ctx.save();
  ctx.clip();
  const lit = ctx.createLinearGradient(0, -half, 0, 0);
  lit.addColorStop(0, css(COL.ironLit, 0.95));
  lit.addColorStop(1, css(mix(COL.iron, COL.ironLit, 0.4), 0.9));
  ctx.fillStyle = lit;
  ctx.fillRect(-tail, -half * 1.3, tip + tail, half * 1.3);
  // Rust freckles.
  const rng = createRng(31);
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = css(rgb(110, 58, 30), 0.35 + rng() * 0.3);
    ctx.beginPath();
    ctx.arc(-tail + rng() * (tip + tail), (rng() - 0.5) * half * 1.6, Math.max(0.35, half * (0.1 + rng() * 0.15)), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = css(rgb(8, 8, 10), 0.9);
  ctx.lineWidth = 0.6;
  needleOutline(ctx, tip, tail, half);
  ctx.stroke();
  // Ridge along the blade.
  ctx.strokeStyle = css(rgb(170, 170, 170), 0.45);
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.moveTo(tip * 0.12, 0);
  ctx.lineTo(tip * 0.94, 0);
  ctx.stroke();
  return { px, py };
}

/** The needle's soft shadow on the dial (same pivot convention), blurred. */
export function paintNeedleShadow(canvas: HTMLCanvasElement, g: CompassGeometry, dpr: number): FlatSprite | null {
  const { tip, tail, half } = needleShape(g);
  const blur = Math.max(1.2, g.W * 0.018);
  const pad = blur * 2.5 + 2;
  const w = tip + tail + pad * 2;
  const h = half * 2.6 + pad * 2;
  const s = sheet(canvas, dpr, 0, 0, w, h);
  if (!s) return null;
  const { ctx } = s;
  const px = pad + tail;
  const py = h / 2;
  const far = 20000;
  ctx.setTransform(dpr, 0, 0, dpr, px * dpr - far, py * dpr);
  ctx.shadowColor = "rgb(20 10 0 / 0.55)";
  ctx.shadowBlur = blur * dpr;
  ctx.shadowOffsetX = far;
  needleOutline(ctx, tip, tail, half);
  ctx.fillStyle = "#000";
  ctx.fill();
  return { px, py };
}

/** Screen offset of the needle's shadow (away from the moon, onto the dial). */
export function needleShadowOffset(g: CompassGeometry): { x: number; y: number } {
  return { x: -g.W * 0.026, y: g.W * 0.024 };
}

/** The glass over the dial, its seal ring, its reflections, a scratch, and the brass pivot cap. */
export function paintDome(canvas: HTMLCanvasElement, g: CompassGeometry, dpr: number): PlacedSprite | null {
  const r = g.dialR;
  const p = pivotScreen(g);
  const left = p.x - r * 1.3;
  const top = p.y - r * 1.3;
  const s = sheet(canvas, dpr, left, top, r * 2.6, r * 2.5);
  if (!s) return null;
  const { ctx } = s;
  const dial = (z: number) => faceAffine(g, { x: 0, y: g.dialY, z }, { x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 });
  // Seal: a dark ring where the glass meets the bezel.
  onFace(s, dial(g.dialZ));
  ctx.lineWidth = r * 0.07;
  ctx.strokeStyle = "rgb(30 18 6 / 0.45)";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.985, 0, Math.PI * 2);
  ctx.stroke();
  // A faint warm cast over the whole glass (old glass is not clear).
  ctx.fillStyle = "rgb(200 160 90 / 0.06)";
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  // The broad reflection of the moon on the dome's back-right shoulder.
  onFace(s, dial(g.dialZ + g.W * 0.06));
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2);
  ctx.clip();
  const band = ctx.createRadialGradient(r * 0.5, -r * 0.55, r * 0.05, r * 0.5, -r * 0.55, r * 0.75);
  band.addColorStop(0, "rgb(255 236 196 / 0.32)");
  band.addColorStop(0.5, "rgb(255 220 160 / 0.1)");
  band.addColorStop(1, "rgb(255 220 160 / 0)");
  ctx.fillStyle = band;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
  // A thin bright rim along the same shoulder.
  onFace(s, dial(g.dialZ + g.W * 0.02));
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(0.7, r * 0.035);
  ctx.strokeStyle = "rgb(255 232 190 / 0.55)";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.93, -1.45, 0.15);
  ctx.stroke();
  ctx.lineWidth = Math.max(0.5, r * 0.02);
  ctx.strokeStyle = "rgb(255 232 190 / 0.22)";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.93, 2.2, 3.0);
  ctx.stroke();
  // A hairline scratch.
  ctx.lineWidth = 0.45;
  ctx.strokeStyle = "rgb(255 240 220 / 0.22)";
  ctx.beginPath();
  ctx.moveTo(-r * 0.55, r * 0.1);
  ctx.quadraticCurveTo(-r * 0.2, r * 0.32, r * 0.18, r * 0.5);
  ctx.stroke();
  // The specular spot (screen space: a sphere's highlight is round).
  const spot = project(g, { x: r * 0.42, y: g.dialY - r * 0.45, z: g.dialZ + g.W * 0.08 });
  onScreen(s);
  const sp = ctx.createRadialGradient(spot.x, spot.y, 0, spot.x, spot.y, r * 0.16);
  sp.addColorStop(0, "rgb(255 248 230 / 0.8)");
  sp.addColorStop(0.4, "rgb(255 236 200 / 0.25)");
  sp.addColorStop(1, "rgb(255 236 200 / 0)");
  ctx.fillStyle = sp;
  ctx.beginPath();
  ctx.arc(spot.x, spot.y, r * 0.16, 0, Math.PI * 2);
  ctx.fill();
  // The pivot cap: a small brass dome over the needle's pin.
  const cr = Math.max(1.8, r * 0.1);
  const cap = ctx.createRadialGradient(p.x + cr * 0.35, p.y - cr * 0.4, cr * 0.1, p.x, p.y, cr);
  cap.addColorStop(0, css(COL.brassLit));
  cap.addColorStop(0.6, css(COL.brass));
  cap.addColorStop(1, css(COL.brassDark));
  ctx.fillStyle = cap;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, cr, cr * Math.cos(g.tilt), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgb(20 14 6 / 0.7)";
  ctx.lineWidth = 0.5;
  ctx.stroke();
  return { left, top };
}

/** The glint: a short bright streak the glass catches, centred in its canvas. */
export function paintGlint(canvas: HTMLCanvasElement, g: CompassGeometry, dpr: number): { w: number; h: number } | null {
  const r = g.dialR;
  const w = r * 1.1;
  const h = r * 1.1;
  const s = sheet(canvas, dpr, 0, 0, w, h);
  if (!s) return null;
  const { ctx } = s;
  ctx.setTransform(dpr, 0, 0, dpr, (w / 2) * dpr, (h / 2) * dpr);
  ctx.rotate(-0.7);
  ctx.scale(1, 0.16);
  const gl = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.46);
  gl.addColorStop(0, "rgb(255 252 240 / 0.95)");
  gl.addColorStop(0.35, "rgb(255 236 190 / 0.4)");
  gl.addColorStop(1, "rgb(255 236 190 / 0)");
  ctx.fillStyle = gl;
  ctx.beginPath();
  ctx.arc(0, 0, w * 0.46, 0, Math.PI * 2);
  ctx.fill();
  ctx.setTransform(dpr, 0, 0, dpr, (w / 2) * dpr, (h / 2) * dpr);
  const core = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.09);
  core.addColorStop(0, "rgb(255 255 250 / 1)");
  core.addColorStop(1, "rgb(255 255 250 / 0)");
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.09, 0, Math.PI * 2);
  ctx.fill();
  return { w, h };
}

/** The shade the closing lid throws into the box (the well's opening, filled dark). */
export function paintShade(canvas: HTMLCanvasElement, g: CompassGeometry, dpr: number): PlacedSprite | null {
  const iw = g.W / 2 - g.wall;
  const id = g.D / 2 - g.wall;
  const pts = [
    { x: -iw, y: -id },
    { x: iw, y: -id },
    { x: iw, y: id },
    { x: -iw, y: id },
  ].map((q) => project(g, { x: q.x, y: q.y, z: g.H }));
  const left = Math.min(...pts.map((q) => q.x)) - 1;
  const top = Math.min(...pts.map((q) => q.y)) - g.H;
  const right = Math.max(...pts.map((q) => q.x)) + 1;
  const bottom = Math.max(...pts.map((q) => q.y)) + 1;
  const s = sheet(canvas, dpr, left, top, right - left, bottom - top);
  if (!s) return null;
  const { ctx } = s;
  onScreen(s);
  const gr = ctx.createLinearGradient(0, top, 0, bottom);
  gr.addColorStop(0, "rgb(4 2 1 / 0.95)");
  gr.addColorStop(1, "rgb(4 2 1 / 0.7)");
  ctx.fillStyle = gr;
  ctx.beginPath();
  pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
  ctx.closePath();
  ctx.fill();
  return { left, top };
}

/** One face of the lid, flat W x D (v = 0 on the hinge). */
export function paintLidFace(canvas: HTMLCanvasElement, g: CompassGeometry, dpr: number, face: "inside" | "outside", wear: number): boolean {
  const s = sheet(canvas, dpr, 0, 0, g.W, g.D);
  if (!s) return false;
  const { ctx } = s;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const rng = createRng(face === "inside" ? 101 : 202);
  const W = g.W;
  const D = g.D;
  if (face === "outside") {
    const lit = lambert({ x: 0, y: 0, z: 1 }, g.yaw);
    ctx.fillStyle = css(mix(COL.lacquer, COL.lacquerLit, lit * 0.7));
    ctx.fillRect(0, 0, W, D);
    grain(s, W, D, rng, COL.wood, 0.14 + wear * 0.08);
    chips(s, W, D, rng, Math.round(4 + wear * 8), COL.woodLit);
    // A worn brass inlay: a ring and an eight-rayed star (our own simple mark).
    ctx.strokeStyle = css(mix(COL.brassDark, COL.brass, 0.7), 0.75);
    ctx.lineWidth = Math.max(0.7, W * 0.016);
    ctx.beginPath();
    ctx.arc(W / 2, D / 2, W * 0.27, 0.3, Math.PI * 2 - 0.25);
    ctx.stroke();
    ctx.lineWidth = Math.max(0.6, W * 0.012);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const l = W * (i % 2 ? 0.12 : 0.2);
      if (rng() < 0.15 * wear) continue;
      ctx.beginPath();
      ctx.moveTo(W / 2, D / 2);
      ctx.lineTo(W / 2 + Math.cos(a) * l, D / 2 + Math.sin(a) * l);
      ctx.stroke();
    }
    ctx.fillStyle = css(rgb(240, 190, 120), 0.3);
    ctx.fillRect(0, 0, W, Math.max(0.7, W * 0.012));
    ctx.fillRect(W - Math.max(0.7, W * 0.012), 0, Math.max(0.7, W * 0.012), D);
  } else {
    // The inside: bare dark wood with a raised frame; the moon only reaches its free edge.
    const gr = ctx.createLinearGradient(0, 0, 0, D);
    gr.addColorStop(0, css(mix(COL.well, COL.wood, 0.18)));
    gr.addColorStop(1, css(mix(COL.well, COL.wood, 0.42)));
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, W, D);
    grain(s, W, D, rng, COL.woodLit, 0.16);
    const inset = W * 0.1;
    ctx.strokeStyle = "rgb(0 0 0 / 0.55)";
    ctx.lineWidth = Math.max(0.8, W * 0.016);
    ctx.strokeRect(inset, inset, W - inset * 2, D - inset * 2);
    ctx.strokeStyle = css(COL.woodLit, 0.35);
    ctx.lineWidth = Math.max(0.5, W * 0.008);
    ctx.strokeRect(inset + 1.2, inset + 1.2, W - inset * 2 - 2.4, D - inset * 2 - 2.4);
    // Scratches.
    ctx.strokeStyle = "rgb(200 160 110 / 0.18)";
    ctx.lineWidth = 0.45;
    for (let i = 0; i < 6; i++) {
      const x = inset + rng() * (W - inset * 2);
      const y = inset + rng() * (D - inset * 2);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rng() - 0.5) * W * 0.3, y + (rng() - 0.5) * W * 0.12);
      ctx.stroke();
    }
    // Hinge leaves at the hinge edge.
    for (const x0 of [W * 0.24, W * 0.66]) {
      ctx.save();
      ctx.translate(x0, 0);
      brassPlate(s, W * 0.1, W * 0.07, 0.4, rng, wear * 0.6);
      ctx.restore();
    }
    // Shade from the hinge, light at the free edge (the moon behind the box).
    const sh = ctx.createLinearGradient(0, 0, 0, D);
    sh.addColorStop(0, "rgb(0 0 0 / 0.5)");
    sh.addColorStop(0.6, "rgb(0 0 0 / 0.1)");
    sh.addColorStop(1, "rgb(0 0 0 / 0)");
    ctx.fillStyle = sh;
    ctx.fillRect(0, 0, W, D);
    ctx.fillStyle = css(rgb(250, 196, 120), 0.55);
    ctx.fillRect(0, D - Math.max(0.9, W * 0.016), W, Math.max(0.9, W * 0.016));
  }
  // Brass corners on both faces.
  const cap = W * 0.13;
  for (const [x0, y0] of [
    [0, 0],
    [W - cap, 0],
    [0, D - cap],
    [W - cap, D - cap],
  ] as const) {
    if (face === "inside" && y0 === 0) continue;
    ctx.save();
    ctx.translate(x0, y0);
    brassPlate(s, cap, cap, face === "outside" ? 0.8 : 0.35, rng, wear);
    ctx.restore();
  }
  return true;
}

/** An edge of the lid (its thickness): len x lidT, lacquer with a worn lip. */
export function paintLidEdge(canvas: HTMLCanvasElement, g: CompassGeometry, dpr: number, len: number): boolean {
  const s: Sheet | null = sheet(canvas, dpr, 0, 0, len, g.lidT);
  if (!s) return false;
  const { ctx } = s;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = css(mix(COL.lacquer, COL.lacquerLit, 0.45));
  ctx.fillRect(0, 0, len, g.lidT);
  grain(s, len, g.lidT, createRng(len | 0), COL.wood, 0.2);
  ctx.fillStyle = css(rgb(240, 190, 120), 0.35);
  ctx.fillRect(0, g.lidT - Math.max(0.6, g.lidT * 0.14), len, Math.max(0.6, g.lidT * 0.14));
  const cap = g.W * 0.13;
  for (const x0 of [0, len - cap]) {
    ctx.save();
    ctx.translate(x0, 0);
    brassPlate(s, cap, g.lidT, 0.6, createRng(x0 | 0), 0.5);
    ctx.restore();
  }
  return true;
}
