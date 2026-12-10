/**
 * The soot sprites' drawing, our own: a ball of soot whose fuzz boils the way
 * a hand-drawn outline does (four baked variants of each fuzz pattern, cycled
 * at 8 frames a second), lit from below by the furnace (a warm rim on the
 * lower fuzz) and a cool, faint edge so it reads on black; two white eyes with
 * small pupils; stick legs that show only when it walks, stick arms only when
 * it lifts. Lumps of coal (faceted, a glint, a warm underside) and pastel star
 * candy. Everything is baked once into small canvases; a frame only blits.
 */

import { hopY, feet } from "./gait";
import { groundAt } from "./ledge";
import type { Candy, LooseCoal, Puff, Sprite, World } from "./crowd";

const BOIL_FRAMES = 4;
const BOIL_FPS = 8;
const LOOKS = 2;
/** Body bitmap side, in body sizes (fuzz reaches past the ball). */
const BODY_SPAN = 1.6;
const COAL_W = 1.62;
const COAL_H = 1.12;
const CANDY_SPAN = 0.64;

const CANDY_COLOURS: [string, string][] = [
  ["#f9b9cb", "#c9718b"],
  ["#f8e397", "#bf9d3c"],
  ["#b8ecd1", "#5fa883"],
  ["#d2c2f4", "#8a74c4"],
  ["#f9c8a0", "#c78253"],
];

type Bitmap = HTMLCanvasElement | ImageBitmap;

export interface Art {
  /** Reference body size the bitmaps were baked at (CSS px), and their device scale. */
  size: number;
  scale: number;
  bodies: Bitmap[];
  coals: Bitmap[];
  candies: Bitmap[];
  shadow: Bitmap;
}

/**
 * Swap the baked canvases for ImageBitmaps once they are ready: a small
 * canvas drawn into the page's (GPU) canvas is re-uploaded on every draw, an
 * ImageBitmap is not. Until then the canvases are drawn.
 */
export function promoteArt(art: Art): void {
  if (typeof createImageBitmap !== "function") return;
  const swap = (list: Bitmap[]) =>
    list.forEach((b, i) => {
      if (b instanceof HTMLCanvasElement) {
        createImageBitmap(b)
          .then((bmp) => {
            list[i] = bmp;
          })
          .catch((error: unknown) => void error);
      }
    });
  swap(art.bodies);
  swap(art.coals);
  swap(art.candies);
  const shadow = art.shadow;
  if (shadow instanceof HTMLCanvasElement) {
    createImageBitmap(shadow)
      .then((bmp) => {
        art.shadow = bmp;
      })
      .catch((error: unknown) => void error);
  }
}

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  const ctx = c.getContext("2d");
  return ctx ? [c, ctx] : null;
}

function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Hair {
  a: number;
  len: number;
  bend: number;
  w: number;
}

/** One fuzzy ball. `jitter` 0..1 shifts the hairs a little (the boil). */
function bakeBody(px: number, hairs: Hair[], frame: number, look: number): HTMLCanvasElement | null {
  const side = px * BODY_SPAN;
  const made = canvas(side, side);
  if (!made) return null;
  const [c, ctx] = made;
  const R = px * 0.5;
  const cx = side / 2;
  const cy = side / 2;
  const rand = seeded(9000 + look * 131 + frame * 17);
  // The ball: a slightly lumpy disc.
  ctx.beginPath();
  const N = 36;
  for (let k = 0; k <= N; k++) {
    const a = (k / N) * Math.PI * 2;
    const r = R * (0.9 + 0.05 * Math.sin(a * 3 + look * 2 + frame * 0.7) + 0.03 * (rand() - 0.5));
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (k === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  const body = ctx.createRadialGradient(cx - R * 0.25, cy - R * 0.3, R * 0.1, cx, cy, R);
  body.addColorStop(0, "#1d1917");
  body.addColorStop(1, "#0b0908");
  ctx.fillStyle = body;
  ctx.fill();
  // Furnace light from below, inside the ball's lower edge.
  ctx.save();
  ctx.clip();
  const rim = ctx.createLinearGradient(0, cy + R * 0.25, 0, cy + R);
  rim.addColorStop(0, "rgba(214, 96, 36, 0)");
  rim.addColorStop(1, "rgba(190, 86, 34, 0.26)");
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, side, side);
  ctx.restore();

  // Hairs: dark, the lower ones warm-lit, the upper ones catching a cool, faint edge.
  ctx.lineCap = "round";
  for (const h of hairs) {
    const a = h.a + (rand() - 0.5) * 0.07;
    const len = h.len * (0.85 + rand() * 0.3);
    const r0 = R * 0.78;
    const x0 = cx + Math.cos(a) * r0;
    const y0 = cy + Math.sin(a) * r0;
    const x1 = cx + Math.cos(a) * (r0 + len);
    const y1 = cy + Math.sin(a) * (r0 + len);
    const mx = (x0 + x1) / 2 + Math.cos(a + Math.PI / 2) * h.bend * len;
    const my = (y0 + y1) / 2 + Math.sin(a + Math.PI / 2) * h.bend * len;
    const below = Math.sin(a); // +1 = straight down
    let colour: string;
    if (below > 0.4) {
      const k = Math.min(1, (below - 0.4) / 0.55);
      colour = `rgba(${Math.round(36 + 104 * k)}, ${Math.round(26 + 40 * k)}, ${Math.round(22 + 8 * k)}, ${0.85 + 0.1 * k})`;
    } else if (below < -0.2 && rand() < 0.45) {
      colour = "rgba(92, 88, 96, 0.8)";
    } else {
      colour = "rgba(24, 20, 18, 0.95)";
    }
    ctx.strokeStyle = colour;
    ctx.lineWidth = h.w;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(mx, my, x1, y1);
    ctx.stroke();
  }
  return c;
}

function hairsFor(px: number, look: number): Hair[] {
  const rand = seeded(4242 + look * 977);
  const out: Hair[] = [];
  const n = 120;
  for (let k = 0; k < n; k++) {
    out.push({
      a: (k / n) * Math.PI * 2 + (rand() - 0.5) * 0.12,
      len: px * (0.05 + rand() * 0.13),
      bend: (rand() - 0.5) * 0.7,
      w: Math.max(0.8, px * (0.022 + rand() * 0.02)),
    });
  }
  return out;
}

function bakeCoal(px: number, shape: number): HTMLCanvasElement | null {
  const w = px * COAL_W;
  const h = px * COAL_H;
  const pad = px * 0.08;
  const made = canvas(w + pad * 2, h + pad * 2);
  if (!made) return null;
  const [c, ctx] = made;
  const rand = seeded(777 + shape * 53);
  const cx = c.width / 2;
  const cy = c.height / 2;
  // A chunky, irregular lump: flatter underneath, a notch or two in its outline.
  const n = 11;
  const pts: [number, number][] = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + (rand() - 0.5) * 0.3;
    const notch = rand() < 0.18 ? 0.82 : 1;
    const r = (0.8 + rand() * 0.2) * notch;
    const flat = Math.sin(a) > 0.4 ? 0.86 : 1;
    pts.push([cx + Math.cos(a) * (w / 2) * r, cy + Math.sin(a) * (h / 2) * r * flat]);
  }
  const outline = () => {
    ctx.beginPath();
    pts.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  };
  outline();
  ctx.fillStyle = "#151312";
  ctx.fill();
  ctx.save();
  outline();
  ctx.clip();
  // Facets: broken planes, each lit by the lanterns (above left) or left dark.
  for (let k = 0; k < 9; k++) {
    const fx = cx + (rand() - 0.5) * w * 0.85;
    const fy = cy + (rand() - 0.55) * h * 0.85;
    const nx = rand() * 2 - 1;
    const ny = -rand() * 1.1 + 0.2;
    const d = Math.max(0.01, Math.hypot(nx, ny));
    const lit = Math.max(0, (-0.55 * nx - 0.83 * ny) / d);
    const g = Math.round(20 + lit * lit * 70 + rand() * 6);
    ctx.fillStyle = `rgb(${g}, ${g}, ${Math.round(g * 1.05)})`;
    ctx.beginPath();
    const m = 4 + Math.floor(rand() * 2);
    const rr = w * (0.14 + rand() * 0.16);
    const rot = rand() * Math.PI;
    for (let j = 0; j < m; j++) {
      const a = rot + (j / m) * Math.PI * 2 + (rand() - 0.5) * 0.5;
      const x = fx + Math.cos(a) * rr * (0.7 + rand() * 0.5);
      const y = fy + Math.sin(a) * rr * 0.75 * (0.7 + rand() * 0.5);
      if (j) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(6, 5, 5, 0.55)";
    ctx.lineWidth = Math.max(0.6, px * 0.014);
    ctx.stroke();
  }
  // Furnace glow on the underside.
  const under = ctx.createLinearGradient(0, cy + h * 0.05, 0, cy + h * 0.5);
  under.addColorStop(0, "rgba(190, 80, 30, 0)");
  under.addColorStop(1, "rgba(190, 80, 30, 0.38)");
  ctx.fillStyle = under;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.restore();
  // Edges catching light: cool on top, warm below.
  ctx.lineWidth = Math.max(0.8, px * 0.024);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (let k = 0; k < n; k++) {
    const p = pts[k];
    const q = pts[(k + 1) % n];
    const my = (p[1] + q[1]) / 2 - cy;
    ctx.strokeStyle = my < -h * 0.1 ? "rgba(140, 138, 146, 0.6)" : my > h * 0.12 ? "rgba(150, 70, 34, 0.5)" : "rgba(40, 38, 38, 0.7)";
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    ctx.lineTo(q[0], q[1]);
    ctx.stroke();
  }
  // Glints.
  ctx.fillStyle = "rgba(230, 226, 220, 0.8)";
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    ctx.arc(cx + (rand() - 0.65) * w * 0.45, cy - h * (0.1 + rand() * 0.25), Math.max(0.6, px * (0.012 + rand() * 0.012)), 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

function bakeCandy(px: number, colour: number): HTMLCanvasElement | null {
  const side = px * CANDY_SPAN;
  const made = canvas(side, side);
  if (!made) return null;
  const [c, ctx] = made;
  const [fill, edge] = CANDY_COLOURS[colour % CANDY_COLOURS.length];
  const cx = side / 2;
  const cy = side / 2;
  const R = side * 0.4;
  ctx.beginPath();
  for (let k = 0; k <= 10; k++) {
    const a = -Math.PI / 2 + (k / 10) * Math.PI * 2;
    const r = k % 2 === 0 ? R : R * 0.55;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (k === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.lineJoin = "round";
  ctx.lineWidth = side * 0.16;
  ctx.strokeStyle = edge;
  ctx.stroke();
  ctx.lineWidth = side * 0.09;
  ctx.strokeStyle = fill;
  ctx.stroke();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
  ctx.beginPath();
  ctx.arc(cx - R * 0.22, cy - R * 0.25, side * 0.06, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

function bakeShadow(px: number): HTMLCanvasElement | null {
  const made = canvas(px, px * 0.3);
  if (!made) return null;
  const [c, ctx] = made;
  ctx.translate(c.width / 2, c.height / 2);
  ctx.scale(1, c.height / c.width);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, c.width / 2);
  g.addColorStop(0, "rgba(8, 6, 5, 0.7)");
  g.addColorStop(0.6, "rgba(8, 6, 5, 0.35)");
  g.addColorStop(1, "rgba(8, 6, 5, 0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, c.width / 2, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

/** Bake everything for bodies up to `size` CSS px at device scale `scale`. */
export function bakeArt(size: number, scale: number): Art | null {
  const px = size * scale;
  const bodies: HTMLCanvasElement[] = [];
  for (let look = 0; look < LOOKS; look++) {
    const hairs = hairsFor(px, look);
    for (let f = 0; f < BOIL_FRAMES; f++) {
      const b = bakeBody(px, hairs, f, look);
      if (!b) return null;
      bodies.push(b);
    }
  }
  const coals: HTMLCanvasElement[] = [];
  for (let k = 0; k < 3; k++) {
    const c = bakeCoal(px, k);
    if (!c) return null;
    coals.push(c);
  }
  const candies: HTMLCanvasElement[] = [];
  for (let k = 0; k < CANDY_COLOURS.length; k++) {
    const c = bakeCandy(px, k);
    if (!c) return null;
    candies.push(c);
  }
  const shadow = bakeShadow(px);
  if (!shadow) return null;
  return { size, scale, bodies, coals, candies, shadow };
}

const LIMB = "#2b2420";
/** Arms are held up against the dark: a touch lighter, lit from below. */
const ARM = "#5a4a40";

/** The world's ground shadows (behind everything). */
export function drawShadows(ctx: CanvasRenderingContext2D, world: World, art: Art): void {
  for (const s of world.sprites) {
    if (s.sink > s.size * 0.15) continue;
    const ground = groundAt(world.ledge, s.x);
    const up = s.raise + (s.gait ? hopY(s.gait) : 0);
    const k = Math.max(0, 1 - up / (s.size * 0.6));
    const w = s.size * (0.95 + 0.25 * (1 - s.sy)) * (0.8 + 0.2 * k);
    ctx.globalAlpha = 0.8 * k;
    ctx.drawImage(art.shadow, s.x - w / 2, ground - w * 0.13, w, w * 0.3);
  }
  ctx.globalAlpha = 1;
}

export function drawCoal(ctx: CanvasRenderingContext2D, art: Art, x: number, y: number, size: number, shape: number, angle: number): void {
  const img = art.coals[shape % art.coals.length];
  const w = (img.width / art.scale) * (size / art.size);
  const h = (img.height / art.scale) * (size / art.size);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
}

function drawCandyAt(ctx: CanvasRenderingContext2D, art: Art, x: number, y: number, size: number, colour: number, angle: number, scale: number): void {
  const img = art.candies[colour % art.candies.length];
  const w = (img.width / art.scale) * (size / art.size) * scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.drawImage(img, -w / 2, -w / 2, w, w);
  ctx.restore();
}

export function drawLooseCoal(ctx: CanvasRenderingContext2D, world: World, art: Art, coals: LooseCoal[]): void {
  for (const k of coals) drawCoal(ctx, art, k.x, k.y, world.sprites[k.owner]?.size ?? art.size, k.shape, k.angle);
}

export function drawCandies(ctx: CanvasRenderingContext2D, world: World, art: Art, candies: Candy[]): void {
  const size = world.sprites.reduce((m, s) => m + s.size, 0) / Math.max(1, world.sprites.length);
  for (const c of candies) if (!c.taken) drawCandyAt(ctx, art, c.x, c.y, size, c.color, c.angle, 1);
}

export function drawPuffs(ctx: CanvasRenderingContext2D, puffs: Puff[]): void {
  for (const p of puffs) {
    const a = 1 - p.life / p.max;
    ctx.fillStyle = `rgba(22, 18, 16, ${(0.85 * a).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * (0.7 + 0.5 * (1 - a)), 0, Math.PI * 2);
    ctx.fill();
  }
}

interface Pose {
  s: Sprite;
  ground: number;
  hop: number;
  cx: number;
  bottom: number;
  sx: number;
  centreY: number;
}

function poseOf(world: World, s: Sprite, t: number): Pose {
  const ground = groundAt(world.ledge, s.x);
  const hop = s.gait ? hopY(s.gait) : 0;
  const cx = s.x + s.shake * Math.sin(t * 44 + s.id);
  const bottom = ground - s.raise - hop + s.sink;
  return { s, ground, hop, cx, bottom, sx: 1 / Math.sqrt(s.sy), centreY: bottom - (s.size / 2) * s.sy };
}

/**
 * A group of sprites, in passes (each pass one path or a few blits, so a frame
 * is a handful of canvas calls, not a few hundred): legs, bodies, eye whites,
 * pupils, arms, loads. Where sprites crowd, a back one's eyes may show over a
 * front one's fuzz: a heap of soot full of eyes, as it should be.
 */
export function drawCrowd(ctx: CanvasRenderingContext2D, world: World, art: Art, sprites: Sprite[], t: number): void {
  if (!sprites.length) return;
  const poses = sprites.map((s) => poseOf(world, s, t));
  const limbW = Math.max(1, (world.sprites[0]?.size ?? art.size) * 0.042);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Legs, only while it stands up on them.
  ctx.strokeStyle = LIMB;
  ctx.lineWidth = limbW;
  ctx.beginPath();
  let legs = false;
  for (const p of poses) {
    const s = p.s;
    if (s.raise + p.hop <= s.size * 0.035) continue;
    legs = true;
    const hipY = p.bottom - s.size * 0.06;
    let plant = p.cx - s.size * 0.1;
    let swing = p.cx + s.size * 0.1;
    let lift = 0;
    if (s.gait) {
      const f = feet(s.gait);
      plant = f.plant;
      swing = f.swing;
      lift = f.swingLift;
    }
    const left = !!s.gait && s.gait.i % 2 === 1;
    const [fa, fb] = left ? [swing, plant] : [plant, swing];
    const [la, lb] = left ? [lift, 0] : [0, lift];
    const toe = s.facing * s.size * 0.02;
    ctx.moveTo(p.cx - s.size * 0.12, hipY);
    ctx.lineTo(fa - toe, p.ground - la);
    ctx.moveTo(p.cx + s.size * 0.12, hipY);
    ctx.lineTo(fb - toe, p.ground - lb);
  }
  if (legs) ctx.stroke();

  // Bodies (the boiling fuzz).
  for (const p of poses) {
    const s = p.s;
    const frame = Math.floor(t * BOIL_FPS + s.boil) % BOIL_FRAMES;
    const img = art.bodies[(s.look % LOOKS) * BOIL_FRAMES + frame];
    const k = s.size / art.size;
    const bw = (img.width / art.scale) * k * p.sx;
    const bh = (img.height / art.scale) * k * s.sy;
    ctx.drawImage(img, p.cx - bw / 2, p.centreY - bh / 2, bw, bh);
  }

  // Eyes: they slide over the ball to look (it has no head to turn).
  const eyes = poses.map((p) => {
    const s = p.s;
    const eyeR = s.size * 0.105 * (1 + 0.28 * s.wide);
    const open = s.open * (1 - 0.72 * s.squint);
    const ry = Math.max(s.size * 0.012, s.size * 0.13 * (1 + 0.28 * s.wide) * Math.sqrt(s.sy) * open);
    return {
      ex: p.cx + s.eyeX * s.size * 0.12,
      ey: p.centreY - s.size * 0.05 * s.sy + s.eyeY * s.size * 0.09,
      gap: s.size * 0.2,
      eyeR,
      ry,
      open,
      pr: Math.min(s.size * 0.048 * (1 - 0.3 * s.wide), ry * 0.8),
      s,
    };
  });
  ctx.fillStyle = "#f3efe6";
  ctx.beginPath();
  for (const e of eyes) {
    ctx.moveTo(e.ex - e.gap + e.eyeR, e.ey);
    ctx.ellipse(e.ex - e.gap, e.ey, e.eyeR, e.ry, 0, 0, Math.PI * 2);
    ctx.moveTo(e.ex + e.gap + e.eyeR, e.ey);
    ctx.ellipse(e.ex + e.gap, e.ey, e.eyeR, e.ry, 0, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.fillStyle = "#090706";
  ctx.beginPath();
  for (const e of eyes) {
    if (e.open <= 0.35) continue;
    const px = e.s.eyeX * e.eyeR * 0.45;
    const py = e.ey + e.s.eyeY * e.ry * 0.4;
    ctx.moveTo(e.ex - e.gap + px + e.pr, py);
    ctx.arc(e.ex - e.gap + px, py, e.pr, 0, Math.PI * 2);
    ctx.moveTo(e.ex + e.gap + px + e.pr, py);
    ctx.arc(e.ex + e.gap + px, py, e.pr, 0, Math.PI * 2);
  }
  ctx.fill();

  // Arms and the loads.
  const loads: { p: Pose; lx: number; ly: number }[] = [];
  ctx.strokeStyle = ARM;
  ctx.lineWidth = limbW * 1.1;
  ctx.beginPath();
  let arms = false;
  for (const p of poses) {
    const s = p.s;
    if (!s.load) continue;
    const isCoal = s.load === "coal";
    const bodyTop = p.bottom - s.size * s.sy;
    const loadH = isCoal ? s.size * COAL_H : s.size * CANDY_SPAN * 0.8;
    // The lump's visible underside sits about 0.36 of its height below its centre.
    const reach = s.size * (isCoal ? 0.17 : 0.3);
    const loadBottom = bodyTop + s.size * (isCoal ? 0.1 : 0.12) - reach * s.lift;
    const lx = p.cx + Math.sin(s.tilt) * s.size * 0.5;
    loads.push({ p, lx, ly: loadBottom - loadH * (isCoal ? 0.36 : 0.5) });
    if (s.lift <= 0.15) continue;
    arms = true;
    const handY = loadBottom + (isCoal ? 1 : 0);
    const spread = isCoal ? s.size * 0.34 : s.size * 0.12;
    // Bent stick arms: out from the sides, elbows out, hands up under the load.
    const shoulderY = p.centreY - s.size * 0.08 * s.sy;
    const elbowY = (shoulderY + handY) / 2;
    for (const side of [-1, 1]) {
      ctx.moveTo(p.cx + side * s.size * 0.36 * p.sx, shoulderY);
      ctx.lineTo(p.cx + side * s.size * (0.56 + 0.06 * s.lift), elbowY);
      ctx.lineTo(lx + side * spread, handY);
    }
  }
  if (arms) ctx.stroke();
  for (const { p, lx, ly } of loads) {
    const s = p.s;
    if (s.load === "coal") drawCoal(ctx, art, lx, ly, s.size, s.loadShape, s.tilt);
    else if (s.candy) drawCandyAt(ctx, art, lx, ly, s.size, s.candy.color, s.tilt * 0.5, Math.max(0, s.loadScale));
  }
}

/** A box (ledge frame) around a sprite, its load included, for the mask pass. */
export function spriteBox(world: World, s: Sprite): { x: number; y: number; w: number; h: number } {
  const ground = groundAt(world.ledge, s.x);
  const bottom = ground + s.sink + 2;
  const top = bottom - s.size * 1.1 - (s.load ? s.size * 1.3 : 0);
  const half = s.size * 0.85;
  return { x: s.x - half, y: top, w: half * 2, h: bottom - top + s.size * 0.2 };
}
