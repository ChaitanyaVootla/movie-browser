/** The small lights round the plates: thruster glints behind a flying plate, sparks when one snaps on, the halo of the repulsor. */
export interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  r: number;
  hot: boolean;
}
export function addSparks(bits: Spark[], rng: () => number, x: number, y: number, n: number, size: number): void {
  for (let i = 0; i < n && bits.length < 160; i++) {
    const a = rng() * Math.PI * 2;
    const v = size * (20 + 90 * rng() ** 2);
    bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - size * 18, age: 0, life: 0.16 + rng() * 0.36, r: size * (0.22 + rng() * 0.3), hot: rng() < 0.7 });
  }
}
/** A thruster's puff left on the way. */
export function addPuff(bits: Spark[], x: number, y: number, r: number): void {
  if (bits.length < 160) bits.push({ x, y, vx: 0, vy: 0, age: 0, life: 0.2, r, hot: false });
}
export function stepSparks(bits: Spark[], dt: number): void {
  for (let i = bits.length - 1; i >= 0; i--) {
    const b = bits[i];
    b.age += dt;
    b.vy += 420 * dt;
    if (b.vx || b.vy > 420 * dt) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    if (b.age >= b.life) bits.splice(i, 1);
  }
}
let glow: HTMLCanvasElement | null = null;
/** One soft cold light, painted once. */
function glowSprite(): HTMLCanvasElement {
  if (glow) return glow;
  glow = document.createElement("canvas");
  glow.width = glow.height = 96;
  const c = glow.getContext("2d");
  if (!c) return glow;
  const g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
  g.addColorStop(0, "rgba(226,244,255,0.9)");
  g.addColorStop(0.12, "rgba(170,218,255,0.5)");
  g.addColorStop(0.4, "rgba(96,168,232,0.14)");
  g.addColorStop(1, "rgba(60,130,210,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, 96, 96);
  return glow;
}
export function paintSparks(ctx: CanvasRenderingContext2D, bits: Spark[], halo: { x: number; y: number; r: number; k: number }): void {
  const sprite = glowSprite();
  ctx.globalCompositeOperation = "lighter";
  if (halo.k > 0.02) {
    ctx.globalAlpha = Math.min(1, halo.k * 0.62);
    ctx.drawImage(sprite, halo.x - halo.r, halo.y - halo.r, halo.r * 2, halo.r * 2);
  }
  ctx.lineCap = "round";
  for (const b of bits) {
    const k = 1 - b.age / b.life;
    if (!b.vx) {
      ctx.globalAlpha = k;
      ctx.drawImage(sprite, b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
      continue;
    }
    ctx.globalAlpha = k;
    ctx.strokeStyle = b.hot ? "rgb(255,206,138)" : "rgb(206,232,255)";
    ctx.lineWidth = b.r;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - b.vx * 0.022, b.y - b.vy * 0.022);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}
