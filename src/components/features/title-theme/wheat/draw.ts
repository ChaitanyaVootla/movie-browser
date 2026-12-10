/**
 * Drawing the wheat. The ears (with their beards) are painted ONCE per size and
 * pixel ratio into small sprites, four looks x three focus levels; a frame is
 * one quadratic stroke per stem plus one transformed drawImage per ear. The
 * dark under-field is painted once into its own canvas. The dimming behind the
 * title's text is a CSS mask on both canvases, painted once per layout, so the
 * compositor applies it and a frame never pays for it.
 *
 * Light: the still's blue-gold dusk. Ears that catch the light are pale warm
 * straw on the side facing the low sun (left), the rest cool grey; stems are
 * dark against the ground.
 */

import { createRng, between, type Rng } from "../kit/rng";
import { inflateRect } from "../kit/geometry";
import { AWN_REACH, type WheatScene } from "./layout";
import { stalkPose, type Field, type StalkPose } from "./field";

export interface EarSprite {
  canvas: HTMLCanvasElement;
  /** CSS size and the ear base's position in it. */
  w: number;
  h: number;
  px: number;
  py: number;
}

interface EarLook {
  shade: string;
  body: string;
  light: string;
  awn: string;
}

const LOOKS: readonly EarLook[] = [
  // Caught by the light: warm straw, the gold of the logo dulled by dusk.
  { shade: "rgb(112 98 70)", body: "rgb(176 154 108)", light: "rgb(232 214 166)", awn: "rgba(228 212 168 / 0.8)" },
  { shade: "rgb(104 92 68)", body: "rgb(164 146 106)", light: "rgb(220 204 160)", awn: "rgba(214 200 160 / 0.75)" },
  // In shade: the still's cool blue-grey.
  { shade: "rgb(58 60 64)", body: "rgb(104 104 100)", light: "rgb(156 154 142)", awn: "rgba(150 150 140 / 0.62)" },
  { shade: "rgb(52 54 60)", body: "rgb(92 94 94)", light: "rgb(140 140 132)", awn: "rgba(136 138 132 / 0.58)" },
];

/** Blur radius (CSS px) per focus level. */
const FOCUS = [0, 1.1, 2.4] as const;

/** Stem colour and width by look (lit / shade) and row. */
export const STEM = {
  lit: "rgb(138 124 92)",
  shade: "rgb(84 86 84)",
  back: "rgb(58 60 60)",
};

/** Canvas `filter` (blur) is missing in some engines (older Safari): fall back without it. */
function canFilter(ctx: CanvasRenderingContext2D): boolean {
  return typeof (ctx as { filter?: unknown }).filter === "string";
}

function newCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

/** One ear with its beard, ear base at (0, 0), pointing up (-y). */
function drawEar(ctx: CanvasRenderingContext2D, ear: number, look: EarLook, rng: Rng, variant: number): void {
  const n = variant % 2 ? 11 : 9;
  const width = ear * 0.34;
  // The rachis (the ear's own stem).
  ctx.strokeStyle = look.shade;
  ctx.lineWidth = Math.max(0.8, ear * 0.04);
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(0, -ear * 0.96);
  ctx.stroke();
  const tips: [number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const side = i % 2 ? 1 : -1;
    const taper = 1 - 0.38 * t;
    const cx = side * width * 0.26 * taper;
    const cy = -ear * (0.08 + 0.86 * t);
    const rx = width * 0.3 * taper;
    const ry = ear * 0.115 * (1 - 0.15 * t);
    const tilt = side * 0.38;
    // Shadow side, body, then the light on the side facing the sun (left, a little above).
    ctx.fillStyle = look.shade;
    ctx.beginPath();
    ctx.ellipse(cx + rx * 0.12, cy + ry * 0.1, rx, ry, tilt, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = look.body;
    ctx.beginPath();
    ctx.ellipse(cx - rx * 0.06, cy - ry * 0.04, rx * 0.86, ry * 0.88, tilt, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = look.light;
    ctx.globalAlpha = side < 0 ? 0.85 : 0.45;
    ctx.beginPath();
    ctx.ellipse(cx - rx * 0.32, cy - ry * 0.3, rx * 0.42, ry * 0.5, tilt, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    // Where this spikelet's awn leaves it (its upper, outer tip).
    tips.push([cx + side * rx * 0.35 + Math.sin(tilt) * ry * 0.6, cy - Math.cos(tilt) * ry * 0.8, side]);
  }
  // The beard: long, fine, rising a little outward.
  ctx.strokeStyle = look.awn;
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(0.55, ear * 0.024);
  ctx.beginPath();
  for (const [x, y, side] of tips) {
    const len = ear * between(rng, 0.85, 1.2);
    const a = side * between(rng, 0.1, 0.26);
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.sin(a) * len * 0.4, y - len * 0.5, x + Math.sin(a) * len, y - Math.cos(a) * len);
  }
  for (const a of [-0.07, 0.02, 0.1]) {
    const len = ear * between(rng, 0.9, 1.1);
    ctx.moveTo(0, -ear * 0.95);
    ctx.lineTo(Math.sin(a) * len, -ear * 0.95 - Math.cos(a) * len);
  }
  ctx.stroke();
}

/** The ear sprites: `[variant][focus]`. Painted once per ear size and pixel ratio. */
export function paintEars(ear: number, dpr: number, seed: number): EarSprite[][] {
  const halfW = ear * 0.62 + 4;
  const up = ear * (AWN_REACH + 0.05) + 4;
  const down = 4;
  const out: EarSprite[][] = [];
  for (let v = 0; v < LOOKS.length; v++) {
    const row: EarSprite[] = [];
    // The same beard for all three focus levels of one look.
    const sharp = newCanvas((halfW * 2 + 12) * dpr, (up + down + 12) * dpr);
    const sctx = sharp.getContext("2d");
    if (!sctx) return [];
    sctx.setTransform(dpr, 0, 0, dpr, (halfW + 6) * dpr, (up + 6) * dpr);
    drawEar(sctx, ear, LOOKS[v], createRng(seed + v * 7919), v);
    for (const blur of FOCUS) {
      if (blur === 0) {
        row.push({ canvas: sharp, w: halfW * 2 + 12, h: up + down + 12, px: halfW + 6, py: up + 6 });
        continue;
      }
      const c = newCanvas(sharp.width, sharp.height);
      const ctx = c.getContext("2d");
      if (!ctx) return [];
      if (canFilter(ctx)) ctx.filter = `blur(${(blur * dpr).toFixed(2)}px)`;
      else ctx.globalAlpha = 0.7;
      ctx.drawImage(sharp, 0, 0);
      row.push({ canvas: c, w: halfW * 2 + 12, h: up + down + 12, px: halfW + 6, py: up + 6 });
    }
    out.push(row);
  }
  return out;
}

/** The dark field under the stalks (short blades, far ears out of focus). Painted once per layout. */
export function paintUnder(ctx: CanvasRenderingContext2D, scene: WheatScene, sprites: EarSprite[][], seed: number): void {
  const rng = createRng(seed ^ 0x5bd1e995);
  const { band, groundY, right, ear } = scene;
  ctx.save();
  ctx.translate(-band.left, -band.top);
  const typical = scene.stalks.reduce((m, s) => m + s.length, 0) / Math.max(1, scene.stalks.length);
  // Far ears, low and soft.
  const far = Math.round(scene.stalks.length * 1.1);
  for (let i = 0; i < far; i++) {
    const x = between(rng, 0, right);
    const top = groundY - typical * between(rng, 0.5, 0.85);
    const sprite = sprites[2 + (i % 2)]?.[2];
    ctx.strokeStyle = STEM.back;
    ctx.lineWidth = 1.4;
    ctx.globalAlpha = between(rng, 0.3, 0.45);
    ctx.beginPath();
    ctx.moveTo(x, groundY);
    ctx.quadraticCurveTo(x, (groundY + top) / 2, x + between(rng, -6, 8), top);
    ctx.stroke();
    if (sprite) {
      const a = between(rng, -0.12, 0.18);
      ctx.save();
      ctx.translate(x + between(rng, -6, 8), top);
      ctx.rotate(a);
      ctx.scale(0.78, 0.78);
      ctx.drawImage(sprite.canvas, -sprite.px, -sprite.py, sprite.w, sprite.h);
      ctx.restore();
    }
  }
  // Blades and broken straw at the foot of the field.
  ctx.globalAlpha = 1;
  ctx.lineCap = "round";
  const blades = Math.round(scene.stalks.length * 3);
  for (let i = 0; i < blades; i++) {
    const x = between(rng, -4, right + 10);
    const h = typical * between(rng, 0.25, 0.7);
    const bend = between(rng, -0.35, 0.45) * h;
    ctx.strokeStyle = rng() < 0.3 ? "rgb(80 76 62 / 0.6)" : "rgb(34 38 44 / 0.75)";
    ctx.lineWidth = between(rng, 1, 2.2);
    ctx.beginPath();
    ctx.moveTo(x, groundY);
    ctx.quadraticCurveTo(x + bend * 0.2, groundY - h * 0.6, x + bend, groundY - h);
    ctx.stroke();
  }
  void ear;
  ctx.restore();
}

/**
 * The mask (as a PNG data URL) both canvases wear: full strength, `dim` behind
 * the title's text rows and logo (soft edges), darker toward the ground, and
 * fading into the picture at the band's right end. Small (a quarter of the
 * band's CSS size): it is stretched over the canvas, and its edges are soft anyway.
 */
export function paintMask(scene: WheatScene): string | null {
  const { band, boxes, dim, groundY, right, phone } = scene;
  const k = 0.25;
  const w = Math.max(2, Math.round(band.width * k));
  const h = Math.max(2, Math.round(band.height * k));
  const mask = newCanvas(w, h);
  const boxCanvas = newCanvas(w, h);
  const ctx = mask.getContext("2d");
  const bctx = boxCanvas.getContext("2d");
  if (!ctx || !bctx) return null;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  // The rows, united first (overlapping rows must not dim twice).
  bctx.setTransform(k, 0, 0, k, -band.left * k, -band.top * k);
  bctx.fillStyle = "#000";
  if (canFilter(bctx)) bctx.filter = `blur(${(6 * k).toFixed(2)}px)`;
  for (const b of boxes) {
    const r = inflateRect(b, 9);
    bctx.fillRect(r.left, r.top, r.width, r.height);
  }
  ctx.globalCompositeOperation = "destination-out";
  ctx.globalAlpha = 1 - dim;
  ctx.drawImage(boxCanvas, 0, 0);
  ctx.globalAlpha = 1;
  ctx.setTransform(k, 0, 0, k, -band.left * k, -band.top * k);
  // Into the dark at the foot.
  const foot = ctx.createLinearGradient(0, groundY - (groundY - band.top) * 0.6, 0, groundY);
  foot.addColorStop(0, "rgba(0,0,0,0)");
  foot.addColorStop(1, "rgba(0,0,0,0.82)");
  ctx.fillStyle = foot;
  ctx.fillRect(band.left, band.top, band.width, band.height + 8);
  if (!phone) {
    // Into the picture's own wheat past the band's right end.
    const end = ctx.createLinearGradient(right * 0.84, 0, Math.min(band.left + band.width, right + 70), 0);
    end.addColorStop(0, "rgba(0,0,0,0)");
    end.addColorStop(1, "rgba(0,0,0,1)");
    ctx.fillStyle = end;
    ctx.fillRect(right * 0.84, band.top, band.width, band.height + 8);
  }
  return mask.toDataURL("image/png");
}

const pose: StalkPose = { rootX: 0, rootY: 0, ctrlX: 0, ctrlY: 0, tipX: 0, tipY: 0, angle: 0 };

/** One frame of the moving stalks. `ctx` is the front canvas's, in device pixels at `dpr`. */
export function drawField(ctx: CanvasRenderingContext2D, scene: WheatScene, field: Field, sprites: EarSprite[][], dpr: number): void {
  const { band, groundY } = scene;
  const ox = -band.left * dpr;
  const oy = -band.top * dpr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.lineCap = "round";
  const stalks = field.stalks;
  // The back row (sorted first) is the cheap layer: all its stems in ONE path and one
  // stroke at one alpha, then its ears. Only the front row strokes each stem itself.
  let firstFront = stalks.findIndex((s) => s.depth === 1);
  if (firstFront < 0) firstFront = stalks.length;
  ctx.setTransform(dpr, 0, 0, dpr, ox, oy);
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = STEM.back;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  for (let i = 0; i < firstFront; i++) {
    stalkPose(stalks[i], groundY, pose);
    ctx.moveTo(pose.rootX, pose.rootY);
    ctx.quadraticCurveTo(pose.ctrlX, pose.ctrlY, pose.tipX, pose.tipY);
  }
  ctx.stroke();
  for (let i = 0; i < stalks.length; i++) {
    const s = stalks[i];
    stalkPose(s, groundY, pose);
    if (s.depth === 1) {
      const lit = s.variant < 2;
      ctx.setTransform(dpr, 0, 0, dpr, ox, oy);
      ctx.globalAlpha = s.alpha * (s.blur === 2 ? 0.7 : s.blur === 1 ? 0.85 : 1);
      ctx.strokeStyle = lit ? STEM.lit : STEM.shade;
      ctx.lineWidth = 1.4 + s.blur * 0.7;
      ctx.beginPath();
      ctx.moveTo(pose.rootX, pose.rootY);
      ctx.quadraticCurveTo(pose.ctrlX, pose.ctrlY, pose.tipX, pose.tipY);
      if (s.leaf) {
        // A leaf blade off the lower stem, arching out and down, carried by the bend.
        const t = 0.42;
        const u = 1 - t;
        const lx = u * u * pose.rootX + 2 * u * t * pose.ctrlX + t * t * pose.tipX;
        const ly = u * u * pose.rootY + 2 * u * t * pose.ctrlY + t * t * pose.tipY;
        const L = s.length;
        const sway = (pose.tipX - pose.rootX) * 0.35;
        ctx.moveTo(lx, ly);
        ctx.quadraticCurveTo(lx + s.leaf * L * 0.16 + sway, ly - L * 0.26, lx + s.leaf * L * 0.34 + sway * 1.4, ly - L * 0.08);
      }
      ctx.stroke();
    }
    const sprite = sprites[s.variant]?.[s.blur];
    if (!sprite) continue;
    ctx.globalAlpha = s.alpha;
    const c = Math.cos(pose.angle) * dpr;
    const sn = Math.sin(pose.angle) * dpr;
    const scale = s.depth ? 1 : 0.86;
    ctx.setTransform(c * scale, sn * scale, -sn * scale, c * scale, ox + pose.tipX * dpr, oy + pose.tipY * dpr);
    ctx.drawImage(sprite.canvas, -sprite.px, -sprite.py, sprite.w, sprite.h);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
}
