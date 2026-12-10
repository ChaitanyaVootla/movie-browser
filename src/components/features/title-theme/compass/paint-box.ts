/**
 * Paints the still part of Jack's compass once per size: the moonlit patch of
 * chart it lies on, its shadow, the leather cord, the box (chipped black
 * lacquer over wood, brass corners gone green), the dark well inside and the
 * pale dial with a hand-drawn rose (our own marks: no letters, no maker's
 * signs). The needle, the glass and the lid are separate layers on top.
 */

import { compassBounds, faceAffine, facesViewer, project, type CompassGeometry, type Vec3 } from "./geometry";
import {
  COL,
  brassPlate,
  chips,
  createRng,
  css,
  grain,
  lambert,
  mix,
  onFace,
  onScreen,
  rgb,
  sheet,
  softPoly,
  stains,
  type Sheet,
} from "./texture";
import type { Rng } from "./needle";

/** The base layer's CSS box relative to the footprint centre. */
export function baseBox(g: CompassGeometry): { left: number; top: number; width: number; height: number } {
  const b = compassBounds(g, 0);
  const left = b.left - g.W * 0.4;
  const top = b.top - g.W * 0.08;
  return { left, top, width: b.right + g.W * 1.9 - left, height: b.bottom + g.W * 0.62 - top };
}

interface Wall {
  origin: Vec3;
  U: Vec3;
  len: number;
  n: Vec3;
}

function outerWalls(g: CompassGeometry): Wall[] {
  const w = g.W / 2;
  const d = g.D / 2;
  return [
    { origin: { x: w, y: -d, z: 0 }, U: { x: -1, y: 0, z: 0 }, len: g.W, n: { x: 0, y: -1, z: 0 } },
    { origin: { x: -w, y: -d, z: 0 }, U: { x: 0, y: 1, z: 0 }, len: g.D, n: { x: -1, y: 0, z: 0 } },
    { origin: { x: w, y: d, z: 0 }, U: { x: 0, y: -1, z: 0 }, len: g.D, n: { x: 1, y: 0, z: 0 } },
    { origin: { x: -w, y: d, z: 0 }, U: { x: 1, y: 0, z: 0 }, len: g.W, n: { x: 0, y: 1, z: 0 } },
  ];
}

function paintWall(s: Sheet, g: CompassGeometry, wall: Wall, rng: Rng, wear: number): void {
  const { ctx } = s;
  const lit = lambert(wall.n, g.yaw);
  onFace(s, faceAffine(g, wall.origin, wall.U, { x: 0, y: 0, z: 1 }));
  const L = wall.len;
  const H = g.H;
  // Faces drawn with v up the wall: flip so v = 0 is the chart.
  const base = mix(COL.lacquer, COL.lacquerLit, lit * 0.9);
  const gr = ctx.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, css(mix(base, rgb(0, 0, 0), 0.45)));
  gr.addColorStop(0.75, css(base));
  gr.addColorStop(1, css(mix(base, COL.lacquerLit, 0.5)));
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, L, H);
  grain(s, L, H, rng, mix(COL.wood, COL.woodLit, lit), 0.18 + wear * 0.1);
  chips(s, L, H, rng, Math.round(2 + wear * 5), mix(COL.wood, COL.woodLit, lit));
  // The worn top edge catches the moon.
  ctx.fillStyle = css(mix(COL.woodLit, rgb(255, 214, 150), lit * 0.6), 0.25 + lit * 0.55);
  ctx.fillRect(0, H - Math.max(0.6, H * 0.06), L, Math.max(0.6, H * 0.06));
  // Brass corner brackets down both ends.
  const cap = g.W * 0.13;
  for (const x0 of [0, L - cap]) {
    ctx.save();
    ctx.translate(x0, 0);
    brassPlate(s, cap, H, lit, rng, wear);
    ctx.restore();
  }
  // A brass ring on the right wall near the front for the cord.
  if (wall.n.x > 0.5) {
    ctx.strokeStyle = css(mix(COL.brassDark, COL.brassLit, lit), 0.95);
    ctx.lineWidth = Math.max(0.8, g.W * 0.014);
    ctx.beginPath();
    ctx.ellipse(cap * 1.6, H * 0.5, g.W * 0.035, g.W * 0.045, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function paintChart(s: Sheet, g: CompassGeometry): void {
  const { ctx } = s;
  // A soft patch of moonlight on the chart: just enough to see the shadow on.
  onFace(s, faceAffine(g, { x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }));
  const r = g.W * 1.35;
  const pool = ctx.createRadialGradient(g.W * 0.25, g.W * 0.15, 0, g.W * 0.25, g.W * 0.15, r);
  pool.addColorStop(0, css(rgb(200, 140, 70), 0.16));
  pool.addColorStop(0.55, css(rgb(160, 100, 50), 0.07));
  pool.addColorStop(1, css(rgb(120, 70, 30), 0));
  ctx.fillStyle = pool;
  ctx.fillRect(-r, -r, r * 2.6, r * 2.4);
}

/** The cord's centre line on the chart (box space, z = 0), from under the ring out to the frayed end. */
export function cordPath(g: CompassGeometry): Vec3[] {
  const W = g.W;
  const pts: Vec3[] = [];
  const p0 = { x: W * 0.52, y: W * 0.32 };
  const c1 = { x: W * 0.78, y: W * 0.62 };
  const c2 = { x: W * 0.8, y: W * 0.95 };
  const p1 = { x: W * 1.15, y: W * 0.86 };
  const c3 = { x: W * 1.5, y: W * 0.78 };
  const c4 = { x: W * 1.48, y: W * 0.52 };
  const p2 = { x: W * 1.86, y: W * 0.6 };
  const bez = (a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }, d: { x: number; y: number }, t: number) => {
    const u = 1 - t;
    return {
      x: u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * d.x,
      y: u * u * u * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t * t * t * d.y,
    };
  };
  for (let i = 0; i <= 14; i++) {
    const p = bez(p0, c1, c2, p1, i / 14);
    pts.push({ x: p.x, y: p.y, z: 0 });
  }
  for (let i = 1; i <= 14; i++) {
    const p = bez(p1, c3, c4, p2, i / 14);
    pts.push({ x: p.x, y: p.y, z: 0 });
  }
  return pts;
}

function paintCord(s: Sheet, g: CompassGeometry, rng: Rng): void {
  const { ctx } = s;
  const path = cordPath(g).map((p) => project(g, p));
  // From the ring on the wall down to the chart.
  const ring = project(g, { x: g.W / 2, y: g.D / 2 - g.W * 0.21, z: g.H * 0.5 });
  const all = [ring, ...path];
  const width = Math.max(2.2, g.W * 0.042);
  softPoly(s, all.map((p) => ({ x: p.x - width * 0.5, y: p.y + width * 0.9 })), width * 0.9, "rgb(0 0 0 / 0.75)", width * 1.2);
  onScreen(s);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const stroke = (w: number, color: string, dx = 0, dy = 0, upto = all.length) => {
    ctx.beginPath();
    all.slice(0, upto).forEach((p, i) => (i ? ctx.lineTo(p.x + dx, p.y + dy) : ctx.moveTo(p.x + dx, p.y + dy)));
    ctx.lineWidth = w;
    ctx.strokeStyle = color;
    ctx.stroke();
  };
  stroke(width, css(COL.leather));
  stroke(width * 0.45, css(COL.leatherLit, 0.7), width * 0.12, -width * 0.2);
  // The twist of the cord: short dark slashes along it.
  ctx.strokeStyle = css(rgb(20, 12, 6), 0.55);
  ctx.lineWidth = Math.max(0.5, width * 0.18);
  for (let i = 1; i < all.length - 1; i++) {
    const a = all[i];
    const b = all[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    for (let k = 0; k < 2; k++) {
      const t = (k + 0.5) / 2;
      const x = a.x + dx * t;
      const y = a.y + dy * t;
      ctx.beginPath();
      ctx.moveTo(x - nx * width * 0.45 - (dx / len) * width * 0.3, y - ny * width * 0.45 - (dy / len) * width * 0.3);
      ctx.lineTo(x + nx * width * 0.45 + (dx / len) * width * 0.3, y + ny * width * 0.45 + (dy / len) * width * 0.3);
      ctx.stroke();
    }
  }
  // Frayed end.
  const end = all[all.length - 1];
  const prev = all[all.length - 3];
  const ang = Math.atan2(end.y - prev.y, end.x - prev.x);
  ctx.lineWidth = Math.max(0.5, width * 0.16);
  for (let i = 0; i < 5; i++) {
    const a = ang + (rng() - 0.5) * 0.9;
    const l = width * (1 + rng() * 1.6);
    ctx.strokeStyle = css(mix(COL.leather, COL.leatherLit, rng()), 0.8);
    ctx.beginPath();
    ctx.moveTo(end.x, end.y);
    ctx.quadraticCurveTo(end.x + Math.cos(a) * l * 0.6, end.y + Math.sin(a) * l * 0.6 + (rng() - 0.5) * 2, end.x + Math.cos(a) * l, end.y + Math.sin(a) * l);
    ctx.stroke();
  }
}

function paintShadow(s: Sheet, g: CompassGeometry): void {
  const w = g.W / 2;
  const d = g.D / 2;
  const foot = (dx: number, dy: number, grow: number) =>
    [
      { x: -w - grow, y: -d - grow },
      { x: w + grow, y: -d - grow },
      { x: w + grow, y: d + grow },
      { x: -w - grow, y: d + grow },
    ].map((p) => project(g, { x: p.x + dx, y: p.y + dy, z: 0 }));
  // Cast away from the moon (front-left), then a tight contact shadow.
  softPoly(s, foot(-g.W * 0.16, g.W * 0.2, g.W * 0.02), g.W * 0.16, "rgb(0 0 0 / 0.78)");
  softPoly(s, foot(-g.W * 0.03, g.W * 0.04, 0), g.W * 0.035, "rgb(0 0 0 / 0.9)");
}

function paintWell(s: Sheet, g: CompassGeometry, rng: Rng, wear: number): void {
  const { ctx } = s;
  const iw = g.W / 2 - g.wall;
  const id = g.D / 2 - g.wall;
  // Floor.
  onFace(s, faceAffine(g, { x: 0, y: 0, z: g.dialZ }, { x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }));
  ctx.fillStyle = css(COL.well);
  ctx.fillRect(-iw, -id, iw * 2, id * 2);
  // Inner walls that face the viewer (the inside of the back and one side wall).
  const inner: Wall[] = [
    { origin: { x: -iw, y: -id, z: g.dialZ }, U: { x: 1, y: 0, z: 0 }, len: iw * 2, n: { x: 0, y: 1, z: 0 } },
    { origin: { x: -iw, y: id, z: g.dialZ }, U: { x: 0, y: -1, z: 0 }, len: id * 2, n: { x: 1, y: 0, z: 0 } },
    { origin: { x: iw, y: -id, z: g.dialZ }, U: { x: 0, y: 1, z: 0 }, len: id * 2, n: { x: -1, y: 0, z: 0 } },
  ];
  const h = g.H - g.dialZ;
  for (const wall of inner) {
    if (!facesViewer(g, wall.n)) continue;
    const lit = lambert(wall.n, g.yaw);
    onFace(s, faceAffine(g, wall.origin, wall.U, { x: 0, y: 0, z: 1 }));
    const gr = ctx.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, css(rgb(6, 4, 3)));
    gr.addColorStop(1, css(mix(COL.well, COL.wood, 0.15 + lit * 0.55)));
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, wall.len, h);
    grain(s, wall.len, h, rng, COL.wood, 0.08 + lit * 0.12);
  }
  // The dial on the floor: brass bezel, parchment face, the rose.
  onFace(s, faceAffine(g, { x: 0, y: g.dialY, z: g.dialZ }, { x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }));
  const r = g.dialR;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.09, 0, Math.PI * 2);
  const bz = ctx.createLinearGradient(r, -r, -r, r);
  bz.addColorStop(0, css(COL.brassLit));
  bz.addColorStop(0.45, css(COL.brass));
  bz.addColorStop(1, css(COL.brassDark));
  ctx.fillStyle = bz;
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.09, 0, Math.PI * 2);
  ctx.clip();
  for (let i = 0; i < 4 + wear * 6; i++) {
    const a = rng() * Math.PI * 2;
    const gx = Math.cos(a) * r * 1.05;
    const gy = Math.sin(a) * r * 1.05;
    const vg = ctx.createRadialGradient(gx, gy, 0, gx, gy, r * 0.22);
    vg.addColorStop(0, css(COL.verdigris, 0.6 * wear + 0.15));
    vg.addColorStop(1, css(COL.verdigris, 0));
    ctx.fillStyle = vg;
    ctx.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);
  }
  ctx.restore();
  paintDial(s, r, rng, wear);
  // The walls' shadow across the back-right of the well (the moon is behind them).
  onFace(s, faceAffine(g, { x: 0, y: 0, z: g.dialZ }, { x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }));
  const sh = ctx.createLinearGradient(iw, -id, iw * 0.1, -id * 0.1);
  sh.addColorStop(0, "rgb(0 0 0 / 0.55)");
  sh.addColorStop(0.45, "rgb(0 0 0 / 0.18)");
  sh.addColorStop(1, "rgb(0 0 0 / 0)");
  ctx.fillStyle = sh;
  ctx.fillRect(-iw, -id, iw * 2, id * 2);
}

/** The dial face, drawn flat at the origin with radius r (the face matrix projects it). */
function paintDial(s: Sheet, r: number, rng: Rng, wear: number): void {
  const { ctx } = s;
  const face = ctx.createRadialGradient(-r * 0.2, -r * 0.25, r * 0.1, 0, 0, r);
  face.addColorStop(0, css(COL.ivory));
  face.addColorStop(0.72, css(mix(COL.ivory, COL.ivoryEdge, 0.3)));
  face.addColorStop(1, css(COL.ivoryEdge));
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = face;
  ctx.fill();
  ctx.save();
  ctx.clip();
  stains(s, r, rng, Math.round(8 + wear * 10));
  const ink = css(COL.ink, 0.85);
  const jit = () => (rng() - 0.5) * r * 0.012;
  ctx.lineCap = "round";
  // Two rings and the ticks between them, by hand.
  ctx.strokeStyle = ink;
  for (const rr of [0.93, 0.8]) {
    ctx.lineWidth = Math.max(0.5, r * 0.022);
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const q = r * rr + jit();
      if (i === 0) ctx.moveTo(Math.cos(a) * q, Math.sin(a) * q);
      else ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2 - Math.PI / 2;
    const long = i % 4 === 0;
    ctx.lineWidth = Math.max(0.45, r * (long ? 0.026 : 0.016));
    const r0 = r * (long ? 0.8 : 0.86);
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * (r * 0.93 + jit()), Math.sin(a) * (r * 0.93 + jit()));
    ctx.stroke();
  }
  // Sixteen hairline rays.
  ctx.lineWidth = Math.max(0.35, r * 0.01);
  ctx.strokeStyle = css(COL.ink, 0.45);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + Math.PI / 16;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5);
    ctx.stroke();
  }
  // The rose: four long and four short points, each half shaded, slightly uneven.
  const point = (a: number, len: number, half: number, fillDark: string, fillLight: string) => {
    const tip = { x: Math.cos(a) * len + jit(), y: Math.sin(a) * len + jit() };
    const l = { x: Math.cos(a - Math.PI / 2) * half, y: Math.sin(a - Math.PI / 2) * half };
    const rt = { x: Math.cos(a + Math.PI / 2) * half, y: Math.sin(a + Math.PI / 2) * half };
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(l.x, l.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.closePath();
    ctx.fillStyle = fillDark;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(rt.x, rt.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.closePath();
    ctx.fillStyle = fillLight;
    ctx.fill();
    ctx.lineWidth = Math.max(0.4, r * 0.012);
    ctx.strokeStyle = css(COL.ink, 0.5);
    ctx.beginPath();
    ctx.moveTo(l.x, l.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.lineTo(rt.x, rt.y);
    ctx.stroke();
  };
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4 - Math.PI / 2;
    point(a, r * 0.42, r * 0.075, css(COL.inkRed, 0.42), css(mix(COL.ivory, COL.inkRed, 0.08), 0.9));
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 - Math.PI / 2;
    point(a, r * 0.66, r * 0.1, css(mix(COL.ink, COL.ivoryEdge, 0.35), 0.55), css(mix(COL.ivory, COL.ink, 0.04), 0.95));
  }
  // A small trefoil past the top point (a plain heraldic flourish, drawn by us).
  ctx.fillStyle = css(COL.inkRed, 0.8);
  for (const [dx, dy, rr] of [
    [0, -0.86, 0.05],
    [-0.05, -0.83, 0.035],
    [0.05, -0.83, 0.035],
  ] as const) {
    ctx.beginPath();
    ctx.arc(dx * r, dy * r, rr * r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.075, 0, Math.PI * 2);
  ctx.fillStyle = css(COL.ivory);
  ctx.fill();
  ctx.lineWidth = Math.max(0.4, r * 0.015);
  ctx.strokeStyle = ink;
  ctx.stroke();
  // Age: the edge of the face browns.
  const edge = ctx.createRadialGradient(0, 0, r * 0.7, 0, 0, r);
  edge.addColorStop(0, "rgb(80 50 20 / 0)");
  edge.addColorStop(1, `rgb(80 50 20 / ${(0.3 + wear * 0.2).toFixed(2)})`);
  ctx.fillStyle = edge;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
}

function paintRim(s: Sheet, g: CompassGeometry, rng: Rng, wear: number): void {
  const { ctx } = s;
  const w = g.W / 2;
  const d = g.D / 2;
  const iw = w - g.wall;
  const id = d - g.wall;
  const lit = lambert({ x: 0, y: 0, z: 1 }, g.yaw);
  onFace(s, faceAffine(g, { x: -w, y: -d, z: g.H }, { x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }));
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, g.W, g.D);
  ctx.rect(w - iw, d - id, iw * 2, id * 2);
  ctx.clip("evenodd");
  ctx.fillStyle = css(mix(COL.lacquer, COL.lacquerLit, lit * 0.75));
  ctx.fillRect(0, 0, g.W, g.D);
  grain(s, g.W, g.D, rng, COL.wood, 0.12 + wear * 0.08);
  chips(s, g.W, g.D, rng, Math.round(3 + wear * 6), COL.woodLit);
  // Worn, lighter lips on the edges that face the moon (back and right), dark inner lip.
  ctx.fillStyle = css(rgb(240, 190, 120), 0.35);
  ctx.fillRect(0, 0, g.W, Math.max(0.7, g.W * 0.012));
  ctx.fillRect(g.W - Math.max(0.7, g.W * 0.012), 0, Math.max(0.7, g.W * 0.012), g.D);
  ctx.strokeStyle = "rgb(0 0 0 / 0.7)";
  ctx.lineWidth = Math.max(0.6, g.W * 0.01);
  ctx.strokeRect(w - iw, d - id, iw * 2, id * 2);
  ctx.restore();
  // Brass corner caps on the rim.
  const cap = g.W * 0.13;
  for (const [x0, y0] of [
    [0, 0],
    [g.W - cap, 0],
    [0, g.D - cap],
    [g.W - cap, g.D - cap],
  ] as const) {
    ctx.save();
    ctx.translate(x0, y0);
    brassPlate(s, cap, cap, lit, rng, wear);
    ctx.fillStyle = css(COL.brassDark, 0.9);
    ctx.beginPath();
    ctx.arc(cap / 2, cap / 2, Math.max(0.5, cap * 0.12), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Hinge knuckles on the back edge.
  for (const x0 of [g.W * 0.24, g.W * 0.66]) {
    ctx.save();
    ctx.translate(x0, -g.W * 0.01);
    brassPlate(s, g.W * 0.1, g.W * 0.045, 0.9, rng, wear * 0.6);
    ctx.restore();
  }
}

/** Paints the whole still layer. Returns the CSS box it occupies relative to the footprint centre. */
export function paintBase(canvas: HTMLCanvasElement, g: CompassGeometry, dpr: number, wear: number, seed = 7): { left: number; top: number } | null {
  const box = baseBox(g);
  const s = sheet(canvas, dpr, box.left, box.top, box.width, box.height);
  if (!s) return null;
  const rng = createRng(seed);
  paintChart(s, g);
  paintShadow(s, g);
  for (const wall of outerWalls(g)) if (facesViewer(g, wall.n)) paintWall(s, g, wall, rng, wear);
  paintCord(s, g, rng);
  paintWell(s, g, rng, wear);
  paintRim(s, g, rng, wear);
  onScreen(s);
  return { left: box.left, top: box.top };
}
