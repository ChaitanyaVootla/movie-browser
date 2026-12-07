/**
 * Lights from practical sources in or near the scene: the projector gate,
 * neon signs, a police light bar, candles, searchlights, a theatre follow-spot.
 *
 * Performance rule: every gradient, beam and cone is drawn ONCE into a plate
 * when the scene's size changes; a frame only composites plates (with a
 * transform and an alpha), a few dust motes, and the projector's specks.
 */

import type { Scene } from "./scene";
import type { Renderer } from "./types";
import { carveHaze, driftMote, ellipse, fbm, glint, glowPlate, mix, motes, Plate, plateCache, rand, radial, rgba, smooth, SoftLayer, vnoise, type Rgb3 } from "./util";

const WHITE: Rgb3 = [255, 255, 255];
const BLACK: Rgb3 = [0, 0, 0];

/* -------------------------------- projector -------------------------------- */

interface Speck {
  x: number;
  y: number;
  r: number;
  dark: boolean;
  frames: number;
  pts: number[];
}

interface GatePlates {
  gate: Plate;
  gx: number;
  gy: number;
  dispose(): void;
}

/** The gate: a dark, slightly rounded edge around the picture, plus the lamp's hot centre. */
function buildGate(s: Scene): GatePlates {
  const { w, h, art } = s;
  const ref = s.mobile ? art.h : h;
  const gx = s.mobile ? w * 0.5 : art.x + art.w * 0.5;
  const gy = ref * 0.5;
  const gw = s.mobile ? w * 0.62 : art.w * 0.66;
  const gh = ref * 0.68;
  // Larger than the canvas so the weave never shows an edge.
  const pw = Math.max(gw * 2, w) * 1.2;
  const ph = Math.max(gh * 2, h) * 1.2;
  const gate = new Plate(pw, ph, (g) => {
    radial(g, pw / 2 - gw * 0.1, ph / 2 - gh * 0.04, Math.max(gw, gh) * 0.9, [
      [0, [255, 240, 210], 0.035],
      [1, [255, 240, 210], 0],
    ]);
    g.save();
    g.translate(pw / 2, ph / 2);
    g.scale(1, gh / gw);
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, gw);
    grad.addColorStop(0, rgba(BLACK, 0));
    grad.addColorStop(0.6, rgba(BLACK, 0));
    grad.addColorStop(0.86, rgba(BLACK, 0.3));
    grad.addColorStop(1, rgba(BLACK, 0.6));
    g.fillStyle = grad;
    const big = Math.max(pw, ph) * 2 * (gw / gh);
    g.fillRect(-big, -big, big * 2, big * 2);
    g.restore();
  });
  return { gate, gx, gy, dispose: () => gate.dispose() };
}

export const projector = (): Renderer => {
  const plates = plateCache((s) => buildGate(s as Scene));
  let lastStep = -1;
  let flick = 0;
  let dip = false;
  let wx = 0;
  let wy = 0;
  const specks: Speck[] = [];
  let hair: { x: number; y: number; ang: number; len: number; until: number; bend: number } | null = null;
  let nextHair = rand(4, 8);
  let scratch: { x: number; until: number } | null = null;
  let nextScratch = rand(9, 16);
  return (g, s, t) => {
    const { w, h, px, art } = s;
    const step = Math.floor(t * 24);
    if (step !== lastStep) {
      lastStep = step;
      flick = Math.random();
      dip = Math.random() < 0.03;
      // Gate weave: a slow wander plus a little per-frame jitter.
      wx = (fbm(t * 0.7, 1, 2) - 0.5) * 6 * px + (Math.random() - 0.5) * 1.4 * px;
      wy = (fbm(t * 0.7, 2, 2) - 0.5) * 9 * px + (Math.random() - 0.5) * 2 * px;
      for (let i = specks.length - 1; i >= 0; i--) if (--specks[i].frames <= 0) specks.splice(i, 1);
      if (Math.random() < 0.11) {
        const n = 1 + Math.floor(Math.random() * 2);
        for (let k = 0; k < n; k++) {
          const pts: number[] = [];
          const m = 5 + Math.floor(Math.random() * 3);
          for (let i = 0; i < m; i++) pts.push(0.55 + Math.random() * 0.45);
          specks.push({
            x: s.mobile ? Math.random() * w : rand(art.x - w * 0.1, w),
            y: Math.random() * (s.mobile ? art.h : h),
            r: rand(0.9, 3.4) * px,
            dark: Math.random() < 0.72,
            frames: Math.random() < 0.25 ? 2 : 1,
            pts,
          });
        }
      }
    }
    // Lamp flicker: each frame is a little lighter or darker than the last,
    // on top of a slow breathing of the lamp.
    const lampBreath = (fbm(t * 0.9, 6, 2) - 0.5) * 0.04;
    const d = (flick - 0.5) * 0.09 + lampBreath;
    g.fillStyle = d > 0 ? `rgba(255,244,224,${d})` : `rgba(0,0,0,${-d})`;
    g.fillRect(0, 0, w, h);
    if (dip) {
      g.fillStyle = "rgba(0,0,0,0.09)";
      g.fillRect(0, 0, w, h);
    }
    // The lamp's hot centre and the gate's soft dark edge, weaving.
    const P = plates(s);
    P.gate.draw(g, P.gx + wx, P.gy + wy);

    // Dust on the print: mostly dark specks, a few light ones, one frame each.
    for (const sp of specks) {
      g.fillStyle = sp.dark ? "rgba(18,14,10,0.7)" : "rgba(255,250,236,0.55)";
      g.beginPath();
      sp.pts.forEach((k, i) => {
        const a = (i / sp.pts.length) * Math.PI * 2;
        const x = sp.x + Math.cos(a) * sp.r * k;
        const y = sp.y + Math.sin(a) * sp.r * k * 0.8;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      });
      g.closePath();
      g.fill();
    }

    // A hair caught in the gate, at the edge of frame, trembling.
    if (!hair && t >= nextHair) {
      const right = !s.mobile || Math.random() < 0.5;
      hair = {
        x: right ? w - rand(4, 30) * px : rand(0.2, 0.8) * w,
        y: right ? rand(0.15, 0.8) * h : (s.mobile ? art.h : h) - rand(2, 10) * px,
        ang: right ? Math.PI + rand(-0.5, 0.5) : -Math.PI / 2 + rand(-0.6, 0.6),
        len: rand(30, 70) * px,
        until: t + rand(0.5, 1.4),
        bend: rand(-1, 1),
      };
      nextHair = t + rand(7, 14);
    }
    if (hair) {
      if (t > hair.until) hair = null;
      else {
        const j = (Math.random() - 0.5) * 1.2 * px;
        const ex = hair.x + Math.cos(hair.ang) * hair.len;
        const ey = hair.y + Math.sin(hair.ang) * hair.len;
        const nx = -Math.sin(hair.ang) * hair.len * 0.35 * hair.bend;
        const ny = Math.cos(hair.ang) * hair.len * 0.35 * hair.bend;
        g.strokeStyle = "rgba(14,10,8,0.6)";
        g.lineWidth = 1.1 * px;
        g.beginPath();
        g.moveTo(hair.x + wx, hair.y + wy);
        g.bezierCurveTo(
          hair.x + (ex - hair.x) * 0.33 + nx + j,
          hair.y + (ey - hair.y) * 0.33 + ny,
          hair.x + (ex - hair.x) * 0.66 - nx * 0.6,
          hair.y + (ey - hair.y) * 0.66 - ny * 0.6 + j,
          ex + wx + j,
          ey + wy,
        );
        g.stroke();
      }
    }

    // Now and then a faint running scratch.
    if (!scratch && t >= nextScratch) {
      scratch = { x: s.mobile ? rand(0.1, 0.9) * w : rand(art.x / w, 0.95) * w, until: t + rand(0.6, 1.5) };
      nextScratch = t + rand(12, 22);
    }
    if (scratch) {
      if (t > scratch.until) scratch = null;
      else {
        const x = scratch.x + (Math.random() - 0.5) * 1.4 * px + wx;
        g.fillStyle = `rgba(255,250,235,${0.07 + 0.08 * flick})`;
        g.fillRect(x, 0, Math.max(1, 0.8 * px), s.mobile ? art.h : h);
      }
    }
  };
};

/* ---------------------------------- neon ---------------------------------- */

interface Tube {
  seq: [number, number][];
  next: number;
  level: number;
  seed: number;
}

function tube(seed: number, first: number): Tube {
  return { seq: [], next: first, level: 1, seed };
}

/** A gas tube: steady hum, now and then a stutter, rarely a drop-out and re-strike. */
function tubeLevel(tb: Tube, t: number, dt: number): number {
  if (t >= tb.next && tb.seq.length === 0) {
    let c = t;
    const push = (d: number, l: number) => {
      c += d;
      tb.seq.push([c, l]);
    };
    if (Math.random() < 0.28) {
      push(rand(0.5, 1.4), 0.08);
      const n = 3 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) {
        push(rand(0.03, 0.09), rand(0.55, 1));
        push(rand(0.02, 0.08), rand(0.05, 0.3));
      }
    } else {
      const n = 2 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) {
        push(rand(0.02, 0.06), rand(0.15, 0.45));
        push(rand(0.03, 0.12), rand(0.8, 1));
      }
    }
    tb.next = t + rand(6, 16);
  }
  while (tb.seq.length && t >= tb.seq[0][0]) tb.seq.shift();
  const target = (tb.seq.length ? tb.seq[0][1] : 1) * (1 - 0.04 * vnoise(t * 13, tb.seed));
  // Phosphor/ionisation lag: fast, but not instant.
  tb.level += (target - tb.level) * (dt > 0 ? Math.min(1, dt * 45) : 1);
  return tb.level;
}

export const neon = (): Renderer => {
  const a = tube(1, rand(2, 5));
  const b = tube(2, rand(5, 9));
  const plates = plateCache((sl) => {
    const s = sl as Scene;
    const { w, h, art } = s;
    const ref = s.mobile ? art.h : h;
    const ca = s.colors.accent;
    const cb = s.colors.secondary;
    // Sign A just off the right edge, high; sign B below the frame.
    const ax = w * 1.01;
    const ay = ref * 0.2;
    const bx = s.mobile ? w * 0.3 : art.x + art.w * 0.42;
    const by = ref;
    const pa = new Plate(w, h, (g) => {
      ellipse(g, ax, ay, w * (s.mobile ? 0.75 : 0.46), ref * 0.9, [
        [0, mix(ca, WHITE, 0.25), 0.46],
        [0.22, ca, 0.28],
        [0.6, ca, 0.09],
        [1, ca, 0],
      ]);
      ellipse(g, ax, ay, w * 0.06, ref * 0.18, [
        [0, mix(ca, WHITE, 0.45), 0.5],
        [1, ca, 0],
      ]);
    });
    const pb = new Plate(w, h, (g) => {
      ellipse(g, bx, by, w * (s.mobile ? 0.7 : 0.4), ref * 0.6, [
        [0, mix(cb, WHITE, 0.25), 0.42],
        [0.25, cb, 0.25],
        [0.65, cb, 0.07],
        [1, cb, 0],
      ]);
      // A wet-street sheen picking up sign B.
      ellipse(g, bx, ref * 0.95, w * 0.32, ref * 0.06, [
        [0, mix(cb, WHITE, 0.3), 0.07],
        [1, cb, 0],
      ]);
    });
    return { pa, pb, dispose: () => (pa.dispose(), pb.dispose()) };
  });
  return (g, s, t, dt) => {
    const P = plates(s);
    g.globalAlpha = Math.min(1, tubeLevel(a, t, dt));
    g.drawImage(P.pa.src, 0, 0);
    g.globalAlpha = Math.min(1, tubeLevel(b, t, dt));
    g.drawImage(P.pb.src, 0, 0);
    g.globalAlpha = 1;
  };
};

/* ------------------------------ police lights ------------------------------ */

/**
 * The classic wig-wag: red flashes twice, then blue flashes twice, about a
 * second per cycle. Each flash rises in ~15 ms, holds, and falls over ~50 ms
 * (a lamp, not a rendering glitch), and the bar never goes fully dark.
 */
function strobe(t: number, offset: number): number {
  const P = 0.92;
  const x = (((t + offset) % P) + P) % P;
  const flash = (start: number) => {
    const d = x - start;
    if (d < 0 || d > 0.2) return 0;
    if (d < 0.015) return d / 0.015;
    if (d < 0.09) return 1;
    return Math.exp(-(d - 0.09) / 0.035);
  };
  return Math.min(1, flash(0) + flash(0.15));
}

interface PolicePlates {
  wash: [Plate, Plate];
  bar: [Plate, Plate];
  dispose(): void;
}

function buildPolice(s: Scene): PolicePlates {
  const { w, h, art } = s;
  const ref = s.mobile ? art.h : h;
  const x0 = s.mobile ? 0 : art.x;
  const aw = s.mobile ? w : art.w;
  const red: Rgb3 = [255, 30, 45];
  const blue: Rgb3 = [45, 100, 255];
  const side = (col: Rgb3, fromX: number, toward: number, gain: number) => {
    // Light from an off-frame car: up the walls from one side, across the ground.
    const wash = new Plate(w, h, (g) => {
      ellipse(g, x0 + aw * toward, ref * 0.6, aw * 0.58, ref * 0.95, [
        [0, col, 0.5 * gain],
        [0.5, col, 0.22 * gain],
        [1, col, 0],
      ]);
      ellipse(g, x0 + aw * fromX, ref * 0.97, aw * 0.6, ref * 0.16, [
        [0, mix(col, WHITE, 0.2), 0.5 * gain],
        [0.6, col, 0.16 * gain],
        [1, col, 0],
      ]);
    });
    const bar = new Plate(w, h, (g) => {
      ellipse(g, x0 + aw * (fromX < 0.5 ? 0.42 : 0.58), ref * 1.01, aw * 0.2, ref * 0.06, [
        [0, mix(col, WHITE, 0.45), 0.85 * gain],
        [0.4, col, 0.35 * gain],
        [1, col, 0],
      ]);
    });
    return [wash, bar] as const;
  };
  const [rw, rb] = side(red, 0.25, 0.3, 1);
  const [bw, bb] = side(blue, 0.78, 0.72, 1.35);
  const all = [rw, rb, bw, bb];
  return { wash: [rw, bw], bar: [rb, bb], dispose: () => all.forEach((p) => p.dispose()) };
}

export const police = (): Renderer => {
  const plates = plateCache((s) => buildPolice(s as Scene));
  return (g, s, t) => {
    const P = plates(s);
    const levels = [strobe(t, 0), strobe(t, -0.46)];
    for (let i = 0; i < 2; i++) {
      const I = levels[i];
      if (I > 0.003) {
        g.globalAlpha = I;
        g.drawImage(P.wash[i].src, 0, 0);
      }
      g.globalAlpha = 0.14 + 0.86 * I;
      g.drawImage(P.bar[i].src, 0, 0);
    }
    g.globalAlpha = 1;
  };
};

/* ------------------------------- candlelight ------------------------------- */

export const candle = (): Renderer => {
  const seeds = [rand(0, 50), rand(50, 100)];
  let gust = -100;
  let nextGust = rand(6, 12);
  const hot: Rgb3 = [255, 206, 135];
  const warm: Rgb3 = [255, 148, 62];
  const deep: Rgb3 = [215, 92, 40];
  const plates = plateCache(() => {
    const pool = glowPlate(256, [
      [0, hot, 0.5],
      [0.3, warm, 0.3],
      [0.68, deep, 0.1],
      [1, deep, 0],
    ]);
    const amb = glowPlate(128, [
      [0, warm, 1],
      [1, warm, 0],
    ]);
    return { pool, amb, dispose: () => (pool.dispose(), amb.dispose()) };
  });
  return (g, s, t) => {
    const { w, h, art } = s;
    const ref = s.mobile ? art.h : h;
    const P = plates(s);
    if (t >= nextGust) {
      gust = t;
      nextGust = t + rand(8, 18);
    }
    const gp = (t - gust) / 0.9;
    const gustDip = gp >= 0 && gp <= 1 ? Math.sin(gp * Math.PI) * (0.3 + 0.2 * vnoise(t * 20, 9)) : 0;
    const pools: [number, number, number][] = s.mobile
      ? [
          [w * 0.25, ref * 0.98, ref * 0.85],
          [w * 0.8, ref * 0.94, ref * 0.75],
        ]
      : [
          [art.x + art.w * 0.3, h * 0.9, h * 0.8],
          [art.x + art.w * 0.82, h * 0.84, h * 0.66],
        ];
    let ambient = 0;
    pools.forEach(([x0, y0, r0], i) => {
      const sd = seeds[i];
      const I = (0.68 + 0.24 * fbm(t * 2.3, sd, 3) + 0.08 * fbm(t * 10, sd + 3, 2)) * (1 - gustDip);
      ambient += I;
      const x = x0 + (fbm(t * 1.2, sd + 7, 2) - 0.5) * w * 0.012;
      const y = y0 + (fbm(t * 1.5, sd + 9, 2) - 0.5) * ref * 0.02;
      const r = r0 * (0.95 + 0.08 * I);
      g.globalAlpha = Math.min(1, I);
      P.pool.draw(g, x, y, (r * 2) / 256);
    });
    // The whole picture breathes with the flames, a little.
    g.globalAlpha = Math.min(1, 0.075 * ambient);
    const ax = s.mobile ? w * 0.5 : art.x + art.w * 0.55;
    P.amb.draw(g, ax, ref * 0.85, ((s.mobile ? w * 0.8 : art.w * 0.75) * 2) / 128, (ref * 0.9 * 2) / 128);
    g.globalAlpha = 1;
  };
};

/* ------------------------------- searchlight ------------------------------- */

/** One beam pointing straight up from the bottom centre of its plate, haze baked in. */
function beamPlate(len: number, half: number, col: Rgb3): Plate {
  const reach = len * Math.tan(half * 4.8) + len * 0.05;
  const soft = new SoftLayer(0.5);
  return new Plate(reach * 2, len, (g, pw, ph) => {
    const sg = soft.begin(pw, ph);
    if (!sg) return;
    const ox = pw / 2;
    const oy = ph;
    const grad = sg.createRadialGradient(ox, oy, 0, ox, oy, len);
    grad.addColorStop(0, rgba(col, 1));
    grad.addColorStop(0.4, rgba(col, 0.55));
    grad.addColorStop(1, rgba(col, 0));
    sg.fillStyle = grad;
    const layers: [number, number][] = [
      [1, 0.45],
      [1.8, 0.28],
      [3, 0.15],
      [4.8, 0.07],
    ];
    for (const [m, wgt] of layers) {
      const a = half * m;
      const w0 = len * 0.01 * m;
      sg.globalAlpha = wgt;
      sg.beginPath();
      sg.moveTo(ox - w0, oy);
      sg.lineTo(ox + w0, oy);
      sg.lineTo(ox + len * Math.sin(a), oy - len * Math.cos(a));
      sg.lineTo(ox - len * Math.sin(a), oy - len * Math.cos(a));
      sg.closePath();
      sg.fill();
    }
    sg.globalAlpha = 1;
    soft.end(g);
    carveHaze(g, pw, ph, 0, 0.5, len * 0.35, 0, 0);
  });
}

/** A sweep that lingers at both ends, like a hand-cranked light. */
const sweep = (u: number) => {
  const v = Math.sin(u * Math.PI * 2);
  return Math.sign(v) * Math.pow(Math.abs(v), 0.7);
};

export const searchlight = (): Renderer => {
  const ms = motes(60);
  const half = 0.028;
  const plates = plateCache((sl) => {
    const s = sl as Scene;
    const ref = s.mobile ? s.art.h : s.h;
    const col: Rgb3 = mix([226, 236, 255], s.colors.secondary, 0.08);
    const len = ref * 1.9;
    const beam = beamPlate(len, half, col);
    const foot = glowPlate(128, [
      [0, col, 1],
      [1, col, 0],
    ]);
    return { beam, foot, len, dispose: () => (beam.dispose(), foot.dispose()) };
  });
  const draw = (g: CanvasRenderingContext2D, p: Plate, ox: number, oy: number, a: number, k: number, alpha: number) => {
    g.save();
    g.translate(ox, oy);
    g.rotate(a);
    g.globalAlpha = alpha;
    g.drawImage(p.src, (-p.w * k) / 2, -p.h * k, p.w * k, p.h * k);
    g.restore();
  };
  return (g, s, t, dt) => {
    const { w, h, art, px } = s;
    const ref = s.mobile ? art.h : h;
    const P = plates(s);
    const o1x = s.mobile ? w * 0.66 : art.x + art.w * 0.62;
    const o1y = ref * 1.08;
    const a1 = -0.12 + 0.48 * sweep(t / 17);
    const o2x = w * 1.04;
    const o2y = ref * 1.12;
    const a2 = -0.62 + 0.3 * sweep(t / 23 + 0.3);
    draw(g, P.beam, o2x, o2y, a2, 0.95, 0.43);
    draw(g, P.beam, o1x, o1y, a1, 1, 1);
    g.globalAlpha = 0.1;
    P.foot.draw(g, o1x, ref, (ref * 0.32) / 128);
    const sp = glint();
    const len = P.len;
    const lit = (x: number, y: number, ox: number, oy: number, a: number) => {
      const vx = x - ox;
      const vy = y - oy;
      const along = vx * Math.sin(a) - vy * Math.cos(a);
      if (along <= 0 || along > len) return 0;
      const lat = vx * Math.cos(a) + vy * Math.sin(a);
      const r = lat / (along * Math.tan(half * 1.6) + len * 0.01);
      return Math.exp(-r * r * 1.5) * (1 - along / len);
    };
    for (const m of ms) {
      if (dt > 0) driftMote(m, dt, t, 0.006, -0.004);
      const x = m.x * w;
      const y = m.y * ref * 1.05;
      const v = Math.max(lit(x, y, o1x, o1y, a1), lit(x, y, o2x, o2y, a2) * 0.5);
      if (v < 0.03) continue;
      const r = (1 + 2.2 * m.z) * px;
      g.globalAlpha = v * (0.35 + 0.65 * m.z) * (0.6 + 0.4 * vnoise(t + m.ph, 4));
      g.drawImage(sp, x - r, y - r, r * 2, r * 2);
    }
    g.globalAlpha = 1;
  };
};

/* ------------------------------ stage spotlight ------------------------------ */

interface SpotPlates {
  plate: Plate;
  pad: number;
  cx: number;
  floorY: number;
  prx: number;
  sx: number;
  sy: number;
  tw: number;
  dispose(): void;
}

function buildSpot(s: Scene): SpotPlates {
  const { w, h, art } = s;
  const ref = s.mobile ? art.h : h;
  const warm: Rgb3 = mix([255, 240, 214], s.colors.accent, 0.06);
  const cx = s.mobile ? w * 0.52 : art.x + art.w * 0.42;
  const floorY = ref * 0.9;
  const prx = s.mobile ? w * 0.3 : art.w * 0.24;
  const pry = ref * 0.07;
  const sx = cx + w * 0.06;
  const sy = -ref * 0.6;
  const tw = w * 0.012;
  const pad = Math.round(w * 0.05);
  const soft = new SoftLayer(0.28);
  const plate = new Plate(w + pad * 2, h, (g, pw, ph) => {
    const sg = soft.begin(pw, ph);
    if (!sg) return;
    sg.translate(pad, 0);
    const cone = () => {
      sg.beginPath();
      sg.moveTo(sx - tw, sy);
      sg.lineTo(sx + tw, sy);
      sg.lineTo(cx + prx, floorY);
      sg.ellipse(cx, floorY, prx, pry, 0, 0, Math.PI);
      sg.lineTo(cx - prx, floorY);
      sg.closePath();
    };
    // Outside the beam the house is a touch darker; inside it is not.
    sg.fillStyle = rgba(BLACK, s.mobile ? 0.14 : 0.2);
    sg.fillRect(-pad, 0, pw, ph);
    sg.save();
    sg.globalCompositeOperation = "destination-out";
    sg.globalAlpha = 0.9;
    sg.fillStyle = "#000";
    cone();
    sg.fill();
    sg.restore();
    const cg = sg.createLinearGradient(0, 0, 0, floorY + pry);
    cg.addColorStop(0, rgba(warm, 0.02));
    cg.addColorStop(0.7, rgba(warm, 0.055));
    cg.addColorStop(1, rgba(warm, 0.07));
    sg.fillStyle = cg;
    cone();
    sg.fill();
    sg.save();
    sg.globalAlpha = 0.35;
    sg.beginPath();
    sg.moveTo(sx, sy);
    sg.lineTo(cx + prx * 0.35, floorY);
    sg.lineTo(cx - prx * 0.35, floorY);
    sg.closePath();
    sg.fill();
    sg.restore();
    ellipse(sg, cx, floorY, prx * 1.05, pry * 1.05, [
      [0, warm, 0.13],
      [0.75, warm, 0.11],
      [0.95, warm, 0.03],
      [1, warm, 0],
    ]);
    soft.end(g);
    carveHaze(g, pw, ph, 0, 0.3, ref * 0.55, 0, 0);
  });
  return { plate, pad, cx, floorY, prx, sx, sy, tw, dispose: () => plate.dispose() };
}

export const spotlight = (): Renderer => {
  const ms = motes(40);
  const plates = plateCache((s) => buildSpot(s as Scene));
  return (g, s, t, dt) => {
    const { w, px } = s;
    const P = plates(s);
    // A follow-spot operator's hand: slow, small corrections.
    const fx = (fbm(t * 0.11, 1, 2) - 0.5) * w * 0.03;
    g.globalAlpha = 0.94 + 0.06 * fbm(t * 0.5, 3, 2);
    g.drawImage(P.plate.src, fx - P.pad, 0);
    g.globalAlpha = 1;
    const sp = glint();
    const cx = P.cx + fx;
    const sx = P.sx + fx;
    for (const m of ms) {
      if (dt > 0) driftMote(m, dt, t, 0.002, -0.006);
      const x = m.x * w;
      const y = m.y * P.floorY;
      const f = (y - P.sy) / (P.floorY - P.sy);
      if (f < 0.25 || f > 1) continue;
      const half = P.tw + (P.prx - P.tw) * f;
      const lx = (x - (sx + (cx - sx) * f)) / half;
      const v = Math.exp(-lx * lx * 2.2) * smooth(0.25, 0.6, f);
      if (v < 0.04) continue;
      const r = (0.9 + 1.8 * m.z) * px;
      g.globalAlpha = v * (0.3 + 0.55 * m.z);
      g.drawImage(sp, x - r, y - r, r * 2, r * 2);
    }
    g.globalAlpha = 1;
  };
};
