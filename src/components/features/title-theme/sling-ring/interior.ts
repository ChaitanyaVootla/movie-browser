/**
 * The places seen through the ring, one per opening: snowy mountains, dunes
 * at dusk, a misty pine forest. Each is painted ONCE (on first use) into two
 * small textures in the same faint, atmospheric style (blurred layers that
 * fall into a tinted rim): `far`, the place itself, and `drift`, a tileable
 * layer of snow / blown sand / mist that moves through it. Drawn clipped to
 * the ring each frame. Our own drawing; no studio art.
 */

import type { Rng } from "../kit/rng";
import type { Portal, PortalLook } from "./portal";

export interface Interior {
  far: HTMLCanvasElement;
  drift: HTMLCanvasElement;
  /** Drift speed, tile shares per second. */
  vx: number;
  vy: number;
  /** The drift layer's opacity. */
  driftAlpha: number;
}

export const ENV_NAMES = ["snowy mountains", "dunes at dusk", "misty forest"] as const;

const TEX = 256;
type G = CanvasRenderingContext2D;

function canvasOf(): { c: HTMLCanvasElement; g: G } | null {
  const c = document.createElement("canvas");
  c.width = TEX;
  c.height = TEX;
  const g = c.getContext("2d");
  return g ? { c, g } : null;
}

function vertical(g: G, stops: readonly [number, string][], y0 = 0, y1 = TEX): CanvasGradient {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  for (const [at, color] of stops) gr.addColorStop(at, color);
  return gr;
}

function glow(g: G, x: number, y: number, r: number, color: string): void {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, color);
  gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

/** A jagged ridge across the texture (seeded); the path is left open for fill. */
function ridge(g: G, rng: Rng, base: number, height: number, peaks: number): number[] {
  const ys: number[] = [];
  const n = 48;
  let h = 0;
  const peakAt = Array.from({ length: peaks }, () => rng() * TEX);
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * TEX;
    let lift = 0;
    for (const p of peakAt) lift = Math.max(lift, 1 - Math.abs(x - p) / (TEX * (0.16 + rng() * 0.02)));
    h += (rng() - 0.5) * 3;
    h *= 0.8;
    ys.push(base - lift * height + h);
  }
  g.beginPath();
  g.moveTo(0, TEX);
  ys.forEach((y, i) => g.lineTo((i / n) * TEX, y));
  g.lineTo(TEX, TEX);
  g.closePath();
  return ys;
}

/** A smooth dune line (two sines), filled below. */
function dune(g: G, rng: Rng, base: number, amp: number): void {
  const f1 = 1.2 + rng() * 1.2;
  const f2 = 2.6 + rng() * 2;
  const ph = rng() * 6.28;
  g.beginPath();
  g.moveTo(0, TEX);
  for (let i = 0; i <= 64; i++) {
    const x = (i / 64) * TEX;
    const u = x / TEX;
    g.lineTo(x, base - amp * (0.6 * Math.sin(u * f1 * Math.PI + ph) + 0.4 * Math.sin(u * f2 * Math.PI + ph * 1.7)));
  }
  g.lineTo(TEX, TEX);
  g.closePath();
}

/** A row of pine silhouettes standing on `base`: three stacked tiers per tree, on a strip of ground. */
function pines(g: G, rng: Rng, base: number, height: number, count: number): void {
  g.beginPath();
  g.rect(0, base - 2, TEX, TEX - base + 2);
  for (let k = 0; k < count; k++) {
    const x = ((k + 0.2 + rng() * 0.6) / count) * TEX;
    const h = height * (0.65 + rng() * 0.45);
    const half = h * (0.24 + rng() * 0.06);
    for (let i = 0; i < 3; i++) {
      const bottom = base - h * i * 0.26;
      const w = half * (1 - i * 0.24);
      g.moveTo(x - w, bottom);
      g.lineTo(x, bottom - h * 0.48);
      g.lineTo(x + w, bottom);
      g.closePath();
    }
  }
}

function paintMountains(g: G, rng: Rng): void {
  g.fillStyle = vertical(g, [[0, "rgb(150,182,226)"], [0.45, "rgb(214,229,246)"], [1, "rgb(236,243,252)"]]);
  g.fillRect(0, 0, TEX, TEX);
  glow(g, TEX * 0.62, TEX * 0.42, TEX * 0.4, "rgba(255,255,255,0.95)");
  g.filter = "blur(2.6px)";
  ridge(g, rng, TEX * 0.6, TEX * 0.22, 3);
  g.fillStyle = "rgb(184,205,234)";
  g.fill();
  const ys = ridge(g, rng, TEX * 0.76, TEX * 0.26, 2);
  g.fillStyle = vertical(g, [[0, "rgb(146,172,212)"], [1, "rgb(196,214,240)"]], TEX * 0.5);
  g.fill();
  g.strokeStyle = "rgba(255,255,255,0.75)";
  g.lineWidth = 2.5;
  g.beginPath();
  ys.forEach((y, i) => (i ? g.lineTo((i / 48) * TEX, y + 1.5) : g.moveTo(0, y + 1.5)));
  g.stroke();
  g.filter = "none";
}

function paintDunes(g: G, rng: Rng): void {
  g.fillStyle = vertical(g, [[0, "rgb(118,112,172)"], [0.4, "rgb(214,160,170)"], [0.62, "rgb(250,206,168)"], [1, "rgb(246,214,180)"]]);
  g.fillRect(0, 0, TEX, TEX);
  // A low sun sitting on the far dunes.
  glow(g, TEX * 0.4, TEX * 0.58, TEX * 0.42, "rgba(255,236,200,0.9)");
  glow(g, TEX * 0.4, TEX * 0.58, TEX * 0.07, "rgba(255,250,236,1)");
  g.filter = "blur(2.2px)";
  const layers: [number, number, string][] = [
    [0.62, 10, "rgb(226,168,150)"],
    [0.72, 14, "rgb(204,140,128)"],
    [0.86, 18, "rgb(168,108,108)"],
  ];
  for (const [base, amp, color] of layers) {
    dune(g, rng, TEX * base, amp);
    g.fillStyle = color;
    g.fill();
    // The lit crest.
    g.strokeStyle = "rgba(255,226,196,0.5)";
    g.lineWidth = 2;
    g.stroke();
  }
  g.filter = "none";
}

function paintForest(g: G, rng: Rng): void {
  g.fillStyle = vertical(g, [[0, "rgb(176,202,200)"], [0.5, "rgb(222,234,228)"], [1, "rgb(206,222,214)"]]);
  g.fillRect(0, 0, TEX, TEX);
  glow(g, TEX * 0.55, TEX * 0.3, TEX * 0.45, "rgba(255,255,246,0.8)");
  const rows: [number, number, number, string, number][] = [
    [0.6, 46, 10, "rgb(170,194,190)", 2.6],
    [0.75, 66, 8, "rgb(128,158,154)", 2],
    [0.95, 96, 6, "rgb(88,116,112)", 1.5],
  ];
  for (const [base, height, count, color, blur] of rows) {
    g.filter = `blur(${blur}px)`;
    pines(g, rng, TEX * base, height, count);
    g.fillStyle = color;
    g.fill();
    g.filter = "none";
    // Mist lying in front of each row.
    g.fillStyle = vertical(g, [[0, "rgba(236,244,240,0)"], [0.6, "rgba(236,244,240,0.55)"], [1, "rgba(236,244,240,0)"]], TEX * base - 26, TEX * base + 14);
    g.fillRect(0, TEX * base - 26, TEX, 40);
  }
}

/** Soft dots, drawn again across each edge so the tile wraps. */
function flakes(g: G, rng: Rng, n: number, rMin: number, rMax: number, color: (a: number) => string, stretch = 1): void {
  for (let k = 0; k < n; k++) {
    const x = rng() * TEX;
    const y = rng() * TEX;
    const r = rMin + rng() * (rMax - rMin);
    const a = 0.4 + rng() * 0.5;
    for (const dx of [-TEX, 0, TEX]) {
      for (const dy of [-TEX, 0, TEX]) {
        const fx = x + dx;
        const fy = y + dy;
        if (fx < -r * stretch || fy < -r || fx > TEX + r * stretch || fy > TEX + r) continue;
        g.save();
        g.translate(fx, fy);
        g.scale(stretch, 1);
        const f = g.createRadialGradient(0, 0, 0, 0, 0, r);
        f.addColorStop(0, color(a));
        f.addColorStop(1, color(0));
        g.fillStyle = f;
        g.fillRect(-r, -r, r * 2, r * 2);
        g.restore();
      }
    }
  }
}

const RIMS = ["rgba(30,55,110,0.6)", "rgba(80,50,100,0.55)", "rgba(36,70,72,0.55)"] as const;

/** Paints place `kind` (0 mountains, 1 dunes, 2 forest) once. Null without a 2D context. */
export function paintInterior(kind: number, rng: Rng): Interior | null {
  const far = canvasOf();
  const drift = canvasOf();
  if (!far || !drift) return null;
  const g = far.g;
  if (kind === 1) paintDunes(g, rng);
  else if (kind === 2) paintForest(g, rng);
  else paintMountains(g, rng);
  // Depth: the place falls away into a tinted rim inside the ring.
  const rim = g.createRadialGradient(TEX / 2, TEX / 2, TEX * 0.18, TEX / 2, TEX / 2, TEX / 2);
  rim.addColorStop(0, "rgba(0,0,0,0)");
  rim.addColorStop(0.7, RIMS[kind] ?? RIMS[0]);
  rim.addColorStop(0.95, RIMS[kind] ?? RIMS[0]);
  g.globalAlpha = 0.6;
  g.fillStyle = rim;
  g.fillRect(0, 0, TEX, TEX);
  g.globalAlpha = 1;
  // Soft circular edge: the ring's fire hides the rim.
  g.globalCompositeOperation = "destination-in";
  const mask = g.createRadialGradient(TEX / 2, TEX / 2, TEX * 0.3, TEX / 2, TEX / 2, TEX / 2);
  mask.addColorStop(0, "rgba(0,0,0,1)");
  mask.addColorStop(0.82, "rgba(0,0,0,0.92)");
  mask.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = mask;
  g.fillRect(0, 0, TEX, TEX);
  g.globalCompositeOperation = "source-over";

  const s = drift.g;
  if (kind === 1) {
    // Blown sand: fine warm streaks moving sideways.
    flakes(s, rng, 60, 1, 2.2, (a) => `rgba(255,232,200,${a * 0.7})`, 4);
    return { far: far.c, drift: drift.c, vx: 0.09, vy: 0.006, driftAlpha: 0.7 };
  }
  if (kind === 2) {
    // Mist wisps drifting through the trees.
    flakes(s, rng, 9, 18, 34, (a) => `rgba(240,248,244,${a * 0.45})`, 2.6);
    return { far: far.c, drift: drift.c, vx: 0.035, vy: 0, driftAlpha: 0.8 };
  }
  s.fillStyle = vertical(s, [[0, "rgba(255,255,255,0)"], [0.5, "rgba(255,255,255,0.22)"], [1, "rgba(255,255,255,0)"]], TEX * 0.25, TEX * 0.75);
  s.fillRect(0, TEX * 0.25, TEX, TEX * 0.5);
  flakes(s, rng, 70, 1.4, 4.8, (a) => `rgba(255,255,255,${a})`);
  return { far: far.c, drift: drift.c, vx: -0.05, vy: 0.11, driftAlpha: 0.85 };
}

/** The inside, clipped to the ring: the place drifting a little, its drift layer moving through it. */
export function drawInside(ctx: CanvasRenderingContext2D, tex: Interior, p: Portal, look: PortalLook, t: number): void {
  const A = look.radius * look.aperture * 0.97;
  if (A < 1.5) return;
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, A, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = Math.min(1, look.aperture * 1.2) * 0.86;
  const S = A * 2.2;
  const dx = Math.sin(t * 0.21 + p.a0) * A * 0.05;
  const dy = Math.cos(t * 0.17 + p.a0) * A * 0.03;
  ctx.drawImage(tex.far, p.x - S / 2 + dx, p.y - S / 2 + dy, S, S);
  // The drift tile scrolled and drawn 3x3 to wrap.
  const T = A * 1.6;
  const ox = (((t * tex.vx + p.a0) % 1) + 1) % 1;
  const oy = (((t * tex.vy) % 1) + 1) % 1;
  const x0 = p.x - A - T + ox * T;
  const y0 = p.y - A - T + oy * T;
  ctx.globalAlpha *= tex.driftAlpha;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) ctx.drawImage(tex.drift, x0 + i * T, y0 + j * T, T, T);
  ctx.restore();
}
