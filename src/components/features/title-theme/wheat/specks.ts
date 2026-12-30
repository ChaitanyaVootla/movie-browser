/** Chaff, loose grains and dust that leave the ears. Pure. Picture pixels, seconds. */
import { between, type Rng } from "../kit";
import { DOT, MAX_SPECKS } from "./stages";
import { windAt, type Sheet } from "./wind";

export interface Speck {
  kind: "chaff" | "grain" | "dust";
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  turn: number;
  spin: number;
  age: number;
  life: number;
  light: number;
}

/** `n` things shaken loose around a spot; `vx`, `vy` is the push they get. */
export function shed(list: Speck[], rng: Rng, x: number, y: number, ear: number, vx: number, vy: number, n: number): void {
  for (let i = 0; i < n && list.length < MAX_SPECKS; i++) {
    const u = rng();
    const kind = u < 0.62 ? "chaff" : u < 0.8 ? "grain" : "dust";
    const k = ear / 40;
    list.push({
      kind,
      x: x + between(rng, -0.6, 0.6) * ear,
      y: y + between(rng, -0.5, 0.4) * ear,
      vx: vx * between(rng, 0.3, 1) + between(rng, -30, 30) * k,
      vy: vy * between(rng, 0.3, 1) - (kind === "grain" ? between(rng, 40, 150) : between(rng, 10, 70)) * k,
      size: kind === "dust" ? ear * between(rng, 0.5, 1.2) : kind === "grain" ? between(rng, 1.3, 2.1) * Math.max(0.8, k) : between(rng, 1.4, 3.3) * Math.max(0.7, k),
      turn: rng() * 6.3,
      spin: between(rng, -7, 7),
      age: 0,
      life: kind === "grain" ? between(rng, 0.5, 0.9) : between(rng, 1.3, 3),
      light: rng(),
    });
  }
}

export function stepSpecks(list: Speck[], dt: number, sheet: Sheet): void {
  for (const s of list) {
    s.age += dt;
    // A grain falls; chaff is carried and rocks as it sinks; dust hangs.
    const air = windAt(sheet, s.x, s.y) * 420;
    const grip = s.kind === "grain" ? 0.5 : s.kind === "chaff" ? 2.6 : 1.7;
    const fall = s.kind === "grain" ? 620 : s.kind === "chaff" ? 58 : 6;
    s.vx += (air - s.vx) * (1 - Math.exp(-dt * grip));
    s.vy += (s.kind === "grain" ? fall * dt : (fall + 22 * Math.sin(s.age * 5 + s.light * 6) - Math.abs(air) * 0.14 - s.vy) * (1 - Math.exp(-dt * grip)));
    s.x += (s.vx + (s.kind === "chaff" ? 26 * Math.sin(s.age * 4.1 + s.light * 9) : 0)) * dt;
    s.y += s.vy * dt;
    s.turn += s.spin * dt;
    if (s.kind === "dust") s.size += s.size * 0.5 * dt;
  }
  for (let i = list.length - 1; i >= 0; i--) if (list[i].age >= list[i].life) list.splice(i, 1);
}

export function writeSpecks(list: readonly Speck[], out: Float32Array): number {
  const n = Math.min(MAX_SPECKS, list.length);
  for (let i = 0; i < n; i++) {
    const s = list[i];
    const t = s.age / s.life;
    const seen = Math.min(1, s.age * 9) * (1 - t * t);
    // Chaff turns over as it falls: broad, then thin.
    const flat = s.kind === "grain" ? 0.55 : 0.24 + 0.5 * Math.abs(Math.sin(s.turn * 0.8 + s.light * 3));
    out.set([s.x, s.y, s.size, seen * (s.kind === "dust" ? 0.16 : 0.85), s.turn, s.light, flat, s.kind === "dust" ? 0.6 + 0.39 * s.light : 0], i * DOT);
  }
  return n;
}
