/** The thread of smoke a wick gives off when its flame has gone out: points let go one after the other, carried by the air. Pure. */
export interface Puff {
  x: number;
  y: number;
  vx: number;
  age: number;
  /** Its own small turn. */
  turn: number;
}
export interface Smoke {
  lamp: number;
  puffs: Puff[];
  /** Seconds it still comes. */
  left: number;
  owed: number;
  scale: number;
}
export const SMOKE_LIFE = 2.6;
export const MOST_PUFFS = 46;
export const MOST_SMOKES = 9;
const EVERY = 0.055;

export function stepSmoke(s: Smoke, wick: { x: number; y: number } | null, wind: (x: number) => number, dt: number, time: number): boolean {
  s.left -= dt;
  s.owed += dt;
  while (s.owed > EVERY) {
    s.owed -= EVERY;
    if (s.left > 0 && wick && s.puffs.length < MOST_PUFFS) s.puffs.unshift({ x: wick.x, y: wick.y, vx: 0, age: s.owed, turn: time });
  }
  for (const p of s.puffs) {
    p.age += dt;
    const k = s.scale;
    // It rises straight, then begins to swing and roll up.
    const swing = Math.min(1, p.age * 0.8) * 34 * k;
    const want = wind(p.x) * 150 * k + swing * Math.sin(p.turn * 5.2 - p.age * 2.4) + swing * 0.6 * Math.sin(p.turn * 9.7 + p.age * 3.9);
    p.vx += (want - p.vx) * (1 - Math.exp(-dt * 4));
    p.x += p.vx * dt;
    p.y -= (62 - 13 * p.age) * k * dt;
  }
  while (s.puffs.length && s.puffs[s.puffs.length - 1].age > SMOKE_LIFE) s.puffs.pop();
  return s.left > 0 || s.puffs.length > 1;
}

/** Its sheet as one strip of triangles (x, y, across, strength), after what is already in `out`. Returns the vertices used. */
export function writeSmoke(s: Smoke, out: Float32Array, from: number, strength: number): number {
  const n = s.puffs.length;
  if (n < 3) return 0;
  let v = from;
  const put = (x: number, y: number, side: number, a: number) => {
    out.set([x, y, side, a], v * 4);
    v++;
  };
  for (let i = 0; i < n; i++) {
    const p = s.puffs[i];
    const [b, c] = [s.puffs[Math.max(0, i - 1)], s.puffs[Math.min(n - 1, i + 1)]];
    const [tx, ty] = [c.x - b.x, c.y - b.y];
    const d = Math.hypot(tx, ty) || 1;
    const t = p.age / SMOKE_LIFE;
    const wide = (2 + 17 * t ** 1.2) * s.scale + 0.7;
    const a = strength * Math.min(1, (i + 1) / 3) * (1 - t) ** 1.5 * (s.left > 0 ? 1 : Math.min(1, i / 5));
    const [nx, ny] = [(-ty / d) * wide, (tx / d) * wide];
    if (i === 0) put(p.x - nx, p.y - ny, -1, 0);
    put(p.x - nx, p.y - ny, -1, a);
    put(p.x + nx, p.y + ny, 1, a);
    if (i === n - 1) put(p.x + nx, p.y + ny, 1, 0);
  }
  return v - from;
}
