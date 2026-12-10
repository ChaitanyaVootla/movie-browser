/**
 * Draws the world into the prop's one canvas: strings (taut curves that trail
 * their balloons), the knot on the letter with its little shadow, balloons
 * back to front, the escaping balloon's trailing string, the scraps of a pop
 * and the limp string it leaves. Only the region that changed is cleared.
 */

import { paintBalloon, type BalloonSprite } from "./art";
import type { BalloonScene } from "./layout";
import { BALLOON_COLORS, escapeAlpha, growScale, nubPoint, type Balloon, type BalloonWorld, type Chain } from "./sim";

export interface Painter {
  ctx: CanvasRenderingContext2D;
  dpr: number;
  sprites: Map<number, { sprite: BalloonSprite; r: number }>;
  /** Last frame's dirty box (CSS px). */
  dirty: { l: number; t: number; r: number; b: number } | null;
}

export function createPainter(canvas: HTMLCanvasElement): Painter | null {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  return { ctx, dpr: 1, sprites: new Map(), dirty: null };
}

/** Each balloon's own unevenness, from its id (stable across repaints). */
function wobble(id: number): number[] {
  const h = (k: number) => {
    const x = Math.sin(id * 12.9898 + k * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  return [0.008 + h(1) * 0.014, h(2) * 6.28, 0.006 + h(3) * 0.01, h(4) * 6.28];
}

function spriteFor(p: Painter, b: Balloon, scene: BalloonScene): BalloonSprite | null {
  const have = p.sprites.get(b.id);
  if (have && Math.abs(have.r - b.r) < 0.5) return have.sprite;
  // Back of the bunch = in shade (z is fixed enough to bake once).
  const shade = Math.max(0, Math.min(0.32, (-b.z / Math.max(1, scene.r)) * 0.22 + 0.04));
  const sprite = paintBalloon(BALLOON_COLORS[b.color] ?? BALLOON_COLORS[0], b.r, p.dpr, shade, wobble(b.id));
  if (sprite) p.sprites.set(b.id, { sprite, r: b.r });
  return sprite;
}

function chainPath(ctx: CanvasRenderingContext2D, c: Chain): void {
  const n = c.xs.length;
  ctx.moveTo(c.xs[0], c.ys[0]);
  for (let i = 1; i < n - 1; i++) {
    const mx = (c.xs[i] + c.xs[i + 1]) / 2;
    const my = (c.ys[i] + c.ys[i + 1]) / 2;
    ctx.quadraticCurveTo(c.xs[i], c.ys[i], mx, my);
  }
  ctx.lineTo(c.xs[n - 1], c.ys[n - 1]);
}

interface Box {
  l: number;
  t: number;
  r: number;
  b: number;
}

function grow(box: Box, x: number, y: number, m: number): void {
  box.l = Math.min(box.l, x - m);
  box.t = Math.min(box.t, y - m);
  box.r = Math.max(box.r, x + m);
  box.b = Math.max(box.b, y + m);
}

/** Draws one frame. `strain` stretches the balloons while the page is scrolled (they pull up). */
export function drawWorld(p: Painter, world: BalloonWorld, scene: BalloonScene): void {
  const { ctx, dpr } = p;
  const K = scene.knot;
  // The region this frame touches.
  const box: Box = { l: K.x - 14, t: K.y - 14, r: K.x + 14, b: K.y + 10 };
  for (const b of world.balloons) {
    grow(box, b.x, b.y, b.r * 1.9);
    if (b.chain) for (let i = 0; i < b.chain.xs.length; i++) grow(box, b.chain.xs[i], b.chain.ys[i], 3);
  }
  for (const s of world.scraps) grow(box, s.x, s.y, s.size * 1.5);
  for (const l of world.limp) for (let i = 0; i < l.chain.xs.length; i++) grow(box, l.chain.xs[i], l.chain.ys[i], 3);
  const prev = p.dirty;
  const clear = prev ? { l: Math.min(prev.l, box.l), t: Math.min(prev.t, box.t), r: Math.max(prev.r, box.r), b: Math.max(prev.b, box.b) } : box;
  p.dirty = box;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const cl = Math.max(0, Math.floor(clear.l * dpr));
  const ct = Math.max(0, Math.floor(clear.t * dpr));
  ctx.clearRect(cl, ct, Math.ceil(clear.r * dpr) - cl + 1, Math.ceil(clear.b * dpr) - ct + 1);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const strain = world.strain;
  const tight = 1 - Math.max(0, strain) * 0.6 + Math.max(0, -strain) * 1.2;
  ctx.lineCap = "round";

  // Tied strings, behind every balloon. Each is its own unbroken stroke: one path per string,
  // never merged (merged subpaths and a hairline at 1x read as dotted). A string at the back of
  // the bunch is a touch darker. At 1x a 1.25px line keeps its coverage even on near-verticals.
  const stringWidth = dpr >= 1.5 ? 1 : 1.25;
  ctx.lineWidth = stringWidth;
  for (const b of world.balloons) {
    if (b.state !== "tied" && b.state !== "grow") continue;
    const g = b.state === "grow" ? growScale(b) : 1;
    const n = nubPoint(b, g);
    const dx = n.x - K.x;
    const dy = n.y - K.y;
    const len = Math.hypot(dx, dy) || 1;
    // Slack (pulled toward the knot) sags the string under gravity.
    const slack = Math.max(0, b.len - Math.hypot(b.x - K.x, b.y - K.y, b.z));
    const bow = b.bow * len * tight;
    const cx = 2 * b.mx - (n.x + K.x) / 2 + (-dy / len) * bow * 2;
    const cy = 2 * b.my - (n.y + K.y) / 2 + (dx / len) * bow * 2 + Math.min(len * 0.6, Math.sqrt(slack * len) * 0.9);
    grow(box, cx, cy, 2);
    ctx.strokeStyle = b.z >= 0 ? "rgb(255 255 255 / 0.68)" : "rgb(232 234 240 / 0.58)";
    ctx.beginPath();
    ctx.moveTo(K.x, K.y);
    ctx.quadraticCurveTo(cx, cy, n.x, n.y);
    ctx.stroke();
  }
  // Limp strings left by a pop: hang from the knot, lie on the letters, fade.
  for (const l of world.limp) {
    const a = Math.min(1, (l.life - l.t) / 0.8) * 0.68;
    ctx.lineWidth = stringWidth;
    ctx.strokeStyle = `rgb(255 255 255 / ${a.toFixed(3)})`;
    ctx.beginPath();
    chainPath(ctx, l.chain);
    ctx.stroke();
  }

  // The knot on the letter: a small bundle of tied strings with its shadow.
  if (world.balloons.some((b) => b.state === "tied" || b.state === "grow") || world.limp.length) {
    const sh = ctx.createRadialGradient(K.x + 1, K.y + 1.5, 0, K.x + 1, K.y + 1.5, 7);
    sh.addColorStop(0, "rgb(10 14 30 / 0.45)");
    sh.addColorStop(1, "rgb(10 14 30 / 0)");
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.ellipse(K.x + 1, K.y + 1.5, 7, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgb(214 210 200)";
    ctx.strokeStyle = "rgb(60 58 66 / 0.8)";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(K.x, K.y - 1, 2.8, 2.2, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Two short loose ends of the tie.
    ctx.strokeStyle = "rgb(230 228 220 / 0.85)";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(K.x + 1.5, K.y);
    ctx.quadraticCurveTo(K.x + 5, K.y + 2, K.x + 7, K.y + 1);
    ctx.moveTo(K.x - 1, K.y + 0.5);
    ctx.quadraticCurveTo(K.x - 3, K.y + 4, K.x - 5.5, K.y + 4.5);
    ctx.stroke();
  }

  // Balloons, back to front.
  const order = world.balloons.slice().sort((a, b) => a.z - b.z);
  const sy = 1 + Math.max(0, strain) * 0.07 - Math.max(0, -strain) * 0.02;
  const sx = 1 - Math.max(0, strain) * 0.035;
  for (const b of order) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // An escaping balloon fades out with its string under the navbar (desktop).
    const fade = escapeAlpha(b, scene);
    if (fade <= 0) continue;
    if (b.chain) {
      ctx.strokeStyle = `rgb(255 255 255 / ${(0.68 * fade).toFixed(3)})`;
      ctx.lineWidth = stringWidth;
      ctx.beginPath();
      chainPath(ctx, b.chain);
      ctx.stroke();
    }
    const sp = spriteFor(p, b, scene);
    if (!sp) continue;
    let k = 1;
    if (b.state === "grow") k = growScale(b);
    else if (b.state === "pop") k = Math.max(0, 1 - b.t / 0.09) ** 0.6;
    if (k <= 0.01) continue;
    const depth = 1 + (b.z / Math.max(1, scene.r)) * 0.04;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    ctx.scale(sx * depth * k, sy * depth * k);
    ctx.globalAlpha = b.state === "grow" ? Math.min(1, b.t / 0.5) : fade;
    ctx.drawImage(sp.canvas, -sp.cx, -sp.cy, sp.w, sp.h);
    ctx.globalAlpha = 1;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Scraps of latex: crumpled bits, tumbling as they fall.
  for (const s of world.scraps) {
    const a = Math.min(1, (s.life - s.t) / 0.5);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(s.x, s.y);
    ctx.rotate(s.a);
    ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(s.t * 7 + s.a)));
    ctx.fillStyle = BALLOON_COLORS[s.color] ?? BALLOON_COLORS[0];
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const t = (i / 5) * Math.PI * 2;
      const rr = s.size * s.shape[i];
      if (i === 0) ctx.moveTo(Math.cos(t) * rr, Math.sin(t) * rr);
      else ctx.lineTo(Math.cos(t) * rr, Math.sin(t) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Forget sprites of balloons that are gone.
  if (p.sprites.size > world.balloons.length + 4) {
    const ids = new Set(world.balloons.map((b) => b.id));
    for (const id of Array.from(p.sprites.keys())) if (!ids.has(id)) p.sprites.delete(id);
  }
}

/** Resizes the canvas (and drops the sprites when the pixel ratio changes). */
export function sizePainter(p: Painter, canvas: HTMLCanvasElement, width: number, height: number, dpr: number): void {
  const w = Math.ceil(width * dpr);
  const h = Math.ceil(height * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    p.dirty = null;
  }
  if (p.dpr !== dpr) {
    p.dpr = dpr;
    p.sprites.clear();
  }
}
