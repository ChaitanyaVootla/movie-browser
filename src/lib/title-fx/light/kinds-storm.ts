/**
 * Lightning: a rare strike with a visible, branching bolt in the sky over the
 * picture, the scene lighting up from the bolt's direction in a double strobe,
 * a brief after-image of the channel, and a sky kept a little darker between
 * strikes.
 *
 * The bolt is generated procedurally once per strike (a jagged random walk
 * with branches that taper) and drawn, glow included, into a plate; every
 * frame of the strike only composites that plate and a prebuilt flash sprite.
 */

import type { Scene } from "./scene";
import type { Renderer } from "./types";
import { glowPlate, mix, Plate, plateCache, rand, random, rgba, type Rgb3 } from "./util";

type Pulse = [delay: number, decay: number, level: number];

/** Double (sometimes triple) strobes: a dim leader, the return stroke, a re-strike. */
const STRIKES: Pulse[][] = [
  [
    [0, 0.03, 0.3],
    [0.08, 0.05, 1],
    [0.24, 0.06, 0.8],
  ],
  [
    [0, 0.025, 0.25],
    [0.07, 0.05, 0.95],
    [0.2, 0.05, 0.6],
    [0.36, 0.07, 0.85],
  ],
  [
    [0, 0.05, 0.9],
    [0.17, 0.06, 0.75],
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

type Pt = [number, number];

/** A jagged walk from (x, y) heading `ang` (0 = straight down), `n` steps of `len`. */
function walk(x: number, y: number, ang: number, n: number, len: number, wander: number): Pt[] {
  const pts: Pt[] = [[x, y]];
  let a = ang;
  for (let i = 0; i < n; i++) {
    a = ang + (a - ang) * 0.4 + rand(-wander, wander);
    const l = len * rand(0.55, 1.25);
    x += Math.sin(a) * l;
    y += Math.cos(a) * l;
    pts.push([x, y]);
  }
  return pts;
}

interface Branch {
  pts: Pt[];
  width: number;
  alpha: number;
}

function makeBolt(x0: number, y0: number, y1: number, ref: number): Branch[] {
  const len = ref * 0.045;
  const steps = Math.max(6, Math.round((y1 - y0) / (len * 0.9)));
  const main = walk(x0, y0, rand(-0.25, 0.25), steps, len, 0.55);
  const out: Branch[] = [{ pts: main, width: 1, alpha: 1 }];
  let budget = Math.floor(rand(2, 5));
  for (let i = 2; i < main.length - 2 && budget > 0; i++) {
    if (random() > 0.28) continue;
    budget--;
    const side = random() < 0.5 ? -1 : 1;
    const b = walk(main[i][0], main[i][1], side * rand(0.5, 1.0), Math.floor(rand(3, 8)), len * 0.75, 0.6);
    out.push({ pts: b, width: 0.55, alpha: 0.7 });
    if (random() < 0.35 && b.length > 3) {
      const j = Math.floor(b.length / 2);
      out.push({ pts: walk(b[j][0], b[j][1], side * rand(0.7, 1.2), Math.floor(rand(2, 5)), len * 0.6, 0.6), width: 0.35, alpha: 0.5 });
    }
  }
  return out;
}

/** Draw the bolt with its glow into a plate (once per strike). */
function boltPlate(branches: Branch[], px: number, cool: Rgb3): { plate: Plate; x: number; y: number } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const b of branches)
    for (const [x, y] of b.pts) {
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  const pad = 28 * px;
  const ox = minX - pad;
  const oy = minY - pad;
  const plate = new Plate(maxX - minX + pad * 2, maxY - minY + pad * 2, (g) => {
    g.translate(-ox, -oy);
    g.lineJoin = "round";
    g.lineCap = "round";
    // One path per branch and pass (the blur is the costly part: keep calls few).
    const stroke = (b: Branch, width: number, color: string, blur: number) => {
      g.shadowBlur = blur;
      g.shadowColor = rgba(cool, 0.9);
      g.lineWidth = width * b.width;
      g.globalAlpha = b.alpha;
      g.strokeStyle = color;
      g.beginPath();
      g.moveTo(b.pts[0][0], b.pts[0][1]);
      for (let i = 1; i < b.pts.length; i++) g.lineTo(b.pts[i][0], b.pts[i][1]);
      g.stroke();
    };
    for (const b of branches) stroke(b, 9 * px, rgba(cool, 0.16), 22 * px);
    for (const b of branches) stroke(b, 3.5 * px, rgba(mix(cool, [255, 255, 255], 0.4), 0.55), 10 * px);
    g.shadowBlur = 0;
    for (const b of branches) stroke(b, 1.4 * px, "rgba(255,255,255,0.95)", 0);
  });
  return { plate, x: ox, y: oy };
}

interface StormPlates {
  flash: Plate;
  sky: Plate;
  dispose(): void;
}

export const lightning = (): Renderer => {
  let next = rand(2, 3.5);
  let t0 = -100;
  let pulses: Pulse[] = STRIKES[0];
  type Bolt = { plate: Plate; x: number; y: number; x0: number };
  let bolt: Bolt | null = null;
  let ready: Bolt | null = null;
  let fx = 0;
  let fy = 0;
  let sheetNext = rand(6, 10);
  let sheet0 = -100;
  let sheetX = 0;
  const plates = plateCache((sl): StormPlates => {
    const s = sl as Scene;
    const ref = s.mobile ? s.art.h : s.h;
    const cool = s.tint ?? mix([205, 218, 255], s.colors.secondary, 0.1);
    const flash = glowPlate(256, [
      [0, cool, 1],
      [0.35, cool, 0.45],
      [1, cool, 0],
    ]);
    // The storm sky: darker at the top, between strikes.
    const sky = new Plate(s.w, ref, (g, w, h) => {
      const tg = g.createLinearGradient(0, 0, 0, h);
      tg.addColorStop(0, "rgba(6,9,24,0.22)");
      tg.addColorStop(1, "rgba(6,9,24,0.04)");
      g.fillStyle = tg;
      g.fillRect(0, 0, w, h);
    });
    return { flash, sky, dispose: () => (flash.dispose(), sky.dispose(), bolt?.plate.dispose(), ready?.plate.dispose(), (bolt = null), (ready = null)) };
  });
  return (g, s, t) => {
    const { w, h, art, px } = s;
    const ref = s.mobile ? art.h : h;
    const P = plates(s);
    const cool = s.tint ?? mix([205, 218, 255], s.colors.secondary, 0.1);
    // Build the next bolt a second ahead, so the strike frame only composites.
    if (!ready && t >= next - 1) {
      // In the sky over the picture, entering from above the frame.
      const x0 = s.mobile ? rand(0.25, 0.8) * w : rand(art.x + art.w * 0.25, w * 0.92);
      const y1 = ref * rand(0.42, 0.62);
      ready = { ...boltPlate(makeBolt(x0, -ref * 0.05, y1, ref), px, cool), x0 };
    }
    if (t >= next && ready) {
      t0 = t;
      pulses = STRIKES[Math.floor(random() * STRIKES.length)];
      bolt?.plate.dispose();
      bolt = ready;
      ready = null;
      fx = bolt.x0;
      fy = -ref * 0.15;
      next = t + rand(8, 15);
    }
    if (t >= sheetNext && t - t0 > 2) {
      sheet0 = t;
      sheetX = s.mobile ? rand(0.2, 0.9) * w : rand(art.x / w, 0.95) * w;
      sheetNext = t + rand(5, 10);
    }
    g.drawImage(P.sky.src, 0, 0);
    const dt = t - t0;
    const L = pulseSum(pulses, dt);
    if (L > 0.003) {
      // The scene lit from the bolt's side, and a little everywhere.
      g.globalAlpha = Math.min(1, 0.62 * L);
      P.flash.draw(g, fx, fy, (ref * 3.8) / 256);
      g.globalAlpha = Math.min(1, 0.07 * L);
      g.fillStyle = rgba(cool, 1);
      g.fillRect(0, 0, w, h);
    }
    if (bolt) {
      // Visible during the strokes, then a brief after-image of the channel.
      const lastPulse = pulses[pulses.length - 1][0];
      const after = dt > lastPulse ? 0.45 * Math.exp(-(dt - lastPulse) / 0.28) : 0;
      const a = Math.max(Math.min(1, L * 1.4), after);
      if (a > 0.01) {
        g.globalAlpha = a;
        g.drawImage(bolt.plate.src, bolt.x, bolt.y);
      } else if (dt > 2) {
        bolt.plate.dispose();
        bolt = null;
      }
    }
    // Distant cloud flicker between strikes.
    const S = pulseSum(
      [
        [0, 0.08, 0.5],
        [0.15, 0.1, 0.8],
        [0.4, 0.12, 0.4],
      ],
      t - sheet0,
    );
    if (S > 0.003) {
      g.globalAlpha = 0.14 * S;
      P.flash.draw(g, sheetX, ref * 0.05, (w * 0.7) / 256, (ref * 0.8) / 256);
    }
    g.globalAlpha = 1;
  };
};
