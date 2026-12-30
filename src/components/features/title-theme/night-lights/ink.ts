/** The evening as numbers for the shaders. */
import { glowOf } from "./flame";
import { radiusOf } from "./lamps";
import type { Lake } from "./lake";
import { MOST_LIGHTS } from "./letters.glsl";
import { flameAt, type Play } from "./play";

export const LAMP_FLOATS = 16;
export const DOT_FLOATS = 8;
export const MOST_DRAWN = 72;
export const MOST_DOTS = 160;

/** Far ones first. Returns how many, and how many of them are too small for the fine mesh. */
export function writeLamps(p: Play, out: Float32Array): { count: number; small: number } {
  const l = p.lake;
  const all = p.lamps.slice().sort((a, b) => a.w - b.w).slice(-MOST_DRAWN);
  const lit = all.filter((a) => a.w > 0.2 && glowOf(a.flame) > 0.03);
  let small = 0;
  all.forEach((a, i) => {
    let [nx, nz, sum] = [0, 0, 0];
    const r = radiusOf(l, a);
    if (r < 12) small = i + 1;
    else
      for (const b of lit) {
        if (a === b) continue;
        const dx = (b.x - a.x) / r;
        const dz = (-l.focal * Math.log(b.w / a.w)) / r;
        const d2 = dx * dx + dz * dz;
        if (d2 > 60) continue;
        const k = (glowOf(b.flame) * 2.4) / (1.2 + d2);
        nx += (dx / Math.sqrt(d2 + 0.01)) * k;
        nz += (dz / Math.sqrt(d2 + 0.01)) * k;
        sum += k;
      }
    const n = Math.hypot(nx, nz) || 1;
    out.set([
      a.x, a.w, a.h, l.unit * a.size,
      a.yaw, a.roll.x, a.pitch.x, a.kind,
      glowOf(a.flame), a.flame.lean.x, Math.max(0.05, a.flame.tall.x), a.dim,
      nx / n, nz / n, Math.min(1.4, sum) * a.dim, a.flame.ember,
    ], i * LAMP_FLOATS);
  });
  return { count: all.length, small };
}

export function writeDots(p: Play, out: Float32Array): number {
  let n = 0;
  for (const d of p.drops) {
    if (d.age < 0 || n >= MOST_DOTS) continue;
    const o = n++ * DOT_FLOATS;
    if (d.kind === "spark") {
      const k = 1 - d.age / d.life;
      out.set([d.x, d.y, d.size * 3, d.size * 3, 1 * k, 0.6 * k, 0.24 * k, -1], o);
      continue;
    }
    const long = 1 + Math.min(1.1, Math.hypot(d.vx, d.vy) / 900);
    const wax = d.kind === "wax";
    out.set([d.x, d.y, d.size, d.size * long, ...(wax ? [0.98, 0.62, 0.22, 0.95] : [0.3, 0.38, 0.46, 0.75])], o);
  }
  return n;
}

/** The lamps that light the letters most: place in the title's box, how far before it, how bright. */
export function writeLights(p: Play, l: Lake, out: Float32Array): void {
  out.fill(0);
  const ink = l.ink;
  if (!ink) return;
  const found = p.lamps
    .map((a) => {
      const g = glowOf(a.flame);
      if (g < 0.02) return null;
      const f = flameAt(p, a, 0.55);
      const [dx, dy] = [Math.max(ink.left - f.x, 0, f.x - ink.left - ink.width), Math.max(ink.top - f.y, 0, f.y - ink.top - ink.height)];
      const size = Math.min(1.25, a.w) * g;
      return { f, size, near: size / (1 + (dx * dx + dy * dy) / 16000), z: 24 + 46 * Math.min(1.2, a.w) };
    })
    .filter((v) => v !== null)
    .sort((a, b) => b.near - a.near)
    .slice(0, MOST_LIGHTS);
  found.forEach((v, i) => out.set([v.f.x - ink.left, v.f.y - ink.top, v.z, v.size * 1.5], i * 4));
}
