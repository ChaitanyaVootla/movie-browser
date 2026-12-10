/**
 * The saber's drawings, painted once per layout into small canvases (the frame
 * loop only moves and fades them): the hilt, the blade's light on the hilt,
 * the blade's core and glow, the blade's light on our logo, and the fan of
 * afterglow (the only canvas redrawn per frame, and only for 300 ms).
 *
 * Our own drawing. The 1977 hilt was a press camera's flash handle: a chrome
 * tube with black rubber grip rings, a clamp with a small strip of glass
 * bubbles and a red button, and a flared head. We draw that kind of object,
 * worn: chrome gone dull, scratches along the tube, tarnish, grime in the seams.
 */

import type { SaberScene } from "./layout";
import { TRAIL_ANGLE } from "./motion";

// ---- colour ------------------------------------------------------------------------------

/** OKLch (l 0..1, c, h degrees) to an sRGB "r, g, b" triple, clamped. */
export function oklchToRgb(l: number, c: number, h: number): [number, number, number] {
  const hr = (h * Math.PI) / 180;
  const a = c * Math.cos(hr);
  const b = c * Math.sin(hr);
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin = [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ];
  const enc = (x: number) => {
    const v = x <= 0.0031308 ? 12.92 * x : 1.055 * Math.max(0, x) ** (1 / 2.4) - 0.055;
    return Math.round(Math.min(1, Math.max(0, v)) * 255);
  };
  return [enc(lin[0]), enc(lin[1]), enc(lin[2])];
}

export interface BladeColors {
  core: string;
  pale: string;
  mid: string;
  deep: string;
}

const rgba = (c: [number, number, number], a: number) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;

export function bladeColors(hue: number): { rgb: Record<keyof BladeColors, [number, number, number]> } & BladeColors {
  const rgb = {
    core: oklchToRgb(0.985, 0.018, hue),
    pale: oklchToRgb(0.88, 0.085, hue),
    mid: oklchToRgb(0.7, 0.16, hue),
    deep: oklchToRgb(0.5, 0.2, hue),
  };
  return { rgb, core: rgba(rgb.core, 1), pale: rgba(rgb.pale, 1), mid: rgba(rgb.mid, 1), deep: rgba(rgb.deep, 1) };
}

// ---- canvas helpers ------------------------------------------------------------------------

function setup(canvas: HTMLCanvasElement, w: number, h: number, dpr: number): CanvasRenderingContext2D | null {
  canvas.width = Math.max(1, Math.round(w * dpr));
  canvas.height = Math.max(1, Math.round(h * dpr));
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return ctx;
}

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- the hilt ------------------------------------------------------------------------------

type Tone = "chrome" | "satin" | "rubber" | "cap";

interface Segment {
  /** Shares of the hilt's length, and radii as shares of its diameter. */
  x0: number;
  x1: number;
  r0: number;
  r1: number;
  tone: Tone;
}

/** The hilt's profile, pommel (x 0) to emitter mouth (x 1). */
export const HILT_PROFILE: readonly Segment[] = [
  { x0: 0, x1: 0.035, r0: 0.44, r1: 0.47, tone: "cap" },
  { x0: 0.035, x1: 0.43, r0: 0.5, r1: 0.5, tone: "chrome" },
  { x0: 0.43, x1: 0.585, r0: 0.5, r1: 0.5, tone: "chrome" },
  { x0: 0.585, x1: 0.8, r0: 0.57, r1: 0.57, tone: "satin" },
  { x0: 0.8, x1: 0.845, r0: 0.47, r1: 0.47, tone: "chrome" },
  { x0: 0.845, x1: 0.975, r0: 0.5, r1: 0.71, tone: "chrome" },
  { x0: 0.975, x1: 1, r0: 0.73, r1: 0.73, tone: "chrome" },
];

/** The black rubber grip rings (shares of the length). */
export const GRIP_RINGS: readonly number[] = [0.075, 0.123, 0.171, 0.219, 0.267, 0.315, 0.363];

/** Shading across a cylinder lying along x: the dusk sky above, the dark ground below. Dull, not mirror. */
function cylinder(ctx: CanvasRenderingContext2D, cy: number, r: number, tone: Tone): CanvasGradient {
  const g = ctx.createLinearGradient(0, cy - r, 0, cy + r);
  const stops: Record<Tone, [number, string][]> = {
    // Sky (dusty rose-amber) in the top band, a hot streak, the horizon, warm ground bounce.
    chrome: [
      [0, "rgb(84, 72, 70)"],
      [0.1, "rgb(176, 160, 152)"],
      [0.24, "rgb(240, 230, 218)"],
      [0.36, "rgb(198, 186, 178)"],
      [0.52, "rgb(132, 122, 118)"],
      [0.66, "rgb(50, 43, 40)"],
      [0.83, "rgb(112, 90, 74)"],
      [1, "rgb(34, 27, 24)"],
    ],
    satin: [
      [0, "rgb(74, 68, 66)"],
      [0.16, "rgb(162, 152, 146)"],
      [0.3, "rgb(202, 192, 184)"],
      [0.55, "rgb(120, 112, 108)"],
      [0.75, "rgb(66, 58, 54)"],
      [1, "rgb(28, 24, 22)"],
    ],
    rubber: [
      [0, "rgb(8, 8, 9)"],
      [0.22, "rgb(58, 56, 58)"],
      [0.36, "rgb(30, 29, 31)"],
      [0.7, "rgb(14, 13, 14)"],
      [1, "rgb(4, 4, 5)"],
    ],
    cap: [
      [0, "rgb(40, 34, 33)"],
      [0.25, "rgb(120, 106, 100)"],
      [0.5, "rgb(70, 62, 60)"],
      [1, "rgb(20, 17, 16)"],
    ],
  };
  for (const [o, c] of stops[tone]) g.addColorStop(o, c);
  return g;
}

/** The hilt's outline as a path in canvas space. */
function hiltPath(ctx: CanvasRenderingContext2D, x0: number, cy: number, L: number, D: number): void {
  ctx.beginPath();
  ctx.moveTo(x0, cy);
  for (const s of HILT_PROFILE) {
    ctx.lineTo(x0 + s.x0 * L, cy - s.r0 * D);
    ctx.lineTo(x0 + s.x1 * L, cy - s.r1 * D);
  }
  ctx.lineTo(x0 + L, cy);
  for (let i = HILT_PROFILE.length - 1; i >= 0; i--) {
    const s = HILT_PROFILE[i];
    ctx.lineTo(x0 + s.x1 * L, cy + s.r1 * D);
    ctx.lineTo(x0 + s.x0 * L, cy + s.r0 * D);
  }
  ctx.closePath();
}

export interface HiltSprite {
  /** Where the pommel end and the centre line are in the canvas (CSS px). */
  originX: number;
  originY: number;
  width: number;
  height: number;
}

/** Canvas box of the hilt drawing (shared by the hilt and its blue light). */
export function hiltBox(scene: SaberScene): HiltSprite {
  const { L, D } = scene;
  const originX = Math.ceil(L * 0.11);
  const width = originX + L + Math.ceil(D * 1.6);
  const height = Math.ceil(D * 2.6);
  return { originX, originY: height / 2, width, height };
}

export function paintHilt(canvas: HTMLCanvasElement, scene: SaberScene, dpr: number): HiltSprite | null {
  const box = hiltBox(scene);
  const ctx = setup(canvas, box.width, box.height, dpr);
  if (!ctx) return null;
  const { L, D } = scene;
  const x0 = box.originX;
  const cy = box.originY;
  const px = 1 / dpr;
  const r = rng(1977);

  // The D-ring at the pommel: a worn wire loop hanging off the end.
  ctx.save();
  ctx.lineWidth = Math.max(px * 1.5, D * 0.11);
  ctx.strokeStyle = "rgb(118, 104, 98)";
  ctx.beginPath();
  ctx.ellipse(x0 - L * 0.012, cy + D * 0.1, L * 0.048, D * 0.34, 0, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  ctx.strokeStyle = "rgba(230, 210, 190, 0.35)";
  ctx.lineWidth = Math.max(px, D * 0.04);
  ctx.beginPath();
  ctx.ellipse(x0 - L * 0.012, cy + D * 0.1, L * 0.048, D * 0.34, 0, Math.PI * 0.75, Math.PI * 1.25);
  ctx.stroke();
  ctx.restore();

  // Body segments.
  for (const s of HILT_PROFILE) {
    const rmax = Math.max(s.r0, s.r1) * D;
    ctx.fillStyle = cylinder(ctx, cy, rmax, s.tone);
    ctx.beginPath();
    ctx.moveTo(x0 + s.x0 * L, cy - s.r0 * D);
    ctx.lineTo(x0 + s.x1 * L, cy - s.r1 * D);
    ctx.lineTo(x0 + s.x1 * L, cy + s.r1 * D);
    ctx.lineTo(x0 + s.x0 * L, cy + s.r0 * D);
    ctx.closePath();
    ctx.fill();
  }

  // Everything else stays inside the silhouette (plus the bits that stand proud of it, drawn after).
  ctx.save();
  hiltPath(ctx, x0, cy, L, D);
  ctx.clip();

  // Tarnish: soft brown-grey blotches, thicker toward the grip where hands were.
  for (let i = 0; i < 34; i++) {
    const x = x0 + L * (0.04 + r() * 0.92);
    const y = cy + (r() - 0.5) * D * 1.1;
    const rad = L * (0.012 + r() * 0.04);
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    const a = (0.1 + r() * 0.14) * (x < x0 + L * 0.45 ? 1.25 : 1);
    g.addColorStop(0, `rgba(48, 36, 28, ${a})`);
    g.addColorStop(1, "rgba(48, 36, 28, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  // Scratches along the tube: light where they cut the patina, dark where grime filled them.
  for (let i = 0; i < 22; i++) {
    const x = x0 + L * (0.05 + r() * 0.9);
    const y = cy + (r() - 0.5) * D * 0.9;
    const len = L * (0.025 + r() * 0.12);
    const slant = (r() - 0.5) * D * 0.25;
    const light = r() < 0.62;
    ctx.strokeStyle = light ? `rgba(245, 232, 218, ${0.22 + r() * 0.25})` : `rgba(18, 14, 12, ${0.25 + r() * 0.25})`;
    ctx.lineWidth = Math.max(px * 0.8, D * 0.035);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + slant);
    ctx.stroke();
  }

  // Seams between parts: a dark line with grime, a lit edge after it.
  for (const s of HILT_PROFILE.slice(1)) {
    const x = x0 + s.x0 * L;
    ctx.fillStyle = "rgba(14, 11, 10, 0.75)";
    ctx.fillRect(x - Math.max(px, D * 0.04), cy - D, Math.max(px, D * 0.08), D * 2);
    ctx.fillStyle = "rgba(220, 200, 185, 0.22)";
    ctx.fillRect(x + Math.max(px, D * 0.04), cy - D, Math.max(px * 0.8, D * 0.04), D * 2);
  }

  // The clamp: a hinge line, two screws.
  const cl0 = x0 + 0.585 * L;
  const cl1 = x0 + 0.8 * L;
  ctx.fillStyle = "rgba(12, 10, 9, 0.6)";
  ctx.fillRect(cl0, cy + D * 0.2, cl1 - cl0, Math.max(px, D * 0.05));
  for (const sx of [0.6, 0.785]) {
    const x = x0 + sx * L;
    ctx.fillStyle = "rgb(36, 32, 31)";
    ctx.beginPath();
    ctx.arc(x, cy - D * 0.3, Math.max(px * 1.2, D * 0.07), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // The black rubber grip rings, standing a little proud of the tube.
  for (const g of GRIP_RINGS) {
    const x = x0 + g * L;
    const w = L * 0.027;
    const rr = D * 0.56;
    ctx.fillStyle = cylinder(ctx, cy, rr, "rubber");
    ctx.beginPath();
    ctx.roundRect(x, cy - rr, w, rr * 2, Math.min(w * 0.4, D * 0.08));
    ctx.fill();
    // Worn rubber: the top edge rubbed grey.
    ctx.fillStyle = "rgba(150, 140, 135, 0.25)";
    ctx.fillRect(x + w * 0.15, cy - rr * 0.72, w * 0.7, Math.max(px, rr * 0.12));
  }

  // The bubble strip on the clamp: small glass domes in a dark track.
  const bx0 = x0 + 0.612 * L;
  const bx1 = x0 + 0.745 * L;
  const by = cy - D * 0.02;
  const bh = D * 0.24;
  ctx.fillStyle = "rgb(20, 18, 18)";
  ctx.beginPath();
  ctx.roundRect(bx0, by - bh / 2, bx1 - bx0, bh, bh / 2);
  ctx.fill();
  const bubbles = 7;
  const step = (bx1 - bx0) / bubbles;
  for (let i = 0; i < bubbles; i++) {
    const x = bx0 + step * (i + 0.5);
    const rad = Math.min(step * 0.42, bh * 0.42);
    const g = ctx.createRadialGradient(x - rad * 0.3, by - rad * 0.35, rad * 0.05, x, by, rad);
    g.addColorStop(0, "rgba(255, 246, 232, 0.95)");
    g.addColorStop(0.35, "rgba(170, 160, 150, 0.7)");
    g.addColorStop(1, "rgba(40, 36, 34, 0.9)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, by, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // The red button on top of the clamp, and the clamp's lever under it.
  const btnX = x0 + 0.765 * L;
  const btnR = Math.max(px * 1.5, D * 0.13);
  const bg = ctx.createRadialGradient(btnX - btnR * 0.3, cy - D * 0.6 - btnR * 0.4, 0, btnX, cy - D * 0.6, btnR);
  bg.addColorStop(0, "rgb(255, 150, 120)");
  bg.addColorStop(0.5, "rgb(176, 36, 28)");
  bg.addColorStop(1, "rgb(70, 12, 10)");
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.ellipse(btnX, cy - D * 0.58, btnR * 1.25, btnR, 0, Math.PI, 0);
  ctx.fill();
  const lev = ctx.createLinearGradient(0, cy + D * 0.55, 0, cy + D * 0.78);
  lev.addColorStop(0, "rgb(120, 110, 104)");
  lev.addColorStop(1, "rgb(34, 30, 29)");
  ctx.fillStyle = lev;
  ctx.beginPath();
  ctx.roundRect(x0 + 0.64 * L, cy + D * 0.52, 0.12 * L, D * 0.24, D * 0.08);
  ctx.fill();

  // The emitter's rim: a bright worn lip, and the dark mouth face.
  const mouth = x0 + L;
  ctx.fillStyle = "rgba(240, 225, 210, 0.55)";
  ctx.fillRect(mouth - L * 0.025, cy - D * 0.68, Math.max(px, L * 0.008), D * 1.36);
  ctx.fillStyle = "rgb(16, 14, 14)";
  ctx.beginPath();
  ctx.ellipse(mouth, cy, Math.max(px * 1.5, L * 0.01), D * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // A thin dark outline so it holds against a light patch of the still.
  ctx.save();
  hiltPath(ctx, x0, cy, L, D);
  ctx.strokeStyle = "rgba(8, 6, 6, 0.55)";
  ctx.lineWidth = Math.max(px, D * 0.05);
  ctx.stroke();
  ctx.restore();
  return box;
}

/** The blade's light on the hilt: strongest at the emitter, falling off down the tube; a flare at the mouth. */
export function paintHiltLight(canvas: HTMLCanvasElement, scene: SaberScene, dpr: number, hue: number): HiltSprite | null {
  const box = hiltBox(scene);
  const ctx = setup(canvas, box.width, box.height, dpr);
  if (!ctx) return null;
  const { L, D } = scene;
  const x0 = box.originX;
  const cy = box.originY;
  const c = bladeColors(hue).rgb;
  ctx.save();
  hiltPath(ctx, x0, cy, L, D);
  ctx.clip();
  // Strongest on the emitter, reaching down the first third of the hilt.
  const g = ctx.createLinearGradient(x0 + L, 0, x0 + L * 0.45, 0);
  g.addColorStop(0, rgba(c.pale, 0.72));
  g.addColorStop(0.35, rgba(c.mid, 0.34));
  g.addColorStop(1, rgba(c.mid, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x0, cy - D, L, D * 2);
  // The top of the tube catches it most (the blade lies a little above the hilt's axis in the eye).
  const top = ctx.createLinearGradient(0, cy - D * 0.75, 0, cy + D * 0.2);
  top.addColorStop(0, rgba(c.pale, 0.5));
  top.addColorStop(1, rgba(c.pale, 0));
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = top;
  ctx.globalAlpha = 0.65;
  ctx.fillRect(x0 + L * 0.6, cy - D, L * 0.4, D * 2);
  ctx.restore();
  // The flare round the mouth, where the blade leaves it.
  const f = ctx.createRadialGradient(x0 + L, cy, 0, x0 + L, cy, D * 1.25);
  f.addColorStop(0, rgba(c.core, 0.9));
  f.addColorStop(0.3, rgba(c.pale, 0.45));
  f.addColorStop(1, rgba(c.mid, 0));
  ctx.fillStyle = f;
  ctx.fillRect(x0 + L - D * 1.3, cy - D * 1.3, D * 2.6, D * 2.6);
  return box;
}

// ---- the blade -----------------------------------------------------------------------------

export interface BladeSprite {
  /** Canvas size (CSS px); the blade's base is at x = 0, its axis at y = height / 2. */
  width: number;
  height: number;
  /** How far past the tip the drawing reaches (glow spill). */
  tipPad: number;
}

export function bladeBox(scene: SaberScene, which: "core" | "glow"): BladeSprite {
  const tipPad = which === "glow" ? Math.ceil(scene.glow * 1.3) : Math.ceil(scene.core * 2);
  const height = which === "glow" ? Math.ceil(scene.glow * 2.8) : Math.ceil(scene.core * 3.2);
  return { width: scene.bladeLen + tipPad, height, tipPad };
}

/** The white-hot core: a rod with a rounded tip and a pale edge. */
export function paintCore(canvas: HTMLCanvasElement, scene: SaberScene, dpr: number, hue: number): BladeSprite | null {
  const box = bladeBox(scene, "core");
  const ctx = setup(canvas, box.width, box.height, dpr);
  if (!ctx) return null;
  const c = bladeColors(hue);
  const cy = box.height / 2;
  const w = scene.core;
  const x1 = scene.bladeLen - w / 2;
  ctx.lineCap = "round";
  ctx.strokeStyle = rgba(c.rgb.pale, 0.85);
  ctx.lineWidth = w * 1.55;
  ctx.beginPath();
  ctx.moveTo(-w, cy);
  ctx.lineTo(x1, cy);
  ctx.stroke();
  ctx.strokeStyle = c.core;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(-w, cy);
  ctx.lineTo(x1, cy);
  ctx.stroke();
  return box;
}

/** The glow: about six times the core's width, soft, deeper blue at its edge. */
export function paintGlow(canvas: HTMLCanvasElement, scene: SaberScene, dpr: number, hue: number): BladeSprite | null {
  const box = bladeBox(scene, "glow");
  const ctx = setup(canvas, box.width, box.height, dpr);
  if (!ctx) return null;
  const c = bladeColors(hue).rgb;
  const cy = box.height / 2;
  const g = scene.glow;
  const x1 = scene.bladeLen - scene.core / 2;
  ctx.lineCap = "round";
  // Soft layers, widest and faintest first; shadowBlur softens the steps between them.
  const layers: [number, [number, number, number], number, number][] = [
    [1.0, c.deep, 0.22, 0.75],
    [0.68, c.mid, 0.34, 0.5],
    [0.42, c.mid, 0.5, 0.3],
    [0.24, c.pale, 0.62, 0.18],
  ];
  for (const [wk, col, a, blur] of layers) {
    ctx.shadowColor = rgba(col, Math.min(1, a * 1.4));
    ctx.shadowBlur = g * blur * dpr;
    ctx.strokeStyle = rgba(col, a);
    ctx.lineWidth = g * wk;
    ctx.beginPath();
    ctx.moveTo(-g, cy);
    ctx.lineTo(x1, cy);
    ctx.stroke();
  }
  // A soft front: the glow thins over its leading 40px (so a growing blade never shows a blunt
  // blue end), and the core's own pale edge carries the very tip.
  ctx.shadowBlur = 0;
  ctx.globalCompositeOperation = "destination-in";
  const front = ctx.createLinearGradient(x1 - 40, 0, x1 + g * 0.9, 0);
  front.addColorStop(0, "rgba(0, 0, 0, 1)");
  front.addColorStop(40 / (40 + g * 0.9), "rgba(0, 0, 0, 0.35)");
  front.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = front;
  ctx.fillRect(-g, 0, box.width + g, box.height);
  ctx.globalCompositeOperation = "source-over";
  return box;
}

// ---- the light on our logo -------------------------------------------------------------------

/**
 * The logo, lit from the blade: the logo's own pixels (the <img> the hero shows)
 * tinted the blade's pale colour, strongest along the edge nearest the blade
 * and falling off with distance (1 / (1 + (d/d0)^2)). Displayed only, never
 * read back, so a cross-origin logo is fine.
 */
/** The logo light's reach, in glow-widths: full within NEAR of the blade, gone FALL further on. */
export const LOGO_LIGHT_NEAR = 1.6;
export const LOGO_LIGHT_FALL = 2.2;

/** Pure: the blade's tint on the logo at distance d (0..1): full near the blade, a cubic falloff. */
export function logoLight(d: number, near: number, fall: number): number {
  const u = Math.min(1, Math.max(0, (d - near) / Math.max(1, fall)));
  return 0.97 * (1 - u) ** 3;
}

export function paintLogoLight(
  canvas: HTMLCanvasElement,
  logo: HTMLImageElement,
  scene: SaberScene,
  dpr: number,
  hue: number
): boolean {
  const box = scene.logo;
  if (!box || !logo.complete || logo.naturalWidth === 0) return false;
  const pad = 2;
  const w = Math.ceil(box.width) + pad * 2;
  const h = Math.ceil(box.height) + pad * 2;
  const ctx = setup(canvas, w, h, dpr);
  if (!ctx) return false;
  // The light map, small and smooth.
  const mw = Math.max(8, Math.ceil(w / 2));
  const mh = Math.max(8, Math.ceil(h / 2));
  const map = document.createElement("canvas");
  map.width = mw;
  map.height = mh;
  const mctx = map.getContext("2d");
  if (!mctx) return false;
  const data = mctx.createImageData(mw, mh);
  const pale = bladeColors(hue).rgb.pale;
  // The source: the blade, plus the emitter's flare spilling back over the hilt's head.
  const ex = scene.emitterX - scene.L * 0.6;
  const tx = scene.emitterX + scene.bladeLen;
  // Full pale blue within 1.6 glow-widths of the blade (the subtitle), then falling away to
  // nothing over 2.2 more (about 35% at the bottom edge of WARS, none by mid-letter).
  const near = scene.glow * LOGO_LIGHT_NEAR;
  const fall = scene.glow * LOGO_LIGHT_FALL;
  const left = box.left - pad;
  const top = box.top - pad;
  for (let j = 0; j < mh; j++) {
    const y = top + ((j + 0.5) / mh) * h;
    for (let i = 0; i < mw; i++) {
      const x = left + ((i + 0.5) / mw) * w;
      const cx = Math.min(tx, Math.max(ex, x));
      const d = Math.hypot(x - cx, y - scene.y);
      const I = logoLight(d, near, fall);
      const k = (j * mw + i) * 4;
      data.data[k] = pale[0];
      data.data[k + 1] = pale[1];
      data.data[k + 2] = pale[2];
      data.data[k + 3] = Math.round(I * 255);
    }
  }
  mctx.putImageData(data, 0, 0);
  ctx.drawImage(logo, pad, pad, box.width, box.height);
  ctx.globalCompositeOperation = "source-in";
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(map, 0, 0, w, h);
  ctx.globalCompositeOperation = "source-over";
  return true;
}

// ---- the afterglow fan ---------------------------------------------------------------------

export interface TrailBox {
  width: number;
  height: number;
  /** The pivot (the emitter) in the canvas. */
  originX: number;
  originY: number;
}

export const TRAIL_MAX_ANGLE = TRAIL_ANGLE;

export function trailBox(scene: SaberScene): TrailBox {
  const reach = Math.ceil(scene.bladeLen * Math.sin(TRAIL_MAX_ANGLE * 1.1) + scene.glow * 1.5);
  return { width: scene.bladeLen + scene.glow * 2, height: reach * 2, originX: 0, originY: reach };
}

/** Sizes the fan's canvas (once per layout). */
export function sizeTrail(canvas: HTMLCanvasElement, scene: SaberScene, dpr: number): TrailBox {
  const box = trailBox(scene);
  setup(canvas, box.width, box.height, dpr);
  return box;
}

/**
 * One frame of the afterglow: the blade's light smeared through the angle it
 * would have swept, brightest at the blade and fading toward the swept edge.
 */
export function drawTrail(
  canvas: HTMLCanvasElement,
  box: TrailBox,
  dpr: number,
  scene: SaberScene,
  hue: number,
  alpha: number,
  angle: number,
  ext: number
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, box.width, box.height);
  if (alpha < 0.01 || Math.abs(angle) < 0.002) return;
  const c = bladeColors(hue).rgb;
  const len = scene.bladeLen * ext;
  const ox = box.originX;
  const oy = box.originY;
  const span = Math.abs(angle);
  const pale = c.pale;
  // The blade's light smeared through the angle it swept: brightest along the blade, fading
  // smoothly toward the swept edge (thin adjacent slices, too fine to show as steps).
  const slices = 28;
  const dirSign = angle > 0 ? 1 : -1;
  for (let i = 0; i < slices; i++) {
    const u0 = i / slices;
    const u1 = (i + 1.15) / slices; // a hair of overlap so no seam shows between slices
    const k = (1 - (i + 0.5) / slices) ** 1.1;
    ctx.fillStyle = rgba(i < slices * 0.4 ? pale : c.mid, Math.min(1, 1.3 * alpha * k));
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    const s0 = dirSign * u0 * span;
    const s1 = dirSign * Math.min(1, u1) * span;
    ctx.arc(ox, oy, len, Math.min(s0, s1), Math.max(s0, s1));
    ctx.closePath();
    ctx.fill();
  }
  // Fade it in from the hilt (the inner blade hardly moves) and soften its outer rim.
  ctx.globalCompositeOperation = "destination-in";
  const radial = ctx.createRadialGradient(ox, oy, 0, ox, oy, len + scene.glow * 0.5);
  radial.addColorStop(0, "rgba(0, 0, 0, 0)");
  radial.addColorStop(0.18, "rgba(0, 0, 0, 0.15)");
  radial.addColorStop(0.6, "rgba(0, 0, 0, 0.85)");
  radial.addColorStop(0.95, "rgba(0, 0, 0, 1)");
  radial.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, box.width, box.height);
  ctx.globalCompositeOperation = "source-over";
}
