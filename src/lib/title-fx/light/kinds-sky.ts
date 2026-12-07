/**
 * Lights that come from the sky or the lens: god rays, the anamorphic flare,
 * aurora, the low sun. (Lightning is in kinds-storm.ts.)
 *
 * Performance rule for every renderer here: shapes are drawn ONCE into
 * plates (offscreen canvases, see `Plate`) when the scene's size changes;
 * a frame only composites plates with a transform and an alpha, plus a few
 * dozen dust motes. No gradients, paths or pixel loops per frame.
 *
 * Techniques, all written from scratch:
 *  - god rays: a 1D noise profile across a fan from an off-frame sun,
 *    stretched band by band; two such fans cross-fade and drift, so shafts
 *    form and part; dust motes light up only inside a shaft;
 *  - flare: the streak is a radial gradient squashed ~60:1; iris ghosts sit
 *    on the line from the source through the frame centre;
 *  - aurora: per-column vertical gradient strips (soft foot, fading top) whose
 *    foot follows sines (folds) and whose height and brightness follow a
 *    noise across x (rays); each curtain has two ray variants that cross-fade.
 */

import type { Scene } from "./scene";
import type { Renderer } from "./types";
import {
  carveHaze,
  driftMote,
  ellipse,
  fbm,
  glint,
  mix,
  motes,
  Plate,
  plateCache,
  rand,
  radial,
  rgba,
  smooth,
  SoftLayer,
  vnoise,
  type Rgb3,
} from "./util";

const WHITE: Rgb3 = [255, 255, 255];

/* ------------------------------ god rays ------------------------------ */

interface RayPlates {
  a: Plate;
  b: Plate;
  profA: Float32Array;
  profB: Float32Array;
  sx: number;
  sy: number;
  reachY: number;
  left: number;
  right: number;
  pad: number;
  dispose(): void;
}

const RAY_N = 240;

function rayProfile(seed: number): Float32Array {
  const p = new Float32Array(RAY_N);
  for (let i = 0; i < RAY_N; i++) {
    const u = i / RAY_N;
    const k = u * 70;
    const n = fbm(k * 0.15 + seed, 3, 3);
    const b = fbm(k * 0.07 - seed * 0.7, 7, 2);
    p[i] = Math.pow(smooth(0.38, 0.78, n), 1.4) * (0.45 + 0.55 * b) * smooth(0, 0.14, u) * (1 - smooth(0.9, 1, u));
  }
  return p;
}

function buildRays(s: Scene): RayPlates {
  const { w, h, art } = s;
  const ref = s.mobile ? art.h : h;
  const warm = mix([255, 234, 200], s.colors.accent, 0.1);
  let sx = s.mobile ? w * 0.72 : art.x + art.w * 0.6;
  if (s.hot && s.hot.y < ref * 0.45 && s.hot.lum > 0.55) sx = s.hot.x;
  const sy = -ref * (s.mobile ? 1.1 : 0.85);
  const reachY = Math.min(h, Math.round(s.mobile ? art.h * 1.15 : h));
  const left = s.mobile ? -w * 0.1 : art.x - w * 0.12;
  const right = w * 1.12;
  const pad = Math.round(w * 0.04);
  const strip = (prof: Float32Array) => {
    const c = document.createElement("canvas");
    c.width = RAY_N;
    c.height = 1;
    const g = c.getContext("2d");
    if (g) {
      const row = g.createImageData(RAY_N, 1);
      for (let i = 0; i < RAY_N; i++) {
        row.data[i * 4] = warm[0];
        row.data[i * 4 + 1] = warm[1];
        row.data[i * 4 + 2] = warm[2];
        row.data[i * 4 + 3] = Math.round(prof[i] * 255);
      }
      g.putImageData(row, 0, 0);
    }
    return c;
  };
  const fan = (prof: Float32Array, hazeT: number) =>
    new Plate(w + pad * 2, reachY, (g) => {
      g.translate(pad, 0);
      const st = strip(prof);
      const span = reachY - sy;
      g.globalAlpha = 0.85;
      for (let y = 0; y < reachY; y += 2) {
        const k = (y + 1 - sy) / span;
        const xl = sx + (left - sx) * k;
        const xr = sx + (right - sx) * k;
        g.drawImage(st, 0, 0, RAY_N, 1, xl, y, xr - xl, Math.min(2, reachY - y));
      }
      g.globalAlpha = 1;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.save();
      g.globalCompositeOperation = "destination-in";
      const fall = g.createLinearGradient(0, 0, 0, reachY);
      fall.addColorStop(0, "rgba(0,0,0,1)");
      fall.addColorStop(0.55, "rgba(0,0,0,0.7)");
      fall.addColorStop(1, "rgba(0,0,0,0.2)");
      g.fillStyle = fall;
      g.fillRect(0, 0, w + pad * 2, reachY);
      g.restore();
      ellipse(g, sx + pad, 0, w * 0.42, ref * 0.32, [
        [0, warm, 0.2],
        [1, warm, 0],
      ]);
      carveHaze(g, w + pad * 2, reachY, hazeT, 0.5, ref * 0.8, 3, -1.2);
    });
  const profA = rayProfile(0);
  const profB = rayProfile(23.7);
  const a = fan(profA, 0);
  const b = fan(profB, 40);
  return { a, b, profA, profB, sx, sy, reachY, left, right, pad, dispose: () => (a.dispose(), b.dispose()) };
}

export const godRays = (): Renderer => {
  const ms = motes(46);
  const plates = plateCache((s) => buildRays(s as Scene), true);
  return (g, s, t, dt) => {
    const { w, px } = s;
    const P = plates(s);
    // Two fans cross-fade (shafts form and part) and drift a little.
    const m = 0.5 + 0.5 * Math.sin(t * 0.05);
    const breathe = 0.9 + 0.1 * Math.sin(t * 0.13);
    const dxA = Math.sin(t * 0.045) * w * 0.015;
    const dxB = -Math.sin(t * 0.038 + 1) * w * 0.015;
    g.globalAlpha = (1 - m) * breathe;
    g.drawImage(P.a.src, dxA - P.pad, 0);
    g.globalAlpha = m * breathe;
    g.drawImage(P.b.src, dxB - P.pad, 0);

    // Dust: only visible inside a shaft.
    const sp = glint();
    const span = P.reachY - P.sy;
    for (const mo of ms) {
      if (dt > 0) driftMote(mo, dt, t, 0.004, 0.007);
      const x = mo.x * w;
      const y = mo.y * P.reachY;
      const k = (y - P.sy) / span;
      const vA = (x - dxA - (P.sx + (P.left - P.sx) * k)) / ((P.right - P.left) * k);
      const vB = (x - dxB - (P.sx + (P.left - P.sx) * k)) / ((P.right - P.left) * k);
      const iA = vA >= 0 && vA < 1 ? P.profA[Math.floor(vA * RAY_N)] : 0;
      const iB = vB >= 0 && vB < 1 ? P.profB[Math.floor(vB * RAY_N)] : 0;
      const I = (1 - m) * iA + m * iB;
      const depth = 1 - 0.8 * (y / P.reachY);
      const al = I * depth * (0.6 + 0.4 * vnoise(t * 0.8 + mo.ph, 5)) * (0.25 + 0.75 * mo.z);
      if (al < 0.02) continue;
      const r = (1.2 + 2.4 * mo.z) * px;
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

type Stops = [number, Rgb3, number][];

function ellipsePlate(rx: number, ry: number, stops: Stops): Plate {
  return new Plate(rx * 2, Math.max(2, ry * 2), (g, pw, ph) => ellipse(g, pw / 2, ph / 2, rx, Math.max(1, ry), stops));
}

interface FlarePlates {
  veil: Plate;
  streak: Plate;
  thread: Plate;
  halo: Plate;
  core: Plate;
  ghosts: { k: number; p: Plate }[];
  dispose(): void;
}

function buildFlare(s: Scene): FlarePlates {
  const { w, h, art, px } = s;
  const ref = s.mobile ? art.h : h;
  const blue = mix([90, 160, 255], s.colors.secondary, 0.2);
  const cyan: Rgb3 = [150, 225, 255];
  const core: Rgb3 = [236, 246, 255];
  const amber: Rgb3 = [255, 190, 120];
  const teal: Rgb3 = [90, 225, 215];
  const vio = mix([170, 120, 255], s.colors.secondary, 0.4);
  const veil = ellipsePlate(w * 0.95, h * 0.08, [
    [0, blue, 0.08],
    [1, blue, 0],
  ]);
  const streak = ellipsePlate(w * 0.8, Math.max(2 * px, h * 0.014), [
    [0, core, 0.5],
    [0.12, cyan, 0.26],
    [0.5, blue, 0.08],
    [1, blue, 0],
  ]);
  const thread = ellipsePlate(w * 0.45, Math.max(0.8 * px, h * 0.003), [
    [0, WHITE, 0.75],
    [0.35, cyan, 0.3],
    [1, cyan, 0],
  ]);
  const halo = new Plate(h * 0.6, h * 0.6, (g, pw) =>
    radial(g, pw / 2, pw / 2, pw / 2, [
      [0, blue, 0.08],
      [0.5, blue, 0.025],
      [1, blue, 0],
    ]),
  );
  const corePlate = new Plate(h * 0.12, h * 0.12, (g, pw) =>
    radial(g, pw / 2, pw / 2, pw / 2, [
      [0, WHITE, 0.7],
      [0.3, core, 0.3],
      [1, blue, 0],
    ]),
  );
  const spec: [number, number, Rgb3, number, number][] = [
    [0.42, 0.03, amber, 0.06, 6],
    [0.78, 0.085, teal, 0.035, 6],
    [1.2, 0.045, vio, 0.05, 6],
    [1.55, 0.16, blue, 0.022, 0],
    [1.9, 0.06, teal, 0.04, 6],
    [-0.3, 0.05, amber, 0.035, 6],
  ];
  const ghosts = spec.map(([k, rr, col, a, sides]) => {
    const r = Math.max(2, ref * rr);
    const p = new Plate(r * 2 + 2, r * 2 + 2, (g, pw) => {
      const c = pw / 2;
      const grad = g.createRadialGradient(c, c, 0, c, c, r);
      grad.addColorStop(0, rgba(col, a * 0.45));
      grad.addColorStop(0.8, rgba(col, a));
      grad.addColorStop(1, rgba(col, a * 0.2));
      g.fillStyle = grad;
      polygon(g, c, c, r, sides, 0.3);
      g.fill();
    });
    return { k, p };
  });
  const all = [veil, streak, thread, halo, corePlate, ...ghosts.map((x) => x.p)];
  return { veil, streak, thread, halo, core: corePlate, ghosts, dispose: () => all.forEach((p) => p.dispose()) };
}

export const lensFlare = (): Renderer => {
  let next = 1.6;
  let start = -100;
  let dur = 7;
  const plates = plateCache((s) => buildFlare(s as Scene));
  return (g, s, t) => {
    const { w, h, art } = s;
    const P = plates(s);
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
    g.globalAlpha = lvl;
    P.veil.draw(g, sx, sy);
    P.streak.draw(g, sx, sy);
    P.thread.draw(g, sx, sy);
    P.halo.draw(g, sx, sy);
    P.core.draw(g, sx, sy);
    if (e > 0.001) {
      const cx = w * 0.5;
      const cy = s.mobile ? art.h * 0.5 : h * 0.5;
      g.globalAlpha = e;
      for (const { k, p: gp } of P.ghosts) gp.draw(g, sx + (cx - sx) * k, sy + (cy - sy) * k);
    }
    g.globalAlpha = 1;
  };
};

/* --------------------------------- aurora --------------------------------- */

/**
 * The aurora lives on the STAGE layer (behind the logo and text, masked to
 * fade out over the picture), so it hangs in the dark, empty sky around and
 * above the title: the left of the hero on desktop, below the photo on phones.
 */
function curtainSprite(top: Rgb3, mid: Rgb3, low: Rgb3): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 2;
  c.height = 128;
  const g = c.getContext("2d");
  if (!g) return c;
  const grad = g.createLinearGradient(0, 128, 0, 0);
  grad.addColorStop(0, rgba(low, 0));
  grad.addColorStop(0.08, rgba(mix(low, WHITE, 0.25), 0.85));
  grad.addColorStop(0.2, rgba(low, 0.6));
  grad.addColorStop(0.5, rgba(mid, 0.28));
  grad.addColorStop(0.8, rgba(top, 0.1));
  grad.addColorStop(1, rgba(top, 0));
  g.fillStyle = grad;
  g.fillRect(0, 0, 2, 128);
  return c;
}

interface Curtain {
  /** Centre and span (fractions of the sky width), foot (fraction of sky height), height, alpha, foot tilt. */
  cx: number;
  span: number;
  foot: number;
  tall: number;
  alpha: number;
  tilt: number;
  seed: number;
}

const CURTAINS: Curtain[] = [
  { cx: 0.45, span: 0.8, foot: 0.62, tall: 0.85, alpha: 0.8, tilt: -0.2, seed: 1 },
  { cx: 0.25, span: 0.5, foot: 0.48, tall: 0.7, alpha: 0.5, tilt: 0.25, seed: 2 },
  { cx: 0.72, span: 0.55, foot: 0.4, tall: 0.65, alpha: 0.42, tilt: 0.3, seed: 3 },
];

interface AuroraPlates {
  /** Per curtain: two ray variants, and where the plate sits. */
  c: { a: Plate; b: Plate; x: number; y: number }[];
  sky: { x: number; y: number; w: number; h: number };
  dispose(): void;
}

function buildAurora(s: Scene): AuroraPlates {
  const { w, h, art } = s;
  // The empty sky: left of the picture on desktop, the band below it on phones.
  const sky = s.mobile ? { x: 0, y: art.h, w, h: Math.max(1, h - art.h) } : { x: 0, y: 0, w: Math.min(w, art.x + art.w * 0.2), h: h * 0.8 };
  const top = mix([165, 110, 255], s.colors.secondary, 0.3);
  const green: Rgb3 = s.tint ?? [80, 250, 165];
  const teal: Rgb3 = s.tint ? mix(s.tint, top, 0.3) : [60, 210, 210];
  const sprites = [curtainSprite(top, teal, green), curtainSprite(top, mix(teal, top, 0.3), mix(green, teal, 0.45)), curtainSprite(top, top, mix(teal, top, 0.5))];
  const step = Math.max(2, Math.round(sky.w / 220));
  const c = CURTAINS.map((cu, j) => {
    const pw = cu.span * sky.w;
    const ph = sky.h;
    const soft = new SoftLayer(0.4);
    const variant = (seed: number) =>
      new Plate(pw, ph, (pg) => {
        // Drawn small and upscaled, so the columns melt into soft rays.
        const g = soft.begin(pw, ph);
        if (!g) return;
        for (let x = 0; x < pw; x += step) {
          const v = x / pw;
          const env = smooth(0, 0.3, v) * (1 - smooth(0.7, 1, v));
          const patch = 0.35 + 0.65 * smooth(0.25, 0.75, fbm(v * 2.2 + seed * 7, 20 + cu.seed, 2));
          const rayN = fbm(v * 26 + seed * 5, 11 + cu.seed, 3);
          const ray = 0.2 + 0.8 * Math.pow(smooth(0.25, 0.85, rayN), 1.6);
          const a = env * patch * ray * cu.alpha;
          if (a < 0.004) continue;
          const foot =
            ph *
            (cu.foot + cu.tilt * (v - 0.5) + 0.1 * Math.sin(v * 5.2 + cu.seed + seed) + 0.05 * Math.sin(v * 11.3 + cu.seed * 2) + 0.06 * (fbm(v * 4 + seed, cu.seed + 30, 2) - 0.5));
          const ht = ph * cu.tall * (0.55 + 0.6 * ray) * (0.85 + 0.3 * patch);
          g.globalAlpha = a;
          g.drawImage(sprites[j], x, foot - ht, step + 0.5, ht);
        }
        soft.end(pg);
      });
    return { a: variant(0), b: variant(13.3), x: sky.x + (cu.cx - cu.span / 2) * sky.w, y: sky.y };
  });
  return { c, sky, dispose: () => c.forEach((p) => (p.a.dispose(), p.b.dispose())) };
}

export const aurora = (): Renderer => {
  const plates = plateCache((s) => buildAurora(s as Scene));
  return (g, s, t) => {
    const P = plates(s);
    P.c.forEach((cu, j) => {
      // Curtains drift sideways, breathe in height from the foot, and their rays evolve.
      const dx = Math.sin(t * 0.021 + j * 2.1) * P.sky.w * 0.05;
      const sy = 1 + 0.05 * Math.sin(t * 0.06 + j);
      const m = 0.5 + 0.5 * Math.sin(t * 0.11 + j * 1.7);
      const life = 0.7 + 0.3 * fbm(t * 0.05, 40 + j, 2);
      const h = cu.a.h * sy;
      const y = cu.y + cu.a.h - h;
      g.globalAlpha = (1 - m) * life;
      g.drawImage(cu.a.src, cu.x + dx, y, cu.a.w, h);
      g.globalAlpha = m * life;
      g.drawImage(cu.b.src, cu.x + dx, y, cu.b.w, h);
    });
    g.globalAlpha = 1;
  };
};

/* ------------------------------ golden hour ------------------------------ */

function buildSun(s: Scene): Plate {
  const { w, h, art } = s;
  const ref = s.mobile ? art.h : h;
  let sx = s.mobile ? w * 0.78 : art.x + art.w * 0.74;
  let sy = ref * 0.7;
  if (s.hot && s.hot.lum > 0.55 && s.hot.warmth > 0.04 && s.hot.y > ref * 0.4) {
    sx = s.hot.x;
    sy = s.hot.y;
  }
  const gold: Rgb3 = [255, 196, 120];
  const amber: Rgb3 = [255, 140, 60];
  const rose = mix([255, 110, 80], s.colors.accent, 0.15);
  const core: Rgb3 = [255, 238, 205];
  return new Plate(w, h, (g) => {
    // Everything is centred on the sun, over the picture: no full-width wash.
    const span = s.mobile ? w * 0.6 : art.w * 0.6;
    ellipse(g, sx, sy + ref * 0.08, span, ref * 0.55, [
      [0, rose, 0.16],
      [0.5, amber, 0.06],
      [1, amber, 0],
    ]);
    ellipse(g, sx, sy, span * 0.9, ref * 0.06, [
      [0, gold, 0.2],
      [0.5, amber, 0.07],
      [1, amber, 0],
    ]);
    radial(g, sx, sy, ref * 0.4, [
      [0, gold, 0.34],
      [0.4, amber, 0.12],
      [1, amber, 0],
    ]);
    radial(g, sx, sy, ref * 0.08, [
      [0, core, 0.55],
      [1, gold, 0],
    ]);
  });
}

export const sunset = (): Renderer => {
  const plates = plateCache((s) => {
    const p = buildSun(s as Scene);
    return { p, dispose: () => p.dispose() };
  }, true);
  return (g, s, t) => {
    const { p } = plates(s);
    g.globalAlpha = 0.9 + 0.06 * Math.sin(t * 0.45) + 0.04 * (fbm(t * 0.7, 4, 2) - 0.5);
    g.drawImage(p.src, 0, 0);
    g.globalAlpha = 1;
  };
};
