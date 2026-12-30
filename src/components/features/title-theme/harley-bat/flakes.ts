/** Flakes of paint knocked off the letter: pink, blue, and the white of the letter itself. */
export interface Flake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  shape: readonly number[];
  color: string;
  turn: number;
  spin: number;
  flip: number;
  floor: number;
  lying: boolean;
  age: number;
}
/** Seconds a flake lies there before it is gone. */
export const LIES = 4.2;
const COLORS = ["rgb(228,52,122)", "rgb(196,34,98)", "rgb(48,132,206)", "rgb(30,98,172)", "rgb(214,208,204)", "rgb(240,96,150)"];

const flake = (rng: () => number, x: number, y: number, unit: number, floor: number): Flake => ({
  x,
  y,
  vx: 0,
  vy: 0,
  size: unit * (0.006 + rng() ** 2.6 * 0.022),
  shape: Array.from({ length: 7 }, () => 0.42 + rng() * 0.8),
  color: COLORS[Math.floor(rng() * COLORS.length)],
  turn: rng() * 6.3,
  spin: 0,
  flip: rng() * 6.3,
  floor,
  lying: false,
  age: 0,
});

/** The few that lie round the knob from the last time. `unit` = the bat's length in px. */
export function scatter(rng: () => number, x: number, floor: number, unit: number, n: number): Flake[] {
  return Array.from({ length: n }, () => {
    const u = rng() + rng() - 1;
    const f = flake(rng, x + u * unit * 0.34, 0, unit, 0);
    f.y = f.floor = floor + (rng() - 0.35) * unit * 0.022;
    f.lying = true;
    f.age = -Infinity;
    return f;
  });
}
export function burst(rng: () => number, x: number, y: number, floor: number, unit: number, n: number): Flake[] {
  return Array.from({ length: n }, () => {
    const f = flake(rng, x + (rng() - 0.5) * unit * 0.05, y + (rng() - 0.3) * unit * 0.12, unit, floor + (rng() - 0.35) * unit * 0.03);
    const angle = -Math.PI / 2 + (rng() - 0.36) * 2.7;
    const speed = unit * (0.7 + rng() ** 1.6 * 3.1);
    f.vx = Math.cos(angle) * speed;
    f.vy = Math.sin(angle) * speed;
    f.spin = (rng() - 0.5) * 26;
    return f;
  });
}
/** `paint` while one flies or fades; `busy` also while some only lie there and wait to fade. */
export function stepFlakes(flakes: Flake[], dt: number, unit: number): { paint: boolean; busy: boolean } {
  let busy = false;
  let paint = false;
  for (let i = flakes.length - 1; i >= 0; i--) {
    const f = flakes[i];
    f.age += dt;
    if (f.lying) {
      if (f.age > LIES - 1) paint = true;
      if (f.age > LIES) flakes.splice(i, 1);
      else busy ||= f.age > 0;
      continue;
    }
    busy = paint = true;
    const drag = Math.exp(-dt * 1.7); // light and flat: the air catches them
    f.vx *= drag;
    f.vy = f.vy * drag + unit * 7.4 * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.turn += f.spin * 0.4 * dt;
    f.flip += f.spin * dt;
    if (f.y > f.floor && f.vy > 0) {
      f.y = f.floor;
      if (f.vy > unit * 1.2) {
        f.vy *= -0.24;
        f.vx *= 0.5;
        f.spin *= 0.5;
      } else Object.assign(f, { lying: true, age: 0.001 });
    }
  }
  return { paint, busy };
}
export function paintFlakes(c: CanvasRenderingContext2D, flakes: readonly Flake[]): void {
  for (const f of flakes) {
    const face = f.lying ? 0.34 : Math.cos(f.flip); // seen edge on, then flat; on the floor from the side
    c.globalAlpha = f.lying ? Math.min(1, Math.max(0, LIES - f.age)) * 0.9 : 1;
    c.save();
    c.translate(f.x, f.y);
    if (f.lying) c.scale(1, 0.34);
    c.rotate(f.turn);
    if (!f.lying) c.scale(1, Math.abs(face) * 0.92 + 0.08);
    c.beginPath();
    f.shape.forEach((r, i) => c[i ? "lineTo" : "moveTo"](Math.cos(i * 0.8976) * r * f.size, Math.sin(i * 0.8976) * r * f.size));
    c.closePath();
    c.fillStyle = f.color;
    c.fill();
    if (face < 0 || f.lying) {
      c.fillStyle = f.lying ? "rgba(6,4,12,0.28)" : "rgba(6,4,12,0.42)"; // its dull back
      c.fill();
    }
    c.restore();
  }
  c.globalAlpha = 1;
}
