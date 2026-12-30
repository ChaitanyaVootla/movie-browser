/**
 * The cassette drawn in canvas 2D, in cassette units (100 wide, ~1 mm each),
 * lit from the upper left. Everything but the tape packs is painted ONCE per
 * size: the face (scuffed cream shell, a creased paper label with our own
 * scrawl, four screws, the head area), the window's clear plastic (dust,
 * hairline scratches), and the hub in two states (sharp, and spun into a
 * motion blur). Only the packs are repainted, and only while the tape moves
 * fast enough for their size to change.
 */

import { PAINTED_ONCE } from "../kit/link";
import { drawScrawl, drawSwash, scrawlWidth, seeded } from "./scrawl";
import { FACE_H, FACE_W, FULL_R, HUB_HOLE_R, HUB_LEFT, HUB_R, HUB_RIGHT } from "./reels";

/** The window in the shell (clear plastic), and the label's opening around it. */
export const WINDOW = { x: 22, y: 23, w: 56, h: 15, r: 3.4 };
const LABEL_HOLE = { x: 20.2, y: 21.4, w: 59.6, h: 18.2, r: 4.2 };
const LABEL = { x: 7.2, y: 4.4, w: 85.6, h: 40.4 };
/** The interior canvas covers the window plus a margin (parallax when tilted). */
export const INTERIOR = { x: 17, y: 18.5, w: 66, h: 24 };
/** The hub sprite's box, a square of this side centred on the hub. */
export const HUB_BOX = HUB_R * 2.16;
export const SCREWS: readonly (readonly [number, number])[] = [
  [4.3, 4.7],
  [95.7, 4.7],
  [4.3, 59.3],
  [95.7, 59.3],
];

type Ctx = CanvasRenderingContext2D;

/** Sizes `canvas` to `cssW` × `cssH` CSS px at `dpr` and returns a context scaled to units (`unitsW` across). */
export function unitContext(canvas: HTMLCanvasElement, cssW: number, cssH: number, dpr: number, unitsW: number): Ctx | null {
  const w = Math.max(1, Math.round(cssW * dpr));
  const h = Math.max(1, Math.round(cssH * dpr));
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;
  const ctx = canvas.getContext("2d", PAINTED_ONCE);
  if (!ctx) return null;
  const k = w / unitsW;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.clearRect(0, 0, unitsW, h / k);
  return ctx;
}

function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Speckle, scuffs and grime: the plastic has been in a pocket since 1988. */
function wearShell(ctx: Ctx, rnd: () => number): void {
  // Fine speckle (moulded plastic is never one flat colour).
  for (let i = 0; i < 900; i++) {
    const x = rnd() * FACE_W;
    const y = rnd() * FACE_H;
    ctx.fillStyle = rnd() < 0.5 ? "rgba(90,70,40,0.07)" : "rgba(255,252,240,0.09)";
    ctx.fillRect(x, y, 0.22 + rnd() * 0.3, 0.22 + rnd() * 0.3);
  }
  // Scuffs: short pale scratches, more toward the edges and corners.
  ctx.lineCap = "round";
  for (let i = 0; i < 130; i++) {
    const edge = rnd();
    let x: number;
    let y: number;
    if (edge < 0.6) {
      const side = Math.floor(rnd() * 4);
      x = side === 0 ? rnd() * 7 : side === 1 ? FACE_W - rnd() * 7 : rnd() * FACE_W;
      y = side === 2 ? rnd() * 5 : side === 3 ? FACE_H - rnd() * 6 : rnd() * FACE_H;
    } else {
      x = rnd() * FACE_W;
      y = 44 + rnd() * 19;
    }
    const a = rnd() * Math.PI;
    const len = 0.8 + rnd() * 4;
    ctx.strokeStyle = rnd() < 0.65 ? `rgba(255,250,236,${0.3 + rnd() * 0.3})` : `rgba(70,52,30,${0.16 + rnd() * 0.16})`;
    ctx.lineWidth = 0.14 + rnd() * 0.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + (rnd() - 0.5), y + Math.sin(a) * len * 0.5, x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }
  // Rubbed matte patches where thumbs have held it for years.
  for (const [gx, gy, gr] of [
    [3, 3, 7],
    [97, 62, 8],
    [97, 2, 5],
  ] as const) {
    const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
    g.addColorStop(0, "rgba(250,244,226,0.35)");
    g.addColorStop(1, "rgba(250,244,226,0)");
    ctx.fillStyle = g;
    ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
  }
  // Grime in the low corners and along the bottom edge.
  for (const [gx, gy, gr] of [
    [6, 60, 9],
    [94, 61, 10],
    [50, 64, 18],
    [2, 30, 6],
  ] as const) {
    const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
    g.addColorStop(0, "rgba(96,74,42,0.2)");
    g.addColorStop(1, "rgba(96,74,42,0)");
    ctx.fillStyle = g;
    ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
  }
}

function screw(ctx: Ctx, x: number, y: number, rot: number): void {
  // Countersink: a dark ring, lit edge below right (it is a hollow).
  ctx.fillStyle = "rgba(60,44,24,0.45)";
  ctx.beginPath();
  ctx.arc(x, y, 1.95, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,248,230,0.55)";
  ctx.lineWidth = 0.25;
  ctx.beginPath();
  ctx.arc(x, y, 1.95, -0.2, Math.PI * 0.75);
  ctx.stroke();
  // The steel head, lit from the upper left, a bit dull.
  const g = ctx.createRadialGradient(x - 0.6, y - 0.6, 0.1, x, y, 1.6);
  g.addColorStop(0, "#e9eaea");
  g.addColorStop(0.45, "#a9a9a6");
  g.addColorStop(1, "#5d5a54");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, 1.5, 0, Math.PI * 2);
  ctx.fill();
  // Phillips slot, with a lit lower lip.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.lineCap = "round";
  for (const [dx, dy, color, w] of [
    [0.12, 0.12, "rgba(255,255,255,0.45)", 0.32],
    [0, 0, "#2c2a27", 0.38],
  ] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(-0.95 + dx, dy);
    ctx.lineTo(0.95 + dx, dy);
    ctx.moveTo(dx, -0.95 + dy);
    ctx.lineTo(dx, 0.95 + dy);
    ctx.stroke();
  }
  ctx.restore();
}

/** Tiny fake print: rows of dashes the size of 2 pt type (reads as text, says nothing). */
function finePrint(ctx: Ctx, x: number, y: number, w: number, rnd: () => number, color: string): void {
  ctx.fillStyle = color;
  let px = x;
  while (px < x + w) {
    const word = 1 + rnd() * 3.2;
    ctx.fillRect(px, y, Math.min(word, x + w - px), 0.7);
    px += word + 0.7;
  }
}

function paintLabel(ctx: Ctx, vol: number, rnd: () => number): void {
  const L = LABEL;
  ctx.save();
  // A soft shadow under the sticker's edge (it is a layer of paper).
  ctx.shadowColor = "rgba(70,50,25,0.35)";
  ctx.shadowBlur = 0.6;
  ctx.shadowOffsetY = 0.25;
  rr(ctx, L.x, L.y, L.w, L.h, 1.4);
  const paper = ctx.createLinearGradient(L.x, L.y, L.x + L.w, L.y + L.h);
  paper.addColorStop(0, "#f7f1df");
  paper.addColorStop(0.55, "#efe6cd");
  paper.addColorStop(1, "#e4d7b6");
  ctx.fillStyle = paper;
  ctx.fill();
  ctx.restore();

  ctx.save();
  rr(ctx, L.x, L.y, L.w, L.h, 1.4);
  ctx.clip();
  // Paper fibre and age.
  for (let i = 0; i < 520; i++) {
    ctx.fillStyle = rnd() < 0.6 ? "rgba(120,96,60,0.06)" : "rgba(255,255,250,0.12)";
    const x = L.x + rnd() * L.w;
    const y = L.y + rnd() * L.h;
    ctx.fillRect(x, y, 0.15 + rnd() * 1.2, 0.12);
  }
  const age = ctx.createRadialGradient(50, 22, 18, 50, 22, 52);
  age.addColorStop(0, "rgba(160,120,60,0)");
  age.addColorStop(1, "rgba(160,120,60,0.2)");
  ctx.fillStyle = age;
  ctx.fillRect(L.x, L.y, L.w, L.h);
  // An old drip that dried: a faint ring stain on the right.
  ctx.strokeStyle = "rgba(150,104,48,0.16)";
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.ellipse(86, 15.5, 4.2, 3.6, 0.3, 0.4, Math.PI * 1.7);
  ctx.stroke();
  ctx.fillStyle = "rgba(170,124,60,0.06)";
  ctx.beginPath();
  ctx.ellipse(86, 15.5, 4, 3.4, 0.3, 0, Math.PI * 2);
  ctx.fill();
  // Worn, slightly grubby corners of the sticker.
  for (const [cx, cy] of [
    [L.x, L.y],
    [L.x + L.w, L.y],
    [L.x, L.y + L.h],
    [L.x + L.w, L.y + L.h],
  ] as const) {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 4);
    g.addColorStop(0, "rgba(120,90,50,0.28)");
    g.addColorStop(1, "rgba(120,90,50,0)");
    ctx.fillStyle = g;
    ctx.fillRect(cx - 4, cy - 4, 8, 8);
  }

  // Printed: the side letter in a box, the ruled lines, the stripes, the length.
  ctx.fillStyle = "#c8562a";
  rr(ctx, 9, 6.4, 5.6, 6.2, 0.8);
  ctx.fill();
  ctx.fillStyle = "#f6efdc";
  ctx.font = "700 5.2px Arial, Helvetica, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("A", 11.8, 11.6);
  ctx.strokeStyle = "rgba(70,96,128,0.42)";
  ctx.lineWidth = 0.22;
  for (const y of [13.4, 19.4]) {
    ctx.beginPath();
    ctx.moveTo(16.4, y);
    ctx.lineTo(L.x + L.w - 2.2, y);
    ctx.stroke();
  }
  // The stripe band through the window zone (seventies orange, mustard, brown).
  const stripes: readonly (readonly [number, number, string])[] = [
    [24.4, 2.1, "#e5742c"],
    [26.9, 1.2, "#e9ae45"],
    [28.5, 0.9, "#8a4527"],
    [33.4, 0.5, "#8a4527"],
  ];
  for (const [y, h, c] of stripes) {
    ctx.fillStyle = c;
    ctx.fillRect(L.x, y, L.w, h);
  }
  ctx.fillStyle = "#3b2a1e";
  ctx.font = "700 3.4px Arial, Helvetica, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("C-90", L.x + L.w - 2.4, 43);
  ctx.textAlign = "left";
  ctx.font = "700 2.2px Arial, Helvetica, sans-serif";
  ctx.fillText("NORMAL · TYPE I", 9, 42.6);
  finePrint(ctx, 9, 37.4, 9, rnd, "rgba(59,42,30,0.55)");
  finePrint(ctx, 82, 37.4, 8.6, rnd, "rgba(59,42,30,0.55)");

  // Our own scrawl, a felt-tip in a hurry.
  const ink = "#16224f";
  const style = { cap: 6.2, pen: 0.13, color: ink, slant: 0.2, seed: 1988 + vol };
  const text = `Awesome Mix Vol. ${vol}`;
  const width = scrawlWidth(text) * style.cap;
  const x0 = 17.2 + Math.max(0, (L.x + L.w - 19.6 - width) * 0.5);
  const end = drawScrawl(ctx, text, x0, 12.5, style);
  drawSwash(ctx, x0 + style.cap * 0.1, Math.min(L.x + L.w - 3, end + 1), 15.6, { ...style, seed: 7 });

  // A crease across the label (paper bent once and flattened): a lit ridge with its shadow.
  ctx.lineCap = "round";
  const crease = (x0c: number, y0c: number, x1c: number, y1c: number, a: number) => {
    ctx.strokeStyle = `rgba(255,255,248,${0.85 * a})`;
    ctx.lineWidth = 0.38;
    ctx.beginPath();
    ctx.moveTo(x0c, y0c);
    ctx.quadraticCurveTo((x0c + x1c) / 2 + 0.6, (y0c + y1c) / 2 - 0.3, x1c, y1c);
    ctx.stroke();
    ctx.strokeStyle = `rgba(110,84,48,${0.5 * a})`;
    ctx.lineWidth = 0.42;
    ctx.beginPath();
    ctx.moveTo(x0c + 0.3, y0c + 0.25);
    ctx.quadraticCurveTo((x0c + x1c) / 2 + 0.9, (y0c + y1c) / 2, x1c + 0.3, y1c + 0.25);
    ctx.stroke();
  };
  // The main crease runs from the top edge to the window: the paper on its right
  // was bent down once, so it sits in a soft shade that fades away from the fold.
  const fold = ctx.createLinearGradient(64.5, 12.5, 71.5, 9.5);
  fold.addColorStop(0, "rgba(110,80,40,0.2)");
  fold.addColorStop(1, "rgba(110,80,40,0)");
  ctx.fillStyle = fold;
  ctx.beginPath();
  ctx.moveTo(60.5, L.y);
  ctx.quadraticCurveTo(66, 12.5, 69.5, 21.4);
  ctx.lineTo(80, 21.4);
  ctx.lineTo(76, L.y);
  ctx.closePath();
  ctx.fill();
  const lit = ctx.createLinearGradient(64.5, 12.5, 59, 14.5);
  lit.addColorStop(0, "rgba(255,255,248,0.3)");
  lit.addColorStop(1, "rgba(255,255,248,0)");
  ctx.fillStyle = lit;
  ctx.beginPath();
  ctx.moveTo(60.5, L.y);
  ctx.quadraticCurveTo(66, 12.5, 69.5, 21.4);
  ctx.lineTo(62, 21.4);
  ctx.lineTo(55, L.y);
  ctx.closePath();
  ctx.fill();
  crease(60.5, L.y, 69.2, 21.4, 0.7);
  crease(83.5, 40.5, 92.8, 33, 0.6);
  crease(8, 30, 15.5, 44.8, 0.45);
  ctx.restore();

  // The label's opening around the window, with a thin cut edge.
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  rr(ctx, LABEL_HOLE.x, LABEL_HOLE.y, LABEL_HOLE.w, LABEL_HOLE.h, LABEL_HOLE.r);
  ctx.fill();
  ctx.restore();
}

function paintHeadArea(ctx: Ctx, rnd: () => number): void {
  // The raised trapezoid at the bottom (where the heads go in).
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(20.5, 47.2);
  ctx.lineTo(79.5, 47.2);
  ctx.quadraticCurveTo(81, 47.2, 81.5, 48.6);
  ctx.lineTo(85.5, FACE_H);
  ctx.lineTo(14.5, FACE_H);
  ctx.lineTo(18.5, 48.6);
  ctx.quadraticCurveTo(19, 47.2, 20.5, 47.2);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, 47, 0, FACE_H);
  g.addColorStop(0, "#e9dfc6");
  g.addColorStop(1, "#d6c8a6");
  ctx.fillStyle = g;
  ctx.shadowColor = "rgba(60,42,20,0.45)";
  ctx.shadowBlur = 0.8;
  ctx.shadowOffsetX = 0.35;
  ctx.shadowOffsetY = 0.45;
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = "rgba(255,250,236,0.7)";
  ctx.lineWidth = 0.3;
  ctx.beginPath();
  ctx.moveTo(18.5, 48.6);
  ctx.quadraticCurveTo(19, 47.2, 20.5, 47.2);
  ctx.lineTo(79.5, 47.2);
  ctx.stroke();
  ctx.restore();

  // Openings where the tape shows: the head window and the two pinch-roller ports.
  const ports: readonly (readonly [number, number, number])[] = [
    [42.5, 57.2, 15],
    [30.5, 59.4, 6],
    [63.5, 59.4, 6],
  ];
  for (const [x, y, w] of ports) {
    ctx.fillStyle = "#1b120c";
    rr(ctx, x, y, w, FACE_H - y + 1, 0.6);
    ctx.fill();
    // The tape running across the opening, a lit upper edge.
    ctx.fillStyle = "#5a321d";
    ctx.fillRect(x, 60.4, w, 1.5);
    ctx.fillStyle = "rgba(220,150,100,0.45)";
    ctx.fillRect(x, 60.4, w, 0.28);
    // The cut's shadow on the top edge of the opening.
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(x, y, w, 0.5);
  }
  // A felt pad behind the head window.
  ctx.fillStyle = "#3a3330";
  ctx.fillRect(48.2, 58.2, 3.6, 1.8);
  // The capstan holes (see-through) and the two small square guide holes.
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  for (const x of [26.6, 73.4]) {
    ctx.beginPath();
    ctx.arc(x, 53.6, 1.95, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const x of [38.2, 60.4]) ctx.fillRect(x, 52.2, 1.4, 1.4);
  ctx.restore();
  ctx.strokeStyle = "rgba(60,42,20,0.55)";
  ctx.lineWidth = 0.35;
  for (const x of [26.6, 73.4]) {
    ctx.beginPath();
    ctx.arc(x, 53.6, 2.05, Math.PI * 0.95, Math.PI * 1.95);
    ctx.stroke();
  }
  // Moulded grip ribs either side.
  ctx.lineWidth = 0.28;
  for (let i = 0; i < 5; i++) {
    for (const x of [9 + i * 1.3, 86.4 + i * 1.3]) {
      ctx.strokeStyle = "rgba(255,250,236,0.55)";
      ctx.beginPath();
      ctx.moveTo(x, 49);
      ctx.lineTo(x, 55);
      ctx.stroke();
      ctx.strokeStyle = "rgba(80,60,30,0.3)";
      ctx.beginPath();
      ctx.moveTo(x + 0.3, 49);
      ctx.lineTo(x + 0.3, 55);
      ctx.stroke();
    }
  }
  void rnd;
}

/** The face: shell, label, scrawl, head area, screws, with the window cut out. */
export function paintFace(canvas: HTMLCanvasElement, cssW: number, dpr: number, vol: number): void {
  const cssH = (cssW * FACE_H) / FACE_W;
  const ctx = unitContext(canvas, cssW, cssH, dpr, FACE_W);
  if (!ctx) return;
  const rnd = seeded(118340);

  // Shell: cream plastic, lit from the upper left.
  rr(ctx, 0, 0, FACE_W, FACE_H, 3.6);
  const base = ctx.createLinearGradient(0, 0, FACE_W, FACE_H);
  base.addColorStop(0, "#f2e8d0");
  base.addColorStop(0.5, "#e6d9b9");
  base.addColorStop(1, "#cdbb94");
  ctx.fillStyle = base;
  ctx.fill();
  ctx.save();
  rr(ctx, 0, 0, FACE_W, FACE_H, 3.6);
  ctx.clip();
  wearShell(ctx, rnd);
  // The moulded rim: lit top/left, shaded bottom/right.
  ctx.lineWidth = 0.5;
  ctx.strokeStyle = "rgba(255,252,240,0.75)";
  rr(ctx, 1.1, 1.1, FACE_W - 2.2, FACE_H - 2.2, 2.8);
  ctx.stroke();
  ctx.strokeStyle = "rgba(90,66,34,0.35)";
  rr(ctx, 1.5, 1.5, FACE_W - 2.2, FACE_H - 2.2, 2.8);
  ctx.stroke();
  // Ambient occlusion along the outer rim (the edge rolls away from the light).
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = "rgba(80,56,24,0.12)";
  rr(ctx, 0.8, 0.8, FACE_W - 1.6, FACE_H - 1.6, 3.2);
  ctx.stroke();
  // The label's recess: a step in the plastic.
  ctx.strokeStyle = "rgba(90,66,34,0.3)";
  ctx.lineWidth = 0.35;
  rr(ctx, LABEL.x - 0.9, LABEL.y - 0.9, LABEL.w + 1.8, LABEL.h + 1.8, 2);
  ctx.stroke();

  paintLabel(ctx, vol, rnd);

  // The window's moulded frame (shell plastic visible inside the label's opening).
  ctx.lineWidth = 0.55;
  ctx.strokeStyle = "rgba(80,58,30,0.55)";
  rr(ctx, WINDOW.x - 0.35, WINDOW.y - 0.35, WINDOW.w + 0.7, WINDOW.h + 0.7, WINDOW.r + 0.3);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,250,236,0.7)";
  ctx.lineWidth = 0.3;
  rr(ctx, LABEL_HOLE.x + 0.25, LABEL_HOLE.y + 0.25, LABEL_HOLE.w - 0.5, LABEL_HOLE.h - 0.5, LABEL_HOLE.r);
  ctx.stroke();

  paintHeadArea(ctx, rnd);
  SCREWS.forEach(([x, y], i) => screw(ctx, x, y, 0.4 + i * 0.9));

  // Light across the whole face (a broad soft sheen upper left, falling off).
  const light = ctx.createLinearGradient(0, 0, FACE_W * 0.9, FACE_H * 1.1);
  light.addColorStop(0, "rgba(255,255,250,0.16)");
  light.addColorStop(0.45, "rgba(255,255,250,0)");
  light.addColorStop(1, "rgba(40,24,8,0.2)");
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, FACE_W, FACE_H);
  ctx.globalCompositeOperation = "source-over";
  ctx.restore();

  // The window: cut through, the interior shows behind.
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  rr(ctx, WINDOW.x, WINDOW.y, WINDOW.w, WINDOW.h, WINDOW.r);
  ctx.fill();
  ctx.restore();
  // A crisp, slightly dark outline so it holds on any backdrop.
  ctx.strokeStyle = "rgba(48,32,14,0.55)";
  ctx.lineWidth = 0.4;
  rr(ctx, 0.2, 0.2, FACE_W - 0.4, FACE_H - 0.4, 3.5);
  ctx.stroke();
}

/** The clear plastic in the window: a faint smoke, hairline scratches, dust, an inner shadow. */
export function paintGlass(canvas: HTMLCanvasElement, cssW: number, dpr: number): void {
  const k = cssW / FACE_W;
  const ctx = unitContext(canvas, WINDOW.w * k, WINDOW.h * k, dpr, WINDOW.w);
  if (!ctx) return;
  const rnd = seeded(4242);
  const { w, h, r } = WINDOW;
  ctx.save();
  rr(ctx, 0, 0, w, h, r);
  ctx.clip();
  ctx.fillStyle = "rgba(235,240,245,0.07)";
  ctx.fillRect(0, 0, w, h);
  // Depth: the shell's edge shades the inside along the top and left.
  const top = ctx.createLinearGradient(0, 0, 0, 3.2);
  top.addColorStop(0, "rgba(20,12,4,0.5)");
  top.addColorStop(1, "rgba(20,12,4,0)");
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, w, 3.2);
  const left = ctx.createLinearGradient(0, 0, 3, 0);
  left.addColorStop(0, "rgba(20,12,4,0.38)");
  left.addColorStop(1, "rgba(20,12,4,0)");
  ctx.fillStyle = left;
  ctx.fillRect(0, 0, 3, h);
  // A fixed soft reflection across the upper part (the room's light in the plastic).
  const refl = ctx.createLinearGradient(0, 0, w * 0.4, h);
  refl.addColorStop(0, "rgba(255,255,255,0.16)");
  refl.addColorStop(0.35, "rgba(255,255,255,0.03)");
  refl.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = refl;
  ctx.fillRect(0, 0, w, h);
  // Hairline scratches.
  ctx.lineCap = "round";
  for (let i = 0; i < 16; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const a = -0.4 + rnd() * 0.8 + (rnd() < 0.3 ? Math.PI / 2 : 0);
    const len = 2 + rnd() * 9;
    ctx.strokeStyle = `rgba(255,255,255,${0.1 + rnd() * 0.16})`;
    ctx.lineWidth = 0.08 + rnd() * 0.08;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }
  // Dust: specks and a few fibres, gathered in the lower corners.
  for (let i = 0; i < 60; i++) {
    const corner = rnd() < 0.55;
    const x = corner ? (rnd() < 0.5 ? rnd() * 7 : w - rnd() * 7) : rnd() * w;
    const y = corner ? h - rnd() * 5 : rnd() * h;
    ctx.fillStyle = rnd() < 0.7 ? `rgba(245,238,225,${0.25 + rnd() * 0.4})` : `rgba(60,48,36,${0.3 + rnd() * 0.3})`;
    ctx.beginPath();
    ctx.arc(x, y, 0.14 + rnd() * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  // A thumbprint smudge on the plastic, upper right.
  ctx.lineWidth = 0.22;
  for (let i = 0; i < 9; i++) {
    ctx.strokeStyle = `rgba(255,250,240,${0.07 + (i % 2) * 0.04})`;
    ctx.beginPath();
    ctx.ellipse(w * 0.74, h * 0.34, 1 + i * 0.75, 0.8 + i * 0.6, -0.5, Math.PI * 0.1, Math.PI * 1.55);
    ctx.stroke();
  }
  for (let i = 0; i < 4; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    ctx.strokeStyle = "rgba(240,232,220,0.5)";
    ctx.lineWidth = 0.12;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + 0.6, y - 0.5, x + 1.1, y + 0.6, x + 1.6 + rnd(), y + rnd() * 0.4);
    ctx.stroke();
  }
  ctx.restore();
}

/** One hub, sharp, or spun into its motion blur (`blurred`). */
export function paintHub(canvas: HTMLCanvasElement, cssW: number, dpr: number, blurred: boolean): void {
  const k = cssW / FACE_W;
  const side = HUB_BOX * k;
  const ctx = unitContext(canvas, side, side, dpr, HUB_BOX);
  if (!ctx) return;
  const c = HUB_BOX / 2;
  const draw = (g: Ctx) => {
    g.save();
    g.translate(c, c);
    // White plastic ring.
    g.beginPath();
    g.arc(0, 0, HUB_R, 0, Math.PI * 2);
    g.arc(0, 0, HUB_HOLE_R, 0, Math.PI * 2, true);
    const pg = g.createRadialGradient(-1.6, -1.8, 0.5, 0, 0, HUB_R);
    pg.addColorStop(0, "#fffdf6");
    pg.addColorStop(0.7, "#ece5d4");
    pg.addColorStop(1, "#c9bfa8");
    g.fillStyle = pg;
    g.fill("evenodd");
    // The rim's edge and the hole's edge.
    g.strokeStyle = "rgba(70,56,36,0.55)";
    g.lineWidth = 0.22;
    g.beginPath();
    g.arc(0, 0, HUB_R - 0.1, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = "rgba(70,56,36,0.7)";
    g.beginPath();
    g.arc(0, 0, HUB_HOLE_R, 0, Math.PI * 2);
    g.stroke();
    // Six drive teeth pointing in.
    for (let i = 0; i < 6; i++) {
      g.save();
      g.rotate((i * Math.PI) / 3);
      g.fillStyle = "#f3eee2";
      g.beginPath();
      g.moveTo(HUB_HOLE_R + 0.15, -0.55);
      g.lineTo(HUB_HOLE_R - 1.15, -0.38);
      g.lineTo(HUB_HOLE_R - 1.15, 0.38);
      g.lineTo(HUB_HOLE_R + 0.15, 0.55);
      g.closePath();
      g.fill();
      g.strokeStyle = "rgba(70,56,36,0.55)";
      g.lineWidth = 0.14;
      g.stroke();
      g.restore();
    }
    // The tape clamp: a dark slot in the rim (shows the turning).
    g.fillStyle = "#3a2618";
    g.beginPath();
    g.moveTo(HUB_R + 0.05, -0.95);
    g.lineTo(HUB_R - 1.5, -0.55);
    g.lineTo(HUB_R - 1.5, 0.55);
    g.lineTo(HUB_R + 0.05, 0.95);
    g.closePath();
    g.fill();
    // A small moulded dot opposite.
    g.fillStyle = "rgba(90,70,44,0.5)";
    g.beginPath();
    g.arc(-(HUB_R - 1.1), 0, 0.42, 0, Math.PI * 2);
    g.fill();
    g.restore();
  };
  if (!blurred) {
    draw(ctx);
    return;
  }
  // Spin it: the average of many turned copies (additive, each 1/N).
  const tmp = document.createElement("canvas");
  const tctx = unitContext(tmp, side, side, dpr, HUB_BOX);
  if (!tctx) return;
  draw(tctx);
  const N = 36;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = 1 / N;
  const px = canvas.width / 2;
  for (let i = 0; i < N; i++) {
    ctx.setTransform(1, 0, 0, 1, px, px);
    ctx.rotate((i / N) * Math.PI * 2);
    ctx.drawImage(tmp, -px, -px);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}

/** Rings in the packs at fixed radii: tape layers. New ones appear at the edge as a pack grows. */
const RINGS: readonly (readonly [number, number])[] = (() => {
  const rnd = seeded(90);
  const out: [number, number][] = [];
  for (let r = HUB_R + 0.6; r < FULL_R; r += 0.5 + rnd() * 1.4) out.push([r, 0.04 + rnd() * 0.1]);
  return out;
})();

function pack(ctx: Ctx, x: number, y: number, r: number): void {
  // The pack: glossy brown tape, a sheen upper left from the light, darker below right.
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r);
  g.addColorStop(0, "#80502f");
  g.addColorStop(0.55, "#5b3420");
  g.addColorStop(1, "#3c2114");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 0.12;
  for (const [rr2, a] of RINGS) {
    if (rr2 > r - 0.15) break;
    ctx.strokeStyle = rr2 % 2 < 1 ? `rgba(20,10,4,${a})` : `rgba(200,140,90,${a * 0.8})`;
    ctx.beginPath();
    ctx.arc(x, y, rr2, 0, Math.PI * 2);
    ctx.stroke();
  }
  // The edge of the wound tape catches the light on its upper left.
  ctx.lineWidth = 0.35;
  ctx.strokeStyle = "rgba(240,180,130,0.5)";
  ctx.beginPath();
  ctx.arc(x, y, r - 0.18, Math.PI * 0.85, Math.PI * 1.65);
  ctx.stroke();
  ctx.strokeStyle = "rgba(10,4,0,0.55)";
  ctx.beginPath();
  ctx.arc(x, y, r - 0.1, -0.2, Math.PI * 0.7);
  ctx.stroke();
}

/** The inside behind the window: the liner, both packs. Cheap: two discs and their rings. */
export function paintInterior(canvas: HTMLCanvasElement, cssW: number, dpr: number, rLeft: number, rRight: number): void {
  const k = cssW / FACE_W;
  const ctx = unitContext(canvas, INTERIOR.w * k, INTERIOR.h * k, dpr, INTERIOR.w);
  if (!ctx) return;
  ctx.translate(-INTERIOR.x, -INTERIOR.y);
  // The liner sheet over the back shell: warm grey, finely ridged, in the shell's shade.
  const liner = ctx.createLinearGradient(0, INTERIOR.y, 0, INTERIOR.y + INTERIOR.h);
  liner.addColorStop(0, "#a99b7e");
  liner.addColorStop(0.5, "#c4b796");
  liner.addColorStop(1, "#b2a482");
  ctx.fillStyle = liner;
  ctx.fillRect(INTERIOR.x, INTERIOR.y, INTERIOR.w, INTERIOR.h);
  ctx.strokeStyle = "rgba(80,64,40,0.12)";
  ctx.lineWidth = 0.15;
  for (let x = INTERIOR.x; x < INTERIOR.x + INTERIOR.w; x += 1.1) {
    ctx.beginPath();
    ctx.moveTo(x, INTERIOR.y);
    ctx.lineTo(x + 3, INTERIOR.y + INTERIOR.h);
    ctx.stroke();
  }
  pack(ctx, HUB_LEFT.x, HUB_LEFT.y, rLeft);
  pack(ctx, HUB_RIGHT.x, HUB_RIGHT.y, rRight);
  // Through each hub's hole you see right through the cassette.
  ctx.globalCompositeOperation = "destination-out";
  for (const h of [HUB_LEFT, HUB_RIGHT]) {
    ctx.beginPath();
    ctx.arc(h.x, h.y, HUB_HOLE_R - 0.05, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
}
