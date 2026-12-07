/**
 * Fog: the hero of the stage. Big, layered banks roll through the blank
 * space around the title (on desktop the left ~70%, fading onto the picture
 * through the stage mask; on phones the band under the image), with wisps
 * that curl along their edges.
 *
 * Each bank is a lit, chunky noise cloud that slowly morphs by cross-fading
 * into a second shape, breathes and bobs; four planes from a faint high
 * veil to dense banks on the ground, nearer = lower, larger, faster. A
 * smooth bed sits under them so it reads as volume. When the hero scrolls
 * out the fog parts around the title, drifts off sideways and thins (the
 * engine's "part" exit moves the wisps the same way); scrolling back closes
 * it again. With rain on the same stage it darkens into a storm.
 */

import { createNoise, curl } from "../noise";
import { cloudTexture, lazy, makeCanvas } from "../sprites";
import type { Env, KindSpec } from "../types";
import { drawRot, lifeFade, master, mix, rand, rgba, smooth, zoneX, zoneY } from "../util";

interface Plane {
  count: number;
  /** Vertical band, as shares of the zone's band. */
  y0: number;
  y1: number;
  /** Bank width as a share of the canvas width (desktop). */
  width: number;
  aspect: number;
  /** Drift, px/s. */
  speed: number;
  alpha: number;
}

const PLANES: Plane[] = [
  { count: 2, y0: 0.1, y1: 0.3, width: 0.42, aspect: 0.36, speed: 4, alpha: 0.13 },
  { count: 4, y0: 0.32, y1: 0.52, width: 0.42, aspect: 0.4, speed: 6, alpha: 0.2 },
  { count: 4, y0: 0.52, y1: 0.74, width: 0.52, aspect: 0.42, speed: 10, alpha: 0.27 },
  { count: 4, y0: 0.74, y1: 0.98, width: 0.64, aspect: 0.44, speed: 16, alpha: 0.34 },
];

interface Bank {
  plane: number;
  x: number;
  y: number;
  a: number;
  b: number;
  phase: number;
}

/** Where the zone's fog lives horizontally: [left, right] in px. */
function region(env: Env, bw: number): [number, number] {
  if (env.zone === "stage" && env.desktop) return [-env.w * 0.35, env.w * 0.78];
  return [-bw * 0.5, env.w + bw * 0.5];
}

export const fog: KindSpec = {
  blend: "normal",
  res: 0.5,
  fps: 30,
  density: 2,
  min: 8,
  max: 16,
  scroll: "lag",
  exit: "part",
  pairDensity: 1,
  create(c, env0) {
    const storm = env0.companion === "rain";
    let col = mix([186, 192, 206], c.secondary, 0.18);
    if (storm) col = mix(col, [112, 122, 142], 0.38);
    const shade = mix(col, [70, 76, 92], storm ? 0.6 : 0.5);
    const tex = [3, 17, 29, 43, 59, 71].map((seed) =>
      lazy(() =>
        cloudTexture({ w: 208, h: 84, color: col, shade, seed, scale: 1.8, stretch: 1.4, threshold: 0.3, softness: 0.42, warp: 0.35, light: 0.65, bank: true, octaves: 4 })
      )
    );
    const wisps = [61, 67, 83].map((seed) =>
      lazy(() => cloudTexture({ w: 144, h: 56, color: col, shade, seed, scale: 1.8, stretch: 1.8, threshold: 0.22, softness: 0.55, warp: 0.6, light: 0.45, octaves: 3 }))
    );
    const banks: Bank[] = [];
    PLANES.forEach((pl, plane) => {
      for (let i = 0; i < pl.count; i++) {
        banks.push({
          plane,
          x: (i + rand(0.1, 0.9)) / pl.count,
          y: rand(pl.y0, pl.y1),
          a: (plane * 2 + i) % tex.length,
          b: (plane * 2 + i + 3) % tex.length,
          phase: rand(0, 6.3),
        });
      }
    });
    // The bed: a smooth layer the chunky banks sit on.
    const bed = makeCanvas(4, 64, (g) => {
      const grad = g.createLinearGradient(0, 0, 0, 64);
      grad.addColorStop(0, rgba(col, 0));
      grad.addColorStop(0.55, rgba(col, 0.1));
      grad.addColorStop(1, rgba(col, storm ? 0.3 : 0.24));
      g.fillStyle = grad;
      g.fillRect(0, 0, 4, 64);
    });
    const n = createNoise(89);
    return {
      before(g, env) {
        const { w, h, t } = env;
        const e = env.exit;
        const top = env.bandTop;
        const band = h - top;
        const titleX = env.zone === "stage" && env.desktop ? w * 0.28 : w * 0.5;
        g.globalAlpha = (0.85 + 0.15 * Math.sin(t * 0.08)) * master.alpha * (1 - 0.5 * e);
        g.drawImage(bed, 0, top + band * 0.45 + env.lag * 0.3 + e * 40, w, band * 0.55 + 80);
        for (const bk of banks) {
          const pl = PLANES[bk.plane];
          const bw = w * pl.width * (env.desktop ? 1 : 2.3);
          const [left, right] = region(env, bw);
          const span = right - left;
          bk.x += (pl.speed * env.dt) / span;
          if (bk.x > 1) {
            bk.x -= 1;
            bk.y = rand(pl.y0, pl.y1);
          }
          let cx = left + bk.x * span;
          // fade in and out at the ends of the loop, never a pop
          const ends = smooth(left, left + w * 0.22, cx) * (1 - smooth(right - w * 0.22, right, cx));
          // the exit: part around the title and drift out sideways
          const dir = cx < titleX ? -1 : 1;
          cx += dir * Math.pow(e, 1.2) * w * (0.28 + 0.1 * bk.plane);
          const cy = top + band * bk.y + Math.sin(t * 0.09 + bk.phase) * 8 + env.lag * (0.2 + 0.22 * bk.plane) - e * 25;
          const m = 0.5 + 0.5 * Math.sin(t * 0.045 + bk.phase);
          const sx = 1 + 0.05 * Math.sin(t * 0.06 + bk.phase * 2);
          const tilt = 0.03 * Math.sin(t * 0.05 + bk.phase);
          const base = pl.alpha * ends * (0.85 + 0.15 * Math.sin(t * 0.13 + bk.phase)) * (1 - 0.4 * e);
          const bh = bw * pl.aspect;
          drawRot(g, env.dpr, tex[bk.a].get(), cx, cy, bw * sx, bh, tilt, base * (1 - m));
          drawRot(g, env.dpr, tex[bk.b].get(), cx, cy, bw / sx, bh, -tilt, base * m);
        }
      },
      // Wisps: torn edges that curl on a slow flow, rolling with the banks.
      spawn(p, env, initial) {
        p.x = initial ? zoneX(env, 150, 0.7) : -rand(120, 260);
        p.y = zoneY(env, 0.25, 0.98);
        p.size = rand(160, 300) * (env.desktop ? 1 : 0.6);
        p.vx = rand(8, 20) * (0.6 + 0.6 * p.z);
        p.life = rand(12, 20);
        p.age = initial ? rand(0, p.life * 0.7) : 0;
        p.sprite = Math.floor(Math.random() * wisps.length);
        p.rot = rand(-0.2, 0.2);
        p.phase = rand(0, 100);
      },
      step(p, env) {
        const f = curl(n, p.x * 0.0028 + p.phase, p.y * 0.0028, env.t * 0.05);
        p.age += env.dt;
        p.x += (p.vx + f.x * 14) * env.dt;
        p.y += f.y * 8 * env.dt;
        p.rot += f.x * 0.22 * env.dt;
        const right = env.zone === "stage" && env.desktop ? env.w * 0.8 : env.w + 300;
        return p.age < p.life && p.x < right;
      },
      draw(g, p, env) {
        drawRot(g, env.dpr, wisps[p.sprite].get(), p.x, p.y + env.lag * 0.6, p.size, p.size * 0.36, p.rot, 0.2 * lifeFade(p, 0.25));
      },
    };
  },
};
