/** The dark sea under it: still water with the last sunlight on it, painted once, and what a falling diamond does to it. */
import { createRng, smoothstep } from "../kit";

/** How flat the surface lies to the eye. */
const TILT = 0.2;

export function paintSea(c: CanvasRenderingContext2D, w: number, h: number, stoneX: number, unit: number): void {
  const rng = createRng(1912);
  c.globalCompositeOperation = "source-over";
  // The stone's own light on the water: broken into short lines, wider and fainter further down.
  for (let i = 0; i < 90; i++) {
    const t = rng() ** 1.5;
    const y = 2 + t * h * 0.86;
    const half = unit * (0.12 + 0.95 * t) * (0.4 + rng() * 0.8);
    const x = stoneX + (rng() + rng() - 1) * unit * (0.35 + 0.9 * t);
    const a = (1 - t) ** 1.6 * (0.1 + rng() * 0.3);
    const cold = rng();
    const g = c.createLinearGradient(x - half, 0, x + half, 0);
    const rgb = cold < 0.6 ? "46,92,205" : cold < 0.9 ? "120,160,225" : "214,206,186";
    g.addColorStop(0, `rgba(${rgb},0)`);
    g.addColorStop(0.5, `rgba(${rgb},${a.toFixed(3)})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g;
    c.fillRect(x - half, y, half * 2, 0.7 + rng() * 1.1);
  }
  // The swell itself: long, barely lit lines out to both sides.
  for (let i = 0; i < 70; i++) {
    const t = rng();
    const y = 1 + t * h * 0.95;
    const half = w * (0.03 + 0.1 * rng());
    const x = w * (0.08 + rng() * 0.84);
    const edge = smoothstep(0, 0.28, x / w) * smoothstep(1, 0.72, x / w) * smoothstep(1, 0.5, t);
    const g = c.createLinearGradient(x - half, 0, x + half, 0);
    const rgb = i % 4 ? "214,132,74" : "120,118,146";
    g.addColorStop(0, `rgba(${rgb},0)`);
    g.addColorStop(0.5, `rgba(${rgb},${(edge * (0.05 + rng() * 0.15)).toFixed(3)})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g;
    c.fillRect(x - half, y, half * 2, 0.8);
  }
}

interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  t: number;
}
interface Bubble {
  x: number;
  y: number;
  r: number;
  v: number;
  t: number;
  life: number;
  phase: number;
}
export interface Splash {
  /** Seconds since it broke the surface; negative = calm. */
  t: number;
  x: number;
  drops: Drop[];
  bubbles: Bubble[];
  trail: { x: number; y: number; t: number }[];
}
export const createSplash = (): Splash => ({ t: -1, x: 0, drops: [], bubbles: [], trail: [] });

export function startSplash(s: Splash, rng: () => number, x: number, water: number, unit: number): void {
  s.t = 0;
  s.x = x;
  s.trail.length = 0;
  s.bubbles.length = 0;
  s.drops = Array.from({ length: 64 }, (_, i) => {
    const crown = i < 46;
    const a = crown ? (rng() * 2 - 1) * 0.62 : (rng() * 2 - 1) * 0.16;
    const v = unit * (crown ? 1.8 + rng() ** 1.6 * 3.6 : 3.4 + rng() * 3.4);
    return { x: x + (rng() - 0.5) * unit * 1.1, y: water, vx: Math.sin(a) * v, vy: -Math.cos(a) * v, r: unit * (0.009 + rng() ** 3 * 0.03), t: 0 };
  });
}
/** Steps it; `at` = the sinking stone (null when it is out of sight). Returns true while something is left to see. */
export function stepSplash(s: Splash, rng: () => number, dt: number, water: number, unit: number, at: { x: number; y: number; scale: number } | null): boolean {
  if (s.t < 0) return false;
  s.t += dt;
  for (let i = s.drops.length - 1; i >= 0; i--) {
    const d = s.drops[i];
    d.t += dt;
    d.vy += unit * 17 * dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    if (d.y > water + 1 && d.vy > 0) s.drops.splice(i, 1);
  }
  if (at) {
    const last = s.trail[s.trail.length - 1];
    if (!last || Math.hypot(at.x - last.x, at.y - last.y) > 3.2) s.trail.push({ x: at.x, y: at.y, t: 0 });
    const rate = s.t < 0.5 ? 60 : 11;
    if (rng() < rate * dt) s.bubbles.push({ x: at.x + (rng() - 0.5) * unit * 1.5 * at.scale, y: at.y - rng() * unit * 0.5, r: unit * (0.012 + rng() ** 2 * 0.034) * at.scale, v: 9 + rng() * 22, t: 0, life: 0.7 + rng() * 1.3, phase: rng() * 6 });
  }
  for (const p of s.trail) p.t += dt;
  for (let i = s.bubbles.length - 1; i >= 0; i--) {
    const b = s.bubbles[i];
    b.t += dt;
    b.y -= b.v * dt;
    if (b.t > b.life || b.y < water + 2) s.bubbles.splice(i, 1);
  }
  if (s.t > 5.6) s.t = -1;
  return s.t >= 0;
}

let glow: HTMLCanvasElement | null = null;
function glowSprite(): HTMLCanvasElement {
  if (glow) return glow;
  glow = document.createElement("canvas");
  glow.width = glow.height = 96;
  const c = glow.getContext("2d");
  if (!c) return glow;
  const g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
  g.addColorStop(0, "rgba(120,176,255,0.62)");
  g.addColorStop(0.22, "rgba(58,116,240,0.3)");
  g.addColorStop(0.55, "rgba(26,66,190,0.09)");
  g.addColorStop(1, "rgba(16,40,140,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, 96, 96);
  return glow;
}
/** Under the surface: the light it carries down, and the string of light it leaves. Drawn before the stone. */
export function paintTrail(c: CanvasRenderingContext2D, s: Splash, unit: number, opacity: number): void {
  if (s.t < 0 || !s.trail.length) return;
  const g = glowSprite();
  c.globalCompositeOperation = "lighter";
  const n = s.trail.length;
  s.trail.forEach((p, i) => {
    const near = (i + 1) / n;
    const a = Math.max(0, 1 - p.t / 2.4) * (0.12 + 0.2 * near) * (0.35 + 0.65 * opacity);
    if (a < 0.01) return;
    const w = unit * (0.24 + 0.22 * near) * (1 + p.t * 0.25);
    c.globalAlpha = a;
    c.drawImage(g, p.x - w + Math.sin(p.y * 0.22 + s.t * 1.7) * unit * 0.05, p.y - w * 1.5, w * 2, w * 3);
  });
  const head = s.trail[n - 1];
  const w = unit * 1.9;
  c.globalAlpha = 0.75 * opacity;
  c.drawImage(g, head.x - w, head.y - w * 0.85, w * 2, w * 1.7);
  c.globalAlpha = 1;
  c.globalCompositeOperation = "source-over";
}
/** On the surface: rings running out, the crown of drops, bubbles coming up. Drawn over the stone. */
export function paintSurface(c: CanvasRenderingContext2D, s: Splash, water: number, unit: number, reach: number): void {
  if (s.t < 0) return;
  c.strokeStyle = "rgb(240,206,176)";
  for (let k = 0; k < 5; k++) {
    const t = s.t - k * 0.24 - (k > 2 ? 0.25 : 0);
    if (t <= 0) continue;
    const r = unit * (0.35 + 1.25 * t ** 0.82);
    const a = Math.exp(-t * 0.85) * (1 - smoothstep(reach * 0.45, reach, r)) * (0.75 - k * 0.09);
    if (a < 0.015) continue;
    // Lit from the sun's side: bright on the right, almost gone on the far left.
    c.lineWidth = Math.max(0.5, unit * 0.022 * (1.5 - 0.7 * Math.min(1, t)));
    for (let q = 0; q < 11; q++) {
      const a0 = (q / 11) * Math.PI * 2;
      const lit = 0.3 + 0.7 * Math.max(0, Math.cos(a0 - 0.64)) + 0.25 * Math.sin(q * 5.3 + k * 2.1);
      if (a * lit <= 0.02) continue;
      c.globalAlpha = Math.min(1, a * lit);
      c.beginPath();
      c.ellipse(s.x, water, r, r * TILT, 0, a0, a0 + (Math.PI * 2) / 11 + 0.02);
      c.stroke();
    }
  }
  c.fillStyle = "rgb(236,210,190)";
  for (const d of s.drops) {
    c.globalAlpha = Math.max(0.2, 1 - d.t * 1.1);
    const long = Math.min(5, 1 + Math.hypot(d.vx, d.vy) / (unit * 1.5));
    c.beginPath();
    c.ellipse(d.x, d.y, d.r, d.r * long, Math.atan2(-d.vx, d.vy), 0, 7);
    c.fill();
  }
  c.strokeStyle = "rgb(176,204,244)";
  c.lineWidth = Math.max(0.5, unit * 0.011);
  for (const b of s.bubbles) {
    c.globalAlpha = 0.6 * Math.sin((Math.PI * b.t) / b.life);
    c.beginPath();
    c.arc(b.x + Math.sin(b.t * 7 + b.phase) * unit * 0.03, b.y, b.r, 0, 7);
    c.stroke();
  }
  c.globalAlpha = 1;
}
