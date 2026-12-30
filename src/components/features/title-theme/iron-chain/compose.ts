/** Turns the state of the iron and the letters into what the renderer draws. Pure. */
import { clamp, smoothstep } from "../kit";
import type { Body } from "./bodies";
import { carried } from "./bodies";
import type { Iron } from "./iron";
import type { Layout } from "./layout";
import type { LogoLetters } from "./letters";
import { IRON_FLOATS, LETTER_FLOATS, type Batch, type Kind } from "./renderer";
import type { Rope } from "./rope";
import { crestZ, type V } from "./view";

export const batch = (floats: number, room: number): Batch => ({ data: new Float32Array(floats * room), count: 0 });
export const ironBatches = (): Record<Kind, Batch> => ({ link: batch(IRON_FLOATS, 120), shackle: batch(IRON_FLOATS, 4), stake: batch(IRON_FLOATS, 1) });

const put = (b: Batch, at: V, along: V, face: V, seed: number, open: number, snow: number, heat: number, size: number, grass: number, shown: number) => {
  if ((b.count + 1) * IRON_FLOATS > b.data.length) return;
  const d = b.data;
  let o = b.count++ * IRON_FLOATS;
  d[o++] = at.x;
  d[o++] = at.y;
  d[o++] = at.z;
  d[o++] = along.x;
  d[o++] = along.y;
  d[o++] = along.z;
  d[o++] = face.x;
  d[o++] = face.y;
  d[o++] = face.z;
  d[o++] = seed;
  d[o++] = open;
  d[o++] = snow;
  d[o++] = heat;
  d[o++] = size;
  d[o++] = grass;
  d[o] = shown;
};

export function writeIron(out: Record<Kind, Batch>, l: Layout, iron: Iron, stakeSnow: number): void {
  out.link.count = out.shackle.count = out.stake.count = 0;
  const back = crestZ(l.view);
  const deep = l.view.still[3];
  // On the crest the photograph's own blades stand in front; nearer to us there are none.
  const grass = (z: number) => 1 - smoothstep(back + 0.05 * deep, back + 0.16 * deep, z);
  const rope = (r: Rope) =>
    r.pieces.forEach((p, i) => {
      const [a, b] = [r.nodes[i], r.nodes[i + 1]];
      const [dx, dy, dz] = [b.x - a.x, b.y - a.y, b.z - a.z];
      const d = Math.hypot(dx, dy, dz) || 1;
      const along = { x: dx / d, y: dy / d, z: dz / d };
      const face = { x: p.nx, y: p.ny, z: p.nz };
      const sunk = (1 - r.shown) * l.link * 0.5;
      const mid = p.shackle ? { x: a.x, y: a.y + sunk, z: a.z } : { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + sunk, z: (a.z + b.z) / 2 };
      const shown = r.shown * (r === iron.chain ? 1 : 1 - smoothstep(l.view.eye[2] * 0.62, l.view.eye[2] * 0.86, mid.z));
      // + 2: tufts may hide its foot.
      const tufts = r.loose && !r.lens && (a.clear || b.clear) ? 2 : 0;
      put(p.shackle ? out.shackle : out.link, mid, along, face, p.seed, p.open, p.snow, p.heat, p.shackle ? l.shackle : l.link, grass(mid.z) + tufts, shown);
    });
  if (iron.chain) rope(iron.chain);
  iron.loose.forEach(rope);
  if (l.hold === "sky") return;
  const [a, b] = [iron.lean[0].x, iron.lean[1].x];
  const u = l.stakeUp;
  const up = { x: u.x * Math.cos(a) - u.y * Math.sin(a), y: (u.x * Math.sin(a) + u.y * Math.cos(a)) * Math.cos(b), z: Math.sin(b) };
  const f = l.stakeFace;
  const dot = f.x * up.x + f.y * up.y + f.z * up.z;
  const g = { x: f.x - up.x * dot, y: f.y - up.y * dot, z: f.z - up.z * dot };
  const m = Math.hypot(g.x, g.y, g.z) || 1;
  put(out.stake, l.foot, up, { x: g.x / m, y: g.y / m, z: g.z / m }, 0.37, 0, stakeSnow, 0, l.stake, 1, 1);
}

export function writeLetters(out: Batch, bodies: readonly Body[], logo: LogoLetters, thick: number): void {
  out.count = 0;
  for (const b of bodies) {
    const { rect, box } = b.rest;
    // A little more than the letter: its soft edge.
    const pad = 3;
    const [kx, ky] = [rect.width / Math.max(1, box.x1 - box.x0), rect.height / Math.max(1, box.y1 - box.y0)];
    const [x0, y0] = [Math.max(0, box.x0 - pad), Math.max(0, box.y0 - pad)];
    const [x1, y1] = [Math.min(logo.w, box.x1 + pad), Math.min(logo.h, box.y1 + pad)];
    if ((out.count + 1) * LETTER_FLOATS > out.data.length) return;
    const o = carried(b, { x: rect.left + (x0 - box.x0) * kx, y: rect.top + (y0 - box.y0) * ky, z: 0 });
    // Its two edges, turned as `carried` turns every point.
    const [cz, sz, cy, sy, cx, sx] = [Math.cos(b.rz.x), Math.sin(b.rz.x), Math.cos(b.ry.x), Math.sin(b.ry.x), Math.cos(b.rx.x), Math.sin(b.rx.x)];
    const [w, h] = [(x1 - x0) * kx, (y1 - y0) * ky];
    out.data.set(
      [o.x, o.y, o.z, w * cy * cz, w * cy * sz, -w * sy, h * (sx * sy * cz - cx * sz), h * (sx * sy * sz + cx * cz), h * sx * cy, x0 / logo.w, y0 / logo.h, (x1 - x0) / logo.w, (y1 - y0) / logo.h, box.who, clamp(thick, 0, 3)],
      out.count * LETTER_FLOATS
    );
    out.count++;
  }
}
