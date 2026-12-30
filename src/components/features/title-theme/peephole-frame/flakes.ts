/** What a knock shakes loose: dust from the scrollwork and chips of old paint. */
export interface Flake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  turn: number;
  spin: number;
  age: number;
  life: number;
  tone: string;
}
const TONES = ["#e2ad2c", "#cfc3a8", "#8a78bc", "#d8d0c4"] as const;
/** From along the frame's top and bottom boards; sizes in px of a frame `h` high round 0,0. */
export function shed(all: Flake[], rng: () => number, h: number, n: number): void {
  for (let i = 0; i < n && all.length < 90; i++) {
    const top = rng() < 0.6;
    all.push({
      x: (rng() - 0.5) * h * 0.8,
      y: h * (top ? -0.34 - 0.12 * rng() : 0.4 + 0.08 * rng()),
      vx: (rng() - 0.5) * h * 0.35,
      vy: h * (rng() * 0.25 - 0.1),
      r: h * (0.0022 + 0.0058 * rng() ** 2),
      turn: rng() * 6,
      spin: (rng() - 0.5) * 18,
      age: 0,
      life: 0.7 + 0.7 * rng(),
      tone: TONES[(rng() * TONES.length) | 0],
    });
  }
}
export function stepFlakes(all: Flake[], dt: number, h: number): void {
  for (let i = all.length - 1; i >= 0; i--) {
    const f = all[i];
    f.age += dt;
    if (f.age >= f.life) {
      all.splice(i, 1);
      continue;
    }
    // Light things reach their falling speed at once and rock on the air.
    f.vy += (h * 0.75 - f.vy) * Math.min(1, dt * 4);
    f.vx += Math.sin(f.age * 9 + f.turn) * h * 0.6 * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.turn += f.spin * dt;
  }
}
export function paintFlakes(c: CanvasRenderingContext2D, all: Flake[]): void {
  for (const f of all) {
    c.globalAlpha = 0.9 * Math.min(1, (f.life - f.age) * 4);
    c.fillStyle = f.tone;
    const w = f.r * (0.4 + Math.abs(Math.cos(f.turn)));
    c.fillRect(f.x - w, f.y - f.r * 0.6, w * 2, f.r * 1.2);
  }
  c.globalAlpha = 1;
}
