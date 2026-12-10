/**
 * The fire's leftovers, on a small canvas around the landed card: the glow of
 * the burning line on the ground, a few sparks, and the curl of smoke that
 * stays a second after the card is gone.
 *
 * The smoke is a stream of soft puffs released from the burning line. Each
 * puff rises and swells, and its sideways sway is a wave that travels up the
 * column (phase = age minus release time), so the stream reads as one curling
 * ribbon of smoke rather than separate blobs. Drawn with one pre-rendered soft
 * sprite. Pure apart from the canvas it draws on.
 */

import { lerp, type Rng } from "./aero";

interface Puff {
  x: number;
  y: number;
  born: number;
  life: number;
  size: number;
  drift: number;
  phase: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
  life: number;
}

/** Dust kicked up where a flicked card sticks into the floor. */
interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
  life: number;
  size: number;
}

export interface Fx {
  puffs: Puff[];
  sparks: Spark[];
  dust: Mote[];
  lastPuff: number;
  lastSpark: number;
  /** Shared by the column: which way the smoke leans, and its sway. */
  lean: number;
}

export function createFx(rng: Rng): Fx {
  return { puffs: [], sparks: [], dust: [], lastPuff: 0, lastSpark: 0, lean: lerp(-1, 1, rng()) };
}

/** A soft round smoke sprite (grey with a cool tint), drawn once. */
export function smokeSprite(size = 64): HTMLCanvasElement | null {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(176,176,186,0.55)");
  g.addColorStop(0.45, "rgba(150,152,165,0.28)");
  g.addColorStop(1, "rgba(130,132,150,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

/** Release smoke and sparks from (x, y) (fx canvas CSS px) while the card burns. */
export function emit(fx: Fx, x: number, y: number, now: number, L: number, rng: Rng, sparks: boolean, smoke = true): void {
  if (smoke && now - fx.lastPuff > 40) {
    fx.lastPuff = now;
    fx.puffs.push({
      x: x + lerp(-2, 2, rng()),
      y,
      born: now,
      life: lerp(1500, 2300, rng()),
      size: L * lerp(0.05, 0.08, rng()),
      drift: lerp(-6, 6, rng()),
      phase: now / 1000,
    });
  }
  if (sparks && now - fx.lastSpark > 70 && fx.sparks.length < 26) {
    fx.lastSpark = now;
    fx.sparks.push({ x, y, vx: lerp(-22, 22, rng()), vy: lerp(-70, -30, rng()), born: now, life: lerp(500, 1100, rng()) });
  }
}

/** A little dust where the card hits the floor, thrown mostly the way it was flying. */
export function kickDust(fx: Fx, x: number, y: number, dir: -1 | 1, now: number, L: number, rng: Rng): void {
  for (let i = 0; i < 14; i++) {
    const forward = rng() < 0.7 ? dir : -dir;
    fx.dust.push({
      x: x + lerp(-3, 3, rng()),
      y: y - lerp(0, 3, rng()),
      vx: forward * lerp(20, 120, rng()),
      vy: -lerp(8, 55, rng()),
      born: now,
      life: lerp(450, 900, rng()),
      size: L * lerp(0.035, 0.07, rng()),
    });
  }
}

/** Is anything still visible? */
export function fxAlive(fx: Fx, now: number): boolean {
  return (
    fx.puffs.some((p) => now - p.born < p.life) ||
    fx.sparks.some((s) => now - s.born < s.life) ||
    fx.dust.some((d) => now - d.born < d.life)
  );
}

/**
 * Draws the frame. `glow` is the burning line's centre on the fx canvas (CSS px)
 * and its strength 0..1 (0 when the fire is out).
 */
export function drawFx(
  ctx: CanvasRenderingContext2D,
  fx: Fx,
  now: number,
  sprite: HTMLCanvasElement | null,
  glow: { x: number; y: number; a: number; groundY: number } | null,
  L: number
): void {
  if (glow && glow.a > 0.01) {
    ctx.globalCompositeOperation = "lighter";
    const r = L * 1.1;
    const g = ctx.createRadialGradient(glow.x, glow.y, 0, glow.x, glow.y, r);
    g.addColorStop(0, `rgba(255,150,50,${0.42 * glow.a})`);
    g.addColorStop(0.35, `rgba(255,110,30,${0.16 * glow.a})`);
    g.addColorStop(1, "rgba(255,90,20,0)");
    ctx.fillStyle = g;
    ctx.fillRect(glow.x - r, glow.y - r, r * 2, r * 2);
    // Its light on the ground under the card.
    const gr = ctx.createRadialGradient(glow.x, glow.groundY, 0, glow.x, glow.groundY, L * 0.9);
    gr.addColorStop(0, `rgba(255,130,40,${0.22 * glow.a})`);
    gr.addColorStop(1, "rgba(255,120,40,0)");
    ctx.save();
    ctx.translate(glow.x, glow.groundY);
    ctx.scale(1, 0.28);
    ctx.translate(-glow.x, -glow.groundY);
    ctx.fillStyle = gr;
    ctx.fillRect(glow.x - L, glow.groundY - L, L * 2, L * 2);
    ctx.restore();
    ctx.globalCompositeOperation = "source-over";
  }
  fx.puffs = fx.puffs.filter((p) => now - p.born < p.life);
  if (fx.puffs.length > 1) {
    // The wisp: a thin ribbon through the puffs in release order, widening and fading as it rises.
    const pts = fx.puffs.map((p) => {
      const age = (now - p.born) / 1000;
      const k = (now - p.born) / p.life;
      const rise = 34 * age + 22 * age * age;
      // The sway travels up the column: a curl.
      const sway = Math.sin(age * 2.8 - p.phase * 3.3) * (2 + age * 11) + fx.lean * age * age * 8 + p.drift * age;
      return { x: p.x + sway, y: p.y - rise, age, k, size: p.size };
    });
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    // Smooth joins: each piece is a curve from the midpoint before a puff, through it, to the midpoint after.
    for (let i = 1; i < pts.length - 1; i++) {
      const p0 = pts[i - 1];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      if (Math.hypot(p1.x - p0.x, p1.y - p0.y) > L * 0.5) continue;
      const a = Math.min(1, p1.age * 5) * (1 - p1.k) * (1 - p1.k);
      ctx.strokeStyle = `rgba(176,178,190,${(0.72 * a).toFixed(3)})`;
      ctx.lineWidth = 1.2 + p1.age * 5;
      ctx.beginPath();
      ctx.moveTo((p0.x + p1.x) / 2, (p0.y + p1.y) / 2);
      ctx.quadraticCurveTo(p1.x, p1.y, (p1.x + p2.x) / 2, (p1.y + p2.y) / 2);
      ctx.stroke();
    }
    if (sprite) {
      // A soft haze around the ribbon.
      for (const p of pts) {
        const s = p.size * (1 + p.age * 3);
        ctx.globalAlpha = Math.min(1, p.age * 4) * (1 - p.k) * (1 - p.k) * 0.06;
        ctx.drawImage(sprite, p.x - s, p.y - s, s * 2, s * 2);
      }
      ctx.globalAlpha = 1;
    }
  }
  fx.dust = fx.dust.filter((d) => now - d.born < d.life);
  if (sprite && fx.dust.length) {
    for (const d of fx.dust) {
      const age = (now - d.born) / 1000;
      const k = (now - d.born) / d.life;
      // Thrown out, slowed by the air, settling back down.
      const drag = (1 - Math.exp(-age * 5)) / 5;
      const x = d.x + d.vx * drag;
      const y = d.y + d.vy * drag + 30 * age * age;
      const r = d.size * (1 + age * 3);
      ctx.globalAlpha = (1 - k) * (1 - k) * 0.5;
      ctx.drawImage(sprite, x - r, y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
  }
  fx.sparks = fx.sparks.filter((s) => now - s.born < s.life);
  ctx.globalCompositeOperation = "lighter";
  for (const s of fx.sparks) {
    const age = (now - s.born) / 1000;
    const k = (now - s.born) / s.life;
    const x = s.x + s.vx * age + Math.sin(age * 9 + s.born) * 3;
    const y = s.y + s.vy * age + 18 * age * age;
    ctx.fillStyle = `rgba(255,${Math.round(lerp(200, 90, k))},40,${(1 - k) * 0.9})`;
    ctx.beginPath();
    ctx.arc(x, y, lerp(1.3, 0.5, k), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
}
