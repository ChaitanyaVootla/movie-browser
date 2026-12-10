/**
 * Painting the orbs, once per colour and size (then only moved with CSS
 * transforms): the glass ball lit from inside with a soft memory of lighter
 * and darker patches, a drifting second layer of patches, the glass
 * highlight, the coloured glow it throws on what it rests on, and the blue
 * that spreads from a touch.
 */

import { sizeCanvas } from "../kit/canvas";
import { createRng, type Rng } from "../kit/rng";
import { EMOTIONS, rgb, type Emotion } from "./colours";

/** The glow canvas is this many diameters across. */
export const GLOW_SPAN = 2.8;
/** The blue disc is this many diameters across (covers the ball from any touch point). */
export const BLUE_SPAN = 2.3;

function blobs(ctx: CanvasRenderingContext2D, rng: Rng, R: number, count: number, light: string, dark: string, alpha: number): void {
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const dist = Math.sqrt(rng()) * R * 0.8;
    const x = R + Math.cos(a) * dist;
    const y = R + Math.sin(a) * dist;
    const rr = R * (0.25 + rng() * 0.45);
    const g = ctx.createRadialGradient(x, y, 0, x, y, rr);
    const c = i % 3 === 0 ? dark : light;
    g.addColorStop(0, c.replace("ALPHA", String(alpha * (0.6 + rng() * 0.4))));
    g.addColorStop(1, c.replace("ALPHA", "0"));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The ball's body: light core, saturated middle, deeper rim, and the memory's patches (turns with the roll). */
export function paintBall(canvas: HTMLCanvasElement, emotion: Emotion, d: number, dpr: number, seed: number, core: boolean): void {
  const sized = sizeCanvas(canvas, d, d, dpr);
  if (!sized) return;
  const { ctx } = sized;
  const R = d / 2;
  const c = EMOTIONS[emotion];
  ctx.save();
  ctx.beginPath();
  ctx.arc(R, R, R, 0, Math.PI * 2);
  ctx.clip();
  const body = ctx.createRadialGradient(R * 0.92, R * 0.86, 0, R, R, R);
  body.addColorStop(0, rgb(c.core));
  body.addColorStop(core ? 0.45 : 0.32, rgb(c.mid));
  body.addColorStop(0.86, rgb(c.mid, 1));
  body.addColorStop(1, rgb(c.deep));
  ctx.fillStyle = body;
  ctx.fillRect(0, 0, d, d);
  const rng = createRng(seed);
  // The memory: soft lighter and darker patches (a scene playing, never a picture).
  blobs(ctx, rng, R, 7, "rgba(255,255,255,ALPHA)", `rgba(${c.deep[0]},${c.deep[1]},${c.deep[2]},ALPHA)`, core ? 0.5 : 0.42);
  // A faint grain: worn glass, not CG.
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = img.data;
  for (let i = 0; i < px.length; i += 4) {
    const n = (rng() - 0.5) * 14;
    px[i] = Math.max(0, Math.min(255, px[i] + n));
    px[i + 1] = Math.max(0, Math.min(255, px[i + 1] + n));
    px[i + 2] = Math.max(0, Math.min(255, px[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
  ctx.restore();
}

/** A second, sparser layer of patches that drifts on its own (the memory playing). */
export function paintShimmer(canvas: HTMLCanvasElement, d: number, dpr: number, seed: number): void {
  const sized = sizeCanvas(canvas, d, d, dpr);
  if (!sized) return;
  blobs(sized.ctx, createRng(seed), d / 2, 5, "rgba(255,255,255,ALPHA)", "rgba(20,10,40,ALPHA)", 0.3);
}

/** The glass: a soft window highlight top left, a small hard glint, a lit rim and a faint shade low right. */
export function paintGlass(canvas: HTMLCanvasElement, d: number, dpr: number): void {
  const sized = sizeCanvas(canvas, d, d, dpr);
  if (!sized) return;
  const { ctx } = sized;
  const R = d / 2;
  const rim = ctx.createRadialGradient(R, R, R * 0.78, R, R, R);
  rim.addColorStop(0, "rgba(255,255,255,0)");
  rim.addColorStop(0.85, "rgba(255,255,255,0.16)");
  rim.addColorStop(1, "rgba(255,255,255,0.42)");
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.arc(R, R, R, 0, Math.PI * 2);
  ctx.fill();
  const shade = ctx.createRadialGradient(R * 1.35, R * 1.45, 0, R * 1.35, R * 1.45, R * 0.9);
  shade.addColorStop(0, "rgba(10,6,30,0.22)");
  shade.addColorStop(1, "rgba(10,6,30,0)");
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(R, R, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(R * 0.62, R * 0.52);
  ctx.rotate(-0.6);
  const hi = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.42);
  hi.addColorStop(0, "rgba(255,255,255,0.75)");
  hi.addColorStop(0.5, "rgba(255,255,255,0.28)");
  hi.addColorStop(1, "rgba(255,255,255,0)");
  ctx.scale(1, 0.55);
  ctx.fillStyle = hi;
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.beginPath();
  ctx.arc(R * 0.55, R * 0.47, Math.max(0.8, R * 0.07), 0, Math.PI * 2);
  ctx.fill();
}

/** The coloured light it throws, strongest just under it (on the letter it rests on). */
export function paintGlow(canvas: HTMLCanvasElement, emotion: Emotion, d: number, dpr: number, core: boolean): void {
  const S = d * GLOW_SPAN;
  const sized = sizeCanvas(canvas, S, S, dpr);
  if (!sized) return;
  const { ctx } = sized;
  const c = EMOTIONS[emotion].mid;
  const C = S / 2;
  const k = core ? 1.25 : 1;
  const halo = ctx.createRadialGradient(C, C, d * 0.35, C, C, C);
  halo.addColorStop(0, rgb(c, 0.34 * k));
  halo.addColorStop(0.4, rgb(c, 0.1 * k));
  halo.addColorStop(1, rgb(c, 0));
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, S, S);
  // The pool of light on the surface under it.
  ctx.save();
  ctx.translate(C, C + d * 0.5);
  ctx.scale(1.6, 0.55);
  const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, d * 0.55);
  pool.addColorStop(0, rgb(EMOTIONS[emotion].core, 0.55 * k));
  pool.addColorStop(0.5, rgb(c, 0.35 * k));
  pool.addColorStop(1, rgb(c, 0));
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.arc(0, 0, d * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Sadness's blue, spreading from the touch: dense in the middle, a soft edge (scaled up from 0). */
export function paintBlueDisc(canvas: HTMLCanvasElement, d: number, dpr: number, seed: number): void {
  const S = d * BLUE_SPAN;
  const sized = sizeCanvas(canvas, S, S, dpr);
  if (!sized) return;
  const { ctx } = sized;
  const c = EMOTIONS.sadness;
  const C = S / 2;
  const g = ctx.createRadialGradient(C, C, 0, C, C, C);
  g.addColorStop(0, rgb(c.mid, 0.97));
  g.addColorStop(0.45, rgb(c.mid, 0.96));
  g.addColorStop(0.85, rgb(c.deep, 0.9));
  g.addColorStop(1, rgb(c.mid, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  blobs(ctx, createRng(seed), C, 9, "rgba(200,225,255,ALPHA)", `rgba(${c.deep[0]},${c.deep[1]},${c.deep[2]},ALPHA)`, 0.35);
}
