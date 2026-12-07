/**
 * Lights that come from the sky or the lens: god rays, the anamorphic flare,
 * aurora, the low sun, lightning. Techniques, all written from scratch:
 *  - god rays: a fan of thin wedges from an off-frame sun, each wedge's
 *    brightness a slow 1D noise of its angle (so shafts form, part and drift),
 *    a radial falloff for depth, haze carved out with a drifting noise
 *    texture, and dust motes lit only where they cross a shaft;
 *  - flare: the streak is a radial gradient squashed ~60:1, ghosts sit on the
 *    line from the source through the frame centre (as real lens ghosts do);
 *  - aurora: per-column vertical gradient strips (soft foot, fading top)
 *    whose foot follows travelling sines (the folds) and whose brightness and
 *    height follow a noise across x (the rays); three feathered curtains, the
 *    whole then faded toward the edges of the sky region.
 */

import type { Renderer } from "./types";
import { carveHaze, driftMote, ellipse, fbm, glint, mix, motes, rand, radial, rgba, smooth, SoftLayer, vnoise, type Rgb3 } from "./util";

const WHITE: Rgb3 = [255, 255, 255];

/* ------------------------------ god rays ------------------------------ */

export const godRays = (): Renderer => {
  const ms = motes(46);
  const N = 240;
  const strip = document.createElement("canvas");
  strip.width = N;
  strip.height = 1;
  const sgx = strip.getContext("2d");
  const row = sgx ? sgx.createImageData(N, 1) : null;
  return (g, s, t, dt) => {
    const { w, h, art, px } = s;
    const ref = s.mobile ? art.h : h;
    const warm = mix([255, 234, 200], s.colors.accent, 0.1);
    // The sun is well above the frame, so the shafts arrive nearly parallel,
    // fanning a little with depth.
    let sx = s.mobile ? w * 0.72 : art.x + art.w * 0.6;
    if (s.hot && s.hot.y < ref * 0.45 && s.hot.lum > 0.55) sx = s.hot.x;
    sx += Math.sin(t * 0.045) * w * 0.015;
    const sy = -ref * (s.mobile ? 1.1 : 0.85);
    const reachY = Math.min(h, Math.round(s.mobile ? art.h * 1.15 : h));
    const leftAtBottom = s.mobile ? -w * 0.1 : art.x - w * 0.12;
    const rightAtBottom = w * 1.12;
    const drift = Math.sin(t * 0.031) * 0.04;
    const shaft = (u: number) => {
      const k = u * 70;
      const n = fbm(k * 0.15 + t * 0.028, 3, 3);
      const b = fbm(k * 0.07 - t * 0.05, 7, 2);
      return Math.pow(smooth(0.38, 0.78, n), 1.4) * (0.45 + 0.55 * b);
    };
    if (!sgx || !row) return;
    for (let i = 0; i < N; i++) {
      const u = i / N;
      const I = shaft(u) * smooth(0, 0.14, u) * (1 - smooth(0.9, 1, u));
      row.data[i * 4] = warm[0];
      row.data[i * 4 + 1] = warm[1];
      row.data[i * 4 + 2] = warm[2];
      row.data[i * 4 + 3] = Math.round(I * 255);
    }
    sgx.putImageData(row, 0, 0);

    // The 1D profile, stretched along the fan one row band at a time
    // (integer rows: no seams). Each band is wider the further it is from the sun.
    const band = 2;
    const span = reachY - sy;
    g.globalAlpha = 0.85;
    for (let y = 0; y < reachY; y += band) {
      const k = (y + band / 2 - sy) / span;
      const cx = sx + drift * w * k;
      const xl = sx + (leftAtBottom - sx) * k + (cx - sx);
      const xr = sx + (rightAtBottom - sx) * k + (cx - sx);
      g.drawImage(strip, 0, 0, N, 1, xl, y, xr - xl, Math.min(band, reachY - y));
    }
    g.globalAlpha = 1;
    // Depth: strongest where the light enters, fading down the frame.
    g.save();
    g.globalCompositeOperation = "destination-in";
    const fall = g.createLinearGradient(0, 0, 0, reachY);
    fall.addColorStop(0, "rgba(0,0,0,1)");
    fall.addColorStop(0.55, "rgba(0,0,0,0.7)");
    fall.addColorStop(1, "rgba(0,0,0,0.2)");
    g.fillStyle = fall;
    g.fillRect(0, 0, w, h);
    g.restore();
    // A soft bloom along the top edge, where the light enters.
    ellipse(g, sx, 0, w * 0.42, ref * 0.32, [
      [0, warm, 0.2],
      [1, warm, 0],
    ]);
    carveHaze(g, w, h, t, 0.55, ref * 0.8, 3, -1.2);

    // Dust: only visible inside a shaft.
    const sp = glint();
    for (const m of ms) {
      if (dt > 0) driftMote(m, dt, t, 0.004, 0.007);
      const x = m.x * w;
      const y = m.y * reachY;
      const k = (y - sy) / span;
      const cx = sx + drift * w * k;
      const xl = sx + (leftAtBottom - sx) * k + (cx - sx);
      const xr = sx + (rightAtBottom - sx) * k + (cx - sx);
      const u = (x - xl) / (xr - xl);
      if (u < 0 || u > 1) continue;
      const depth = 1 - 0.8 * (y / reachY);
      const tw = 0.6 + 0.4 * vnoise(t * 0.8 + m.ph, 5);
      const al = shaft(u) * depth * tw * (0.25 + 0.75 * m.z);
      if (al < 0.02) continue;
      const r = (1.2 + 2.4 * m.z) * px;
      g.globalAlpha = al;
      g.drawImage(sp, x - r, y - r, r * 2, r * 2);
    }
    g.globalAlpha = 1;
  };
};

/* ---------------------------- anamorphic flare ---------------------------- */

function polygon(g: CanvasRenderingContext2D, x: number, y: number, r: number, sides: number, rot: number) {
  g.beginPath();
  if (sides < 3) {
    g.arc(x, y, r, 0, Math.PI * 2);
  } else {
    for (let i = 0; i < sides; i++) {
      const a = rot + (i / sides) * Math.PI * 2;
      if (i === 0) g.moveTo(x + r * Math.cos(a), y + r * Math.sin(a));
      else g.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
    }
    g.closePath();
  }
}

export const lensFlare = (): Renderer => {
  let next = 1.6;
  let start = -100;
  let dur = 7;
  return (g, s, t) => {
    const { w, h, art, px } = s;
    if (t >= next) {
      start = t;
      dur = rand(6, 8);
      next = t + rand(16, 25);
    }
    const p = (t - start) / dur;
    const e = p >= 0 && p <= 1 ? smooth(0, 0.32, p) * (1 - smooth(0.6, 1, p)) : 0;
    const lvl = 0.12 + 0.88 * e;

    let sx = s.mobile ? w * 0.8 : art.x + art.w * 0.74;
    let sy = s.mobile ? art.h * 0.26 : h * 0.3;
    if (s.hot && s.hot.lum > 0.6) {
      sx = s.hot.x;
      sy = s.hot.y;
    }
    sx += Math.sin(t * 0.07) * w * 0.01 + w * 0.05 * (p - 0.5) * e;
    sy += Math.sin(t * 0.05) * h * 0.01;

    const blue = mix([90, 160, 255], s.colors.secondary, 0.2);
    const cyan: Rgb3 = [150, 225, 255];
    const core: Rgb3 = [236, 246, 255];

    // Wide anamorphic veil, the streak, its hot thread, the core.
    ellipse(g, sx, sy, w * 0.95, h * 0.08, [
      [0, blue, 0.08 * lvl],
      [1, blue, 0],
    ]);
    ellipse(g, sx, sy, w * 0.8, Math.max(2 * px, h * 0.014), [
      [0, core, 0.5 * lvl],
      [0.12, cyan, 0.26 * lvl],
      [0.5, blue, 0.08 * lvl],
      [1, blue, 0],
    ]);
    ellipse(g, sx, sy, w * 0.45, Math.max(0.8 * px, h * 0.003), [
      [0, WHITE, 0.75 * lvl],
      [0.35, cyan, 0.3 * lvl],
      [1, cyan, 0],
    ]);
    radial(g, sx, sy, h * 0.3, [
      [0, blue, 0.08 * lvl],
      [0.5, blue, 0.025 * lvl],
      [1, blue, 0],
    ]);
    radial(g, sx, sy, h * 0.06, [
      [0, WHITE, 0.7 * lvl],
      [0.3, core, 0.3 * lvl],
      [1, blue, 0],
    ]);
    if (e <= 0.001) return;

    // Iris ghosts on the axis through the frame centre.
    const cx = w * 0.5;
    const cy = s.mobile ? art.h * 0.5 : h * 0.5;
    const vx = cx - sx;
    const vy = cy - sy;
    const amber: Rgb3 = [255, 190, 120];
    const teal: Rgb3 = [90, 225, 215];
    const vio = mix([170, 120, 255], s.colors.secondary, 0.4);
    const ghosts: [number, number, Rgb3, number, number][] = [
      [0.42, 0.03, amber, 0.06, 6],
      [0.78, 0.085, teal, 0.035, 6],
      [1.2, 0.045, vio, 0.05, 6],
      [1.55, 0.16, blue, 0.022, 0],
      [1.9, 0.06, teal, 0.04, 6],
      [-0.3, 0.05, amber, 0.035, 6],
    ];
    const ref = s.mobile ? art.h : h;
    for (const [k, rr, col, a, sides] of ghosts) {
      const gx = sx + vx * k;
      const gy = sy + vy * k;
      const r = ref * rr;
      const grad = g.createRadialGradient(gx, gy, 0, gx, gy, r);
      grad.addColorStop(0, rgba(col, a * 0.45 * e));
      grad.addColorStop(0.8, rgba(col, a * e));
      grad.addColorStop(1, rgba(col, a * 0.2 * e));
      g.fillStyle = grad;
      polygon(g, gx, gy, r, sides, 0.3);
      g.fill();
    }
  };
};

/* --------------------------------- aurora --------------------------------- */

/**
 * One curtain column: transparent at the foot, a soft green lower fringe,
 * then fading up through teal to a little violet. No hard foot edge: the
 * column ramps in over its first tenth.
 */
function curtainSprite(top: Rgb3, mid: Rgb3, low: Rgb3): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 2;
  c.height = 128;
  const g = c.getContext("2d");
  if (!g) return c;
  const grad = g.createLinearGradient(0, 128, 0, 0);
  grad.addColorStop(0, rgba(low, 0));
  grad.addColorStop(0.1, rgba(mix(low, WHITE, 0.15), 0.8));
  grad.addColorStop(0.22, rgba(low, 0.62));
  grad.addColorStop(0.5, rgba(mid, 0.3));
  grad.addColorStop(0.78, rgba(top, 0.1));
  grad.addColorStop(1, rgba(top, 0));
  g.fillStyle = grad;
  g.fillRect(0, 0, 2, 128);
  return c;
}

interface Curtain {
  /** Centre (fraction of the sky region width), span, foot (fraction of sky height), height, alpha, tilt of the foot. */
  cx: number;
  tilt: number;
  span: number;
  foot: number;
  tall: number;
  alpha: number;
  seed: number;
  dir: number;
}

const CURTAINS: Curtain[] = [
  { cx: 0.58, span: 0.8, foot: 0.66, tall: 0.95, alpha: 1, tilt: -0.3, seed: 1, dir: 1 },
  { cx: 0.36, span: 0.55, foot: 0.5, tall: 0.8, alpha: 0.7, tilt: 0.25, seed: 2, dir: -1 },
  { cx: 0.82, span: 0.45, foot: 0.42, tall: 0.75, alpha: 0.55, tilt: 0.35, seed: 3, dir: 1 },
];

export const aurora = (): Renderer => {
  let sprites: HTMLCanvasElement[] | null = null;
  // Drawn at half the layer's resolution: the upscale melts column edges into rays.
  const soft = new SoftLayer(0.5);
  return (g0, s, t) => {
    const g = soft.begin(s.w, s.h);
    if (!g) return;
    const { w, h, art } = s;
    if (!sprites) {
      const green: Rgb3 = [70, 245, 160];
      const teal: Rgb3 = [60, 210, 205];
      const top = mix([165, 110, 255], s.colors.secondary, 0.3);
      sprites = [curtainSprite(top, teal, green), curtainSprite(top, mix(teal, top, 0.3), mix(green, teal, 0.45)), curtainSprite(top, top, mix(teal, top, 0.5))];
    }
    // The sky: the upper part of the picture, right of the title column.
    const rx0 = s.mobile ? 0 : art.x;
    const rw = s.mobile ? w : art.w;
    const H = s.mobile ? art.h * 0.9 : h * 0.72;
    const step = Math.max(2, Math.round(w / 200));
    for (let j = CURTAINS.length - 1; j >= 0; j--) {
      const c = CURTAINS[j];
      const sp = sprites[j];
      // Curtains drift sideways and their folds travel along them.
      const cx = c.cx + 0.05 * Math.sin(t * 0.025 + c.seed * 2);
      for (let x = Math.floor(rx0); x < w; x += step) {
        const u = (x - rx0) / rw;
        const v = (u - (cx - c.span / 2)) / c.span;
        if (v <= 0 || v >= 1) continue;
        // Feathered ends, and patches where the curtain thins out.
        const env = smooth(0, 0.3, v) * (1 - smooth(0.7, 1, v));
        const patch = 0.35 + 0.65 * smooth(0.25, 0.75, fbm(u * 2.4 - t * 0.04 * c.dir + c.seed * 7, 20 + c.seed, 2));
        // Vertical rays: a strongly varying brightness across x, slowly drifting.
        const rayN = fbm(u * 30 + t * 0.12 * c.dir + c.seed * 5, 11 + c.seed, 3);
        const ray = 0.12 + 0.88 * Math.pow(smooth(0.25, 0.85, rayN), 1.6);
        const shimmer = 0.85 + 0.15 * vnoise(u * 40 - t * 1.3, 3 + c.seed);
        const a = env * patch * ray * shimmer * c.alpha;
        if (a < 0.004) continue;
        // The foot folds like cloth: two travelling waves plus noise.
        const foot =
          H *
          (c.foot +
            c.tilt * (v - 0.5) +
            0.11 * Math.sin(u * 5.2 + t * 0.07 * c.dir + c.seed) +
            0.05 * Math.sin(u * 11.3 - t * 0.11 + c.seed * 2) +
            0.06 * (fbm(u * 4 + t * 0.03, c.seed + 30, 2) - 0.5));
        // Brighter rays reach higher, so the top edge is ragged too.
        const ht = H * c.tall * (0.55 + 0.6 * ray) * (0.85 + 0.3 * patch);
        g.globalAlpha = a;
        g.drawImage(sp, x, foot - ht, step + 0.5, ht);
      }
    }
    g.globalAlpha = 1;
    // Fade toward every edge of the sky region, so nothing ends in a line.
    g.save();
    g.globalCompositeOperation = "destination-in";
    const fx = rx0 + rw * 0.58;
    const fy = H * 0.3;
    const rxr = rw * 0.62;
    const ryr = H * 0.95;
    g.translate(fx, fy);
    g.scale(1, ryr / rxr);
    const fade = g.createRadialGradient(0, 0, 0, 0, 0, rxr);
    fade.addColorStop(0, "rgba(0,0,0,1)");
    fade.addColorStop(0.55, "rgba(0,0,0,0.85)");
    fade.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = fade;
    g.fillRect(-rxr * 2, -rxr * 2, rxr * 4, rxr * 4);
    g.restore();
    soft.end(g0);
  };
};

/* ------------------------------ golden hour ------------------------------ */

export const sunset = (): Renderer => {
  return (g, s, t) => {
    const { w, h, art } = s;
    const ref = s.mobile ? art.h : h;
    let sx = s.mobile ? w * 0.78 : art.x + art.w * 0.74;
    let sy = ref * 0.7;
    if (s.hot && s.hot.lum > 0.55 && s.hot.warmth > 0.04 && s.hot.y > ref * 0.4) {
      sx = s.hot.x;
      sy = s.hot.y;
    }
    const breathe = 0.9 + 0.1 * Math.sin(t * 0.45) * 0.6 + 0.04 * (fbm(t * 0.7, 4, 2) - 0.5);
    const gold: Rgb3 = [255, 196, 120];
    const amber: Rgb3 = [255, 140, 60];
    const rose = mix([255, 110, 80], s.colors.accent, 0.15);
    const core: Rgb3 = [255, 238, 205];

    // Everything is centred on the sun, over the picture: no full-width wash,
    // which smeared brown over the fade into the title column.
    const span = s.mobile ? w * 0.6 : art.w * 0.6;
    ellipse(g, sx, sy + ref * 0.08, span, ref * 0.55, [
      [0, rose, 0.16 * breathe],
      [0.5, amber, 0.06 * breathe],
      [1, amber, 0],
    ]);
    ellipse(g, sx, sy, span * 0.9, ref * 0.06, [
      [0, gold, 0.2 * breathe],
      [0.5, amber, 0.07 * breathe],
      [1, amber, 0],
    ]);
    radial(g, sx, sy, ref * 0.4, [
      [0, gold, 0.34 * breathe],
      [0.4, amber, 0.12 * breathe],
      [1, amber, 0],
    ]);
    radial(g, sx, sy, ref * 0.08, [
      [0, core, 0.55 * breathe],
      [1, gold, 0],
    ]);
  };
};

/* -------------------------------- lightning -------------------------------- */

type Pulse = [delay: number, decay: number, level: number];

const STRIKES: Pulse[][] = [
  [
    [0, 0.03, 0.25],
    [0.09, 0.045, 1],
    [0.25, 0.06, 0.7],
    [0.1, 0.4, 0.12],
  ],
  [
    [0, 0.025, 0.2],
    [0.07, 0.05, 0.9],
    [0.2, 0.05, 0.55],
    [0.36, 0.07, 0.8],
    [0.08, 0.45, 0.14],
  ],
  [
    [0, 0.05, 0.85],
    [0.16, 0.06, 0.45],
    [0.05, 0.3, 0.1],
  ],
];

function pulseSum(pulses: Pulse[], dt: number): number {
  let v = 0;
  for (const [d, decay, lvl] of pulses) {
    const x = dt - d;
    if (x < 0) continue;
    v += lvl * (x < 0.012 ? x / 0.012 : Math.exp(-(x - 0.012) / decay));
  }
  return Math.min(1.2, v);
}

export const lightning = (): Renderer => {
  let next = rand(2.5, 4.5);
  let t0 = -100;
  let pulses: Pulse[] = [];
  let sx = 0;
  let sy = 0;
  let sheetNext = rand(5, 9);
  let sheet0 = -100;
  let sheetX = 0;
  return (g, s, t) => {
    const { w, h, art } = s;
    const ref = s.mobile ? art.h : h;
    if (t >= next) {
      t0 = t;
      pulses = STRIKES[Math.floor(Math.random() * STRIKES.length)];
      sx = s.mobile ? rand(0.4, 1) * w : rand(0.6, 1.05) * w;
      sy = -ref * rand(0.2, 0.45);
      next = t + rand(7, 15);
    }
    if (t >= sheetNext && t - t0 > 2) {
      sheet0 = t;
      sheetX = s.mobile ? rand(0.2, 0.9) * w : rand(art.x / w, 0.95) * w;
      sheetNext = t + rand(4, 9);
    }

    // A storm-dark sky over the photo.
    const tg = g.createLinearGradient(0, 0, 0, ref);
    tg.addColorStop(0, "rgba(8,12,30,0.16)");
    tg.addColorStop(1, "rgba(8,12,30,0.04)");
    g.fillStyle = tg;
    g.fillRect(0, 0, w, ref);

    const cool = mix([205, 218, 255], s.colors.secondary, 0.1);
    const L = pulseSum(pulses, t - t0);
    if (L > 0.003) {
      radial(g, sx, sy, ref * 1.9, [
        [0, cool, 0.62 * L],
        [0.35, cool, 0.27 * L],
        [1, cool, 0.05 * L],
      ]);
      g.fillStyle = rgba(cool, 0.05 * L);
      g.fillRect(0, 0, w, h);
    }
    // Distant cloud-to-cloud flicker, far fainter.
    const S = pulseSum(
      [
        [0, 0.08, 0.5],
        [0.15, 0.1, 0.8],
        [0.4, 0.12, 0.4],
      ],
      t - sheet0,
    );
    if (S > 0.003) {
      ellipse(g, sheetX, ref * 0.05, w * 0.35, ref * 0.4, [
        [0, cool, 0.12 * S],
        [1, cool, 0],
      ]);
    }
  };
};
