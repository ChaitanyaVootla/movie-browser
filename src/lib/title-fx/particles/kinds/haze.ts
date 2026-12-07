/**
 * Layered haze: many small, faint noise sheets at three scales (big and
 * slow, medium, small and fast), like octaves of one noise field. Each is
 * barely there; together they read as moving air, never as one blob. They
 * wrap around horizontally inside the kind's zone (stage kinds: the space
 * around the title on desktop; the stage mask fades them onto the picture).
 */

import type { Lazy } from "../sprites";
import type { Env } from "../types";
import { drawRot, master, rand, smooth } from "../util";

export interface HazeLayer {
  count: number;
  /** Sheet width as a share of the canvas width. */
  width: number;
  /** Height / width of a sheet. */
  aspect: number;
  /** Drift in px/s at full wind. */
  speed: number;
  alpha: number;
  /** Vertical band, as shares of the art height. */
  yMin: number;
  yMax: number;
}

interface Sheet {
  tex: number;
  x: number;
  y: number;
  phase: number;
  layer: HazeLayer;
}

export function hazeField(textures: Lazy[], layers: HazeLayer[]) {
  const sheets: Sheet[] = [];
  let k = 0;
  for (const layer of layers) {
    for (let i = 0; i < layer.count; i++) {
      sheets.push({
        tex: k++ % textures.length,
        x: (i + rand(0.1, 0.9)) / layer.count,
        y: rand(layer.yMin, layer.yMax),
        phase: rand(0, 6.3),
        layer,
      });
    }
  }
  return {
    /** `wind` scales the drift, `strength` the opacity; `dy` offsets every sheet (scroll lag). */
    draw(g: CanvasRenderingContext2D, env: Env, wind: number, strength: number, dy = 0) {
      const { w, t } = env;
      const right = env.zone === "stage" && env.desktop ? w * 0.68 : w;
      const top = env.bandTop;
      for (const s of sheets) {
        const L = s.layer;
        const sw = w * L.width;
        const span = right + sw * 2;
        s.x += (L.speed * wind * env.dt) / span;
        if (s.x > 1) {
          s.x -= 1;
          s.y = rand(L.yMin, L.yMax);
        }
        const cx = s.x * span - sw;
        // fade at both ends of the wrap so no sheet pops
        const ends = smooth(-sw, 0, cx) * (1 - smooth(right, right + sw, cx));
        const breathe = 0.75 + 0.25 * Math.sin(t * 0.21 + s.phase);
        const a = L.alpha * strength * breathe * ends * master.feature;
        drawRot(g, env.dpr, textures[s.tex].get(), cx, top + (env.artH - top) * s.y + dy, sw, sw * L.aspect, 0, a);
      }
    },
  };
}
