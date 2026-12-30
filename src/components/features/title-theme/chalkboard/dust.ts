/** Chalk dust: crumbs that fall from the tip, puffs that hang after the eraser. */
export interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  age: number;
  life: number;
  puff: boolean;
}
export function crumb(all: Mote[], rng: () => number, x: number, y: number, u: number): void {
  if (all.length > 110) return;
  all.push({ x, y, vx: (rng() - 0.5) * 16 * u, vy: 10 * u * rng(), r: u * (0.35 + 0.5 * rng()), age: 0, life: 0.7 + 0.5 * rng(), puff: false });
}
export function puff(all: Mote[], rng: () => number, x: number, y: number, vx: number, u: number): void {
  if (all.length > 110) return;
  all.push({ x, y, vx: vx * 0.14 + (rng() - 0.5) * 26 * u, vy: (rng() - 0.35) * 26 * u, r: u * (7 + 13 * rng()), age: 0, life: 1 + 1.2 * rng(), puff: true });
}
/** `ledge` = the height where crumbs land. */
export function stepDust(all: Mote[], dt: number, gravity: number, ledge: number): void {
  for (let i = all.length - 1; i >= 0; i--) {
    const m = all[i];
    m.age += dt;
    if (m.age >= m.life || (!m.puff && m.y > ledge)) {
      all.splice(i, 1);
      continue;
    }
    if (m.puff) {
      m.vx *= Math.exp(-dt * 2.4);
      m.vy += (gravity * 0.02 - m.vy) * Math.min(1, dt * 1.4);
    } else m.vy += gravity * dt;
    m.x += m.vx * dt;
    m.y += m.vy * dt;
  }
}
let sprite: HTMLCanvasElement | null = null;
function cloud(): HTMLCanvasElement {
  if (sprite) return sprite;
  sprite = document.createElement("canvas");
  sprite.width = sprite.height = 64;
  const c = sprite.getContext("2d");
  if (!c) return sprite;
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(246,248,242,0.5)");
  g.addColorStop(0.45, "rgba(246,248,242,0.2)");
  g.addColorStop(1, "rgba(246,248,242,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  return sprite;
}
export function paintDust(c: CanvasRenderingContext2D, all: Mote[]): void {
  c.fillStyle = "rgb(250,250,244)";
  for (const m of all) {
    const k = m.age / m.life;
    if (m.puff) {
      const r = m.r * (0.7 + 1.1 * k);
      c.globalAlpha = 0.42 * Math.min(1, m.age * 9) * (1 - k) ** 1.4;
      c.drawImage(cloud(), m.x - r, m.y - r, 2 * r, 2 * r);
    } else {
      c.globalAlpha = 0.85 * (1 - k * k);
      c.fillRect(m.x - m.r, m.y - m.r, 2 * m.r, 2 * m.r);
    }
  }
  c.globalAlpha = 1;
}
