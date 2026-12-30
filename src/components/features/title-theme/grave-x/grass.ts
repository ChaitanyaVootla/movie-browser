/** The dry grass and the loose needles round the heap, on two small 2D canvases: behind the stones and in front. */
import { clamp, type createRng } from "../kit";
import type { Blade } from "./motion";

/** A pair of pine needles or a leaf on the ground. */
export interface Bit {
  x: number;
  z: number;
  /** Height over the ground. */
  y: number;
  vx: number;
  vy: number;
  a: number;
  va: number;
  size: number;
  leaf: boolean;
}
export function strew(rng: ReturnType<typeof createRng>): Bit[] {
  return Array.from({ length: 13 }, (_, i) => ({
    x: (rng() * 2 - 1) * 1.02,
    z: 0.38 + 0.16 * rng(),
    y: 0, vx: 0, vy: 0, va: 0,
    a: rng() * Math.PI,
    size: i < 10 ? 0.07 + 0.04 * rng() : 0.05 + 0.02 * rng(),
    leaf: i >= 10,
  }));
}
/** A breath over the ground: `push` in units/s at each bit. Returns true while any still moves. */
export function stepBits(bits: Bit[], dt: number, push: (x: number) => number): boolean {
  let moving = false;
  const h = Math.min(dt, 0.04);
  for (const b of bits) {
    const w = push(b.x) * (b.leaf ? 1.25 : 0.8);
    if (Math.abs(w) > 0.12) {
      b.vx += (w - b.vx) * Math.min(1, 7 * h);
      if (b.y <= 0) {
        b.vy = Math.abs(w) * (b.leaf ? 0.75 : 0.4);
        b.va = w * (b.leaf ? 5 : 3);
      }
    }
    if (b.y > 0 || b.vy > 0) {
      b.vy -= 2.6 * h;
      b.y += b.vy * h;
      if (b.y <= 0) {
        b.y = 0;
        b.vy = 0;
        b.va *= 0.3;
      }
    }
    const drag = Math.exp(-(b.y > 0 ? 1.2 : 9) * h);
    b.vx *= drag;
    b.va *= drag;
    b.x += b.vx * h;
    b.a += b.va * h;
    // The heap's surroundings hold them: nothing leaves the picture.
    if (Math.abs(b.x) > 1.08) {
      b.x = Math.sign(b.x) * 1.08;
      b.vx *= -0.3;
    }
    if (b.y > 0 || Math.abs(b.vx) > 0.01 || Math.abs(b.va) > 0.05) moving = true;
  }
  return moving;
}

export interface GrassScene {
  unit: number;
  /** Ground origin in the canvas, px. */
  x: number;
  y: number;
  /** cos and sin of the camera pitch. */
  cp: number;
  sp: number;
  dpr: number;
}
/** Dark at the root, the low sun in the tips. Made once per size, never per frame. */
export function grassInk(g: CanvasRenderingContext2D, s: GrassScene, back: boolean): CanvasGradient[] {
  const tones = back
    ? [["#0d0f0d", "#3b3d31", "#8a8463"], ["#0b0d0c", "#2c302a", "#5f614e"], ["#0e0f0c", "#4b4731", "#b5a675"]]
    : [["#0f100d", "#3d3b2b", "#7f7856"], ["#0c0d0c", "#2a2c24", "#54564a"], ["#11110d", "#514a33", "#a89a6c"]];
  return tones.map(([root, mid, tip]) => {
    const top = s.y - (back ? 0.4 : 0.15) * s.unit;
    const ink = g.createLinearGradient(0, s.y + 0.1 * s.unit, 0, top);
    ink.addColorStop(0, root);
    ink.addColorStop(0.5, mid);
    ink.addColorStop(1, tip);
    return ink;
  });
}
export function drawGrass(g: CanvasRenderingContext2D, s: GrassScene, blades: Blade[], ink: CanvasGradient[], bits: Bit[] = []): void {
  g.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
  g.clearRect(0, 0, g.canvas.width / s.dpr, g.canvas.height / s.dpr);
  const u = s.unit;
  ink.forEach((fill, k) => {
    g.fillStyle = fill;
    g.beginPath();
    for (const b of blades) {
      if (Math.min(2, Math.floor(b.tone * 3)) !== k) continue;
      const x = s.x + b.x * u;
      const y = s.y + b.z * s.sp * u;
      const lean = clamp(b.set + b.bend, -1.35, 1.35);
      const low = b.set * 0.45 + b.bend * 0.3;
      const cx = x + Math.sin(low) * b.h * 0.55 * u;
      const cy = y - Math.cos(low) * b.h * 0.55 * s.cp * u;
      const tx = cx + Math.sin(lean) * b.h * 0.5 * u;
      const ty = cy - Math.cos(lean) * b.h * 0.5 * s.cp * u;
      const w = Math.max(b.w * u, 0.3);
      g.moveTo(x - w, y);
      g.quadraticCurveTo(cx - w * 0.6, cy, tx, ty);
      g.quadraticCurveTo(cx + w * 0.6, cy, x + w, y);
      g.closePath();
    }
    g.fill();
  });
  for (const b of bits) {
    const x = s.x + b.x * u;
    const y = s.y + (b.z * s.sp - b.y * s.cp) * u;
    const flat = 0.34 + Math.min(0.5, b.y * 3);
    const [dx, dy] = [Math.cos(b.a) * b.size * u * 0.5, Math.sin(b.a) * b.size * u * 0.5 * flat];
    g.beginPath();
    if (b.leaf) {
      g.fillStyle = "#3b2e22";
      g.moveTo(x - dx, y - dy);
      g.quadraticCurveTo(x - dy * 0.9, y + dx * 0.45 * flat, x + dx, y + dy);
      g.quadraticCurveTo(x + dy * 0.9, y - dx * 0.45 * flat, x - dx, y - dy);
      g.fill();
    } else {
      // Two needles from one sheath.
      g.strokeStyle = "#40362a";
      g.lineWidth = Math.max(0.5, 0.006 * u);
      g.moveTo(x + dx, y + dy);
      g.lineTo(x - dx, y - dy);
      g.lineTo(x + dx * 0.9 - dy * 0.35, y + dy * 0.9 + dx * 0.12);
      g.stroke();
    }
  }
}
