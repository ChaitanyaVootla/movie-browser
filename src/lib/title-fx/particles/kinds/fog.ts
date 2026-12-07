/**
 * Fog: the hero of the stage. Big, layered banks roll through the blank
 * space around the title (on desktop the left ~70%, fading onto the picture
 * through the stage mask; on phones the band under the image), kept LOW: a
 * ground bank under the title, not a veil over it.
 *
 * Each bank is a lit, chunky noise cloud that slowly morphs by cross-fading
 * into a second shape, breathes and bobs; four planes in the bottom half of
 * the band, nearer = lower, larger, faster. A
 * smooth bed sits under them so it reads as volume. When the hero scrolls
 * out the fog parts around the title, drifts off sideways and thins;
 * scrolling back closes
 * it again. With rain on the same stage it darkens into a storm.
 */

import { cloudTexture, lazy, makeCanvas } from "../sprites";
import type { Env, KindSpec } from "../types";
import { drawRot, master, mix, rand, rgba, smooth } from "../util";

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

// Low and flat (owner, Dec 7 2026: "shorten the height of the fog"): every
// plane lives in the bottom half of the band, as a ground bank under the title
// rather than a veil over it.
const PLANES: Plane[] = [
  { count: 2, y0: 0.52, y1: 0.62, width: 0.42, aspect: 0.26, speed: 4, alpha: 0.12 },
  { count: 4, y0: 0.62, y1: 0.74, width: 0.46, aspect: 0.28, speed: 6, alpha: 0.2 },
  { count: 4, y0: 0.72, y1: 0.86, width: 0.54, aspect: 0.3, speed: 10, alpha: 0.27 },
  { count: 4, y0: 0.84, y1: 1.0, width: 0.64, aspect: 0.32, speed: 16, alpha: 0.34 },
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
  density: 0,
  min: 0,
  max: 0,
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
    return {
      before(g, env) {
        const { w, h, t } = env;
        const e = env.exit;
        const top = env.bandTop;
        const band = h - top;
        const titleX = env.zone === "stage" && env.desktop ? w * 0.28 : w * 0.5;
        g.globalAlpha = Math.min(1, (0.85 + 0.15 * Math.sin(t * 0.08)) * master.alpha * master.feature * (1 - 0.5 * e));
        g.drawImage(bed, 0, top + band * 0.62 + env.lag * 0.3 + e * 40, w, band * 0.38 + 80);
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
          const base = pl.alpha * ends * (0.85 + 0.15 * Math.sin(t * 0.13 + bk.phase)) * (1 - 0.4 * e) * master.feature;
          const bh = bw * pl.aspect;
          drawRot(g, env.dpr, tex[bk.a].get(), cx, cy, bw * sx, bh, tilt, base * (1 - m));
          drawRot(g, env.dpr, tex[bk.b].get(), cx, cy, bw / sx, bh, -tilt, base * m);
        }
      },
      // No wisp particles: the owner saw them as small leaves spinning in the
      // fog (Dec 7 2026). The banks alone carry the fog. The kind keeps an
      // empty particle list (min/max 0).
      spawn() {},
      step() {
        return false;
      },
      draw() {},
    };
  },
};
