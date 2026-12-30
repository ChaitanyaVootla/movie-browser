/** Loose marigold petals at its foot: painted sprites that lift and glow on a strum, then settle somewhere near. */
import { createRng } from "../kit";

export interface Petal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Turn in the picture, and the flutter that shows its edge. */
  rot: number;
  spin: number;
  flutter: number;
  size: number;
  kind: number;
  /** Where it lies: its own line on the ground. */
  floor: number;
  /** 0..1, its light. */
  glow: number;
  /** Seconds before the chord reaches it. */
  late: number;
  flying: boolean;
}
const KINDS = 5;
const SIDE = 40;

/** Petal sprites: a ruffled wedge, orange to gold, darker at the root, with fine ribs. */
export function paintPetals(): HTMLCanvasElement {
  const out = document.createElement("canvas");
  out.width = SIDE * KINDS;
  out.height = SIDE;
  const c = out.getContext("2d");
  if (!c) return out;
  const rng = createRng(1102);
  for (let k = 0; k < KINDS; k++) {
    c.save();
    c.translate(SIDE * (k + 0.5), SIDE * 0.86);
    const wide = 8.5 + rng() * 4.5;
    const tall = 25 + rng() * 5;
    const path = new Path2D();
    path.moveTo(-1.6, 0);
    path.bezierCurveTo(-wide * 0.5, -tall * 0.3, -wide * 1.15, -tall * 0.62, -wide, -tall * 0.9);
    const lobes = 4;
    for (let i = 1; i <= lobes; i++) {
      const x = -wide + (2 * wide * i) / lobes;
      path.quadraticCurveTo(x - wide / lobes, -tall * (1.02 + rng() * 0.12), x, -tall * (0.9 + (i < lobes ? rng() * 0.05 : 0)));
    }
    path.bezierCurveTo(wide * 1.15, -tall * 0.62, wide * 0.5, -tall * 0.3, 1.6, 0);
    path.closePath();
    const g = c.createLinearGradient(0, 0, 0, -tall);
    g.addColorStop(0, "#5e1c02");
    g.addColorStop(0.35, "#b94a05");
    g.addColorStop(0.75, "#e57f0d");
    g.addColorStop(1, "#f4a92a");
    c.fillStyle = g;
    c.fill(path);
    c.clip(path);
    for (let i = 0; i < 16; i++) {
      const u = (rng() - 0.5) * 2;
      c.strokeStyle = rng() < 0.5 ? "rgba(90,24,0,0.28)" : "rgba(255,214,120,0.24)";
      c.lineWidth = 0.6 + rng() * 0.7;
      c.beginPath();
      c.moveTo(u * 1.2, 0);
      c.quadraticCurveTo(u * wide * 0.6, -tall * 0.5, u * wide, -tall);
      c.stroke();
    }
    c.restore();
  }
  return out;
}
/** Petals on the ground round `cx`: thick at the foot, thinning out, fewer towards the picture. */
export function scatter(rng: () => number, n: number, cx: number, floor: number, w: number, size: number): Petal[] {
  return Array.from({ length: n }, () => {
    const depth = rng();
    const y = floor + (depth - 0.35) * size * 1.5;
    const side = (rng() + rng() + rng() - 1.5) * w;
    return { x: cx + (side > 0 ? side * 0.62 : side), y, vx: 0, vy: 0, rot: rng() * 6.28, spin: 0, flutter: 0.9 + rng() * 0.45, size: size * (0.6 + 0.35 * depth + 0.2 * rng()), kind: Math.floor(rng() * KINDS), floor: y, glow: 0, late: 0, flying: false };
  });
}
export function lift(petals: Petal[], rng: () => number, cx: number, unit: number): void {
  for (const p of petals) {
    p.late = 0.05 + Math.abs(p.x - cx) / (unit * 3) + rng() * 0.22;
    p.flying = true;
    p.vx = (p.x - cx) * 0.3 + (rng() - 0.5) * unit * 1.5;
    p.vy = -unit * (0.75 + rng() * 1.15);
    p.spin = (rng() - 0.5) * 7;
  }
}
/** Air carries a petal: it rises on the chord, slows, then rocks its way down. Returns true while any flies. */
export function stepPetals(petals: Petal[], dt: number, unit: number, wide: { left: number; right: number }): boolean {
  let any = false;
  for (const p of petals) {
    if (!p.flying) {
      p.glow = Math.max(0, p.glow - dt * 1.4);
      any ||= p.glow > 0;
      continue;
    }
    any = true;
    if (p.late > 0) {
      p.late -= dt;
      continue;
    }
    p.flutter += dt * (2.4 + p.size * 0.02);
    p.vy += (unit * 0.42 - p.vy) * (1 - Math.exp(-dt * 1.15));
    p.vx += Math.cos(p.flutter * 1.3) * unit * 0.7 * dt - p.vx * dt * 0.9;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.spin * dt;
    p.spin *= Math.exp(-dt * 0.5);
    // Never out over the picture or off the page.
    if (p.x < wide.left) p.vx += unit * 2 * dt;
    if (p.x > wide.right) p.vx -= unit * 2 * dt;
    p.glow += ((p.vy < unit * 0.18 ? 1 : 0.35) - p.glow) * (1 - Math.exp(-dt * 4));
    if (p.vy > 0 && p.y >= p.floor) Object.assign(p, { y: p.floor, flying: false, vx: 0, vy: 0, spin: 0 });
  }
  return any;
}
export function drawPetals(ctx: CanvasRenderingContext2D, sprite: HTMLCanvasElement, light: HTMLCanvasElement, petals: Petal[]): void {
  for (const p of petals) {
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.glow > 0.03) {
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = p.glow * 0.3;
      const r = p.size * 2.1;
      ctx.drawImage(light, -r, -r, r * 2, r * 2);
      ctx.globalCompositeOperation = "source-over";
    }
    // On the ground they lie flat to us; in the air they rock.
    ctx.scale(1, p.flying ? 0.45 + 0.55 * Math.abs(Math.sin(p.flutter)) : 0.5);
    ctx.rotate(p.rot);
    ctx.globalAlpha = p.flying ? 1 : 0.8 + 0.2 * p.glow;
    ctx.drawImage(sprite, p.kind * SIDE, 0, SIDE, SIDE, -p.size / 2, -p.size / 2, p.size, p.size);
    ctx.restore();
  }
}
/** A soft round glow, painted once. */
export function paintGlow(side: number, inner: string, outer: string): HTMLCanvasElement {
  const out = document.createElement("canvas");
  out.width = out.height = side;
  const c = out.getContext("2d");
  if (!c) return out;
  const g = c.createRadialGradient(side / 2, side / 2, 0, side / 2, side / 2, side / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, outer.replace("A", "0.28"));
  g.addColorStop(1, outer.replace("A", "0"));
  c.fillStyle = g;
  c.fillRect(0, 0, side, side);
  return out;
}
