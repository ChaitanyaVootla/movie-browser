/**
 * Lights from practical sources in or near the scene: the projector gate,
 * neon signs, a police light bar, candles, searchlights, a theatre follow-spot.
 * All written from scratch (canvas 2D, gradients only, no per-frame blur).
 */

import type { Renderer } from "./types";
import { carveHaze, driftMote, ellipse, fbm, glint, mix, motes, rand, radial, rgba, smooth, SoftLayer, vnoise, type Rgb3 } from "./util";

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

export const projector = (): Renderer => {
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
    // The projector's hot centre and the gate's soft dark edge, weaving.
    const cx = (s.mobile ? w * 0.5 : art.x + art.w * 0.45) + wx;
    const cy = (s.mobile ? art.h * 0.5 : h * 0.48) + wy;
    radial(g, cx, cy, Math.max(w, h) * 0.5, [
      [0, [255, 240, 210], 0.035],
      [1, [255, 240, 210], 0],
    ]);
    // The gate: a dark, slightly rounded edge around the picture that weaves.
    const gx = s.mobile ? w * 0.5 : art.x + art.w * 0.5;
    const gy = (s.mobile ? art.h : h) * 0.5;
    const gw = s.mobile ? w * 0.62 : art.w * 0.66;
    const gh = (s.mobile ? art.h : h) * 0.68;
    ellipse(g, gx + wx, gy + wy, gw, gh, [
      [0, BLACK, 0],
      [0.6, BLACK, 0],
      [0.86, BLACK, 0.3],
      [1, BLACK, 0.6],
    ]);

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
  return (g, s, t, dt) => {
    const { w, h, art } = s;
    const ref = s.mobile ? art.h : h;
    const ia = tubeLevel(a, t, dt);
    const ib = tubeLevel(b, t, dt);
    const ca = s.colors.accent;
    const cb = s.colors.secondary;
    // Sign A, just off the right edge, high; sign B below frame.
    const ax = w * 1.01;
    const ay = ref * 0.2;
    const bx = s.mobile ? w * 0.3 : art.x + art.w * 0.42;
    const by = ref * 1.0;
    ellipse(g, ax, ay, w * (s.mobile ? 0.75 : 0.46), ref * 0.9, [
      [0, mix(ca, WHITE, 0.25), 0.46 * ia],
      [0.22, ca, 0.28 * ia],
      [0.6, ca, 0.09 * ia],
      [1, ca, 0],
    ]);
    ellipse(g, ax, ay, w * 0.06, ref * 0.18, [
      [0, mix(ca, WHITE, 0.45), 0.5 * ia],
      [1, ca, 0],
    ]);
    ellipse(g, bx, by, w * (s.mobile ? 0.7 : 0.4), ref * 0.6, [
      [0, mix(cb, WHITE, 0.25), 0.42 * ib],
      [0.25, cb, 0.25 * ib],
      [0.65, cb, 0.07 * ib],
      [1, cb, 0],
    ]);
    // A wet-street sheen picking up sign B.
    ellipse(g, bx, ref * 0.95, w * 0.32, ref * 0.06, [
      [0, mix(cb, WHITE, 0.3), 0.07 * ib],
      [1, cb, 0],
    ]);
  };
};

/* ------------------------------ police lights ------------------------------ */

export const police = (): Renderer => {
  return (g, s, t) => {
    const { w, h, art } = s;
    const ref = s.mobile ? art.h : h;
    const red: Rgb3 = [255, 28, 40];
    const blue: Rgb3 = [40, 95, 255];
    const beacons: [Rgb3, number, number, number, number][] = s.mobile
      ? [
          [red, w * 0.35, 0.82, 0, 1],
          [blue, w * 0.7, 0.88, Math.PI + 0.5, 1.3],
        ]
      : [
          [red, art.x + art.w * 0.45, 0.82, 0, 1],
          [blue, art.x + art.w * 0.75, 0.88, Math.PI + 0.5, 1.3],
        ];
    for (const [col, bx, rev, phase, gain] of beacons) {
      const phi = t * rev * Math.PI * 2 + phase;
      const f = Math.cos(phi);
      // The beam sweeping across whatever is behind: a tall band of colored
      // light moving sideways, brightest on the facing half of the turn.
      const wash = smooth(-0.3, 0.8, f);
      if (wash > 0.003) {
        const x = bx + Math.sin(phi) * w * 0.55;
        ellipse(g, x, ref * 0.5, w * 0.17, ref * 0.85, [
          [0, col, 0.3 * wash * gain],
          [0.5, col, 0.12 * wash * gain],
          [1, col, 0],
        ]);
      }
      // Facing the camera: the whole lower frame warms with that color (no hot spot).
      const face = Math.pow(Math.max(0, -f), 3);
      if (face > 0.003) {
        ellipse(g, bx, ref * 1.05, w * 0.45, ref * 0.55, [
          [0, col, 0.1 * face * gain],
          [1, col, 0],
        ]);
      }
    }
  };
};

/* ------------------------------- candlelight ------------------------------- */

export const candle = (): Renderer => {
  const seeds = [rand(0, 50), rand(50, 100)];
  let gust = -100;
  let nextGust = rand(6, 12);
  return (g, s, t) => {
    const { w, h, art } = s;
    const ref = s.mobile ? art.h : h;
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
    const hot: Rgb3 = [255, 206, 135];
    const warm: Rgb3 = [255, 148, 62];
    const deep: Rgb3 = [215, 92, 40];
    let ambient = 0;
    pools.forEach(([x0, y0, r0], i) => {
      const sd = seeds[i];
      const I = (0.68 + 0.24 * fbm(t * 2.3, sd, 3) + 0.08 * fbm(t * 10, sd + 3, 2)) * (1 - gustDip);
      ambient += I;
      const x = x0 + (fbm(t * 1.2, sd + 7, 2) - 0.5) * w * 0.012;
      const y = y0 + (fbm(t * 1.5, sd + 9, 2) - 0.5) * ref * 0.02;
      const r = r0 * (0.95 + 0.08 * I);
      radial(g, x, y, r, [
        [0, hot, 0.5 * I],
        [0.3, warm, 0.3 * I],
        [0.68, deep, 0.1 * I],
        [1, deep, 0],
      ]);
    });
    // The whole picture breathes with the flames, a little.
    ellipse(g, s.mobile ? w * 0.5 : art.x + art.w * 0.55, ref * 0.85, s.mobile ? w * 0.8 : art.w * 0.75, ref * 0.9, [
      [0, warm, 0.075 * ambient],
      [1, warm, 0],
    ]);
  };
};

/* ------------------------------- searchlight ------------------------------- */

function beam(g: CanvasRenderingContext2D, ox: number, oy: number, ang: number, len: number, half: number, col: Rgb3, alpha: number) {
  const dx = Math.sin(ang);
  const dy = -Math.cos(ang);
  const grad = g.createRadialGradient(ox, oy, 0, ox, oy, len);
  grad.addColorStop(0, rgba(col, 1));
  grad.addColorStop(0.4, rgba(col, 0.55));
  grad.addColorStop(1, rgba(col, 0));
  g.fillStyle = grad;
  const layers: [number, number][] = [
    [1, 0.45],
    [1.8, 0.28],
    [3, 0.15],
    [4.8, 0.07],
  ];
  for (const [m, wgt] of layers) {
    const a = half * m;
    const w0 = len * 0.01 * m;
    g.globalAlpha = alpha * wgt;
    g.beginPath();
    g.moveTo(ox - dy * w0, oy + dx * w0);
    g.lineTo(ox + dy * w0, oy - dx * w0);
    g.lineTo(ox + len * Math.sin(ang - a), oy - len * Math.cos(ang - a));
    g.lineTo(ox + len * Math.sin(ang + a), oy - len * Math.cos(ang + a));
    g.closePath();
    g.fill();
  }
  g.globalAlpha = 1;
}

/** A sweep that lingers at both ends, like a hand-cranked light. */
const sweep = (u: number) => {
  const v = Math.sin(u * Math.PI * 2);
  return Math.sign(v) * Math.pow(Math.abs(v), 0.7);
};

export const searchlight = (): Renderer => {
  const ms = motes(60);
  const soft = new SoftLayer(0.32);
  return (g, s, t, dt) => {
    const { w, h, art, px } = s;
    const ref = s.mobile ? art.h : h;
    const col: Rgb3 = mix([226, 236, 255], s.colors.secondary, 0.08);
    const o1x = s.mobile ? w * 0.66 : art.x + art.w * 0.62;
    const o1y = ref * 1.08;
    const a1 = -0.12 + 0.48 * sweep(t / 17);
    const o2x = w * 1.04;
    const o2y = ref * 1.12;
    const a2 = -0.62 + 0.3 * sweep(t / 23 + 0.3);
    const len = ref * 1.9;
    const half = 0.028;
    const sg = soft.begin(w, h);
    if (sg) {
      beam(sg, o2x, o2y, a2, len * 0.95, half * 0.9, col, 0.18);
      beam(sg, o1x, o1y, a1, len, half, col, 0.42);
      // Where the beam leaves the ground.
      radial(sg, o1x, ref, ref * 0.16, [
        [0, col, 0.1],
        [1, col, 0],
      ]);
      soft.end(g);
    }
    // Haze is carved at full layer resolution (an upscaled carve shows its texel grid).
    carveHaze(g, w, h, t, 0.55, ref * 0.7, 6, -2);
    const sp = glint();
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

export const spotlight = (): Renderer => {
  const ms = motes(40);
  const soft = new SoftLayer(0.28);
  return (g, s, t, dt) => {
    const { w, h, art, px } = s;
    const ref = s.mobile ? art.h : h;
    const warm: Rgb3 = mix([255, 240, 214], s.colors.accent, 0.06);
    // A follow-spot operator's hand: slow, small corrections.
    const fx = (fbm(t * 0.11, 1, 2) - 0.5) * w * 0.03;
    const lamp = 0.94 + 0.06 * fbm(t * 0.5, 3, 2);
    const cx = (s.mobile ? w * 0.52 : art.x + art.w * 0.42) + fx;
    const floorY = ref * 0.9;
    const prx = s.mobile ? w * 0.3 : art.w * 0.24;
    const pry = ref * 0.07;
    // The lamp hangs high above the frame; the cone opens down to the floor.
    const sx = cx + w * 0.06;
    const sy = -ref * 0.6;
    const tw = w * 0.012;
    const cone = (c: CanvasRenderingContext2D) => {
      c.beginPath();
      c.moveTo(sx - tw, sy);
      c.lineTo(sx + tw, sy);
      c.lineTo(cx + prx, floorY);
      c.ellipse(cx, floorY, prx, pry, 0, 0, Math.PI);
      c.lineTo(cx - prx, floorY);
      c.closePath();
    };
    const sg = soft.begin(w, h);
    if (sg) {
      // Outside the beam the house is a touch darker; inside it is not.
      sg.fillStyle = rgba(BLACK, s.mobile ? 0.14 : 0.2);
      sg.fillRect(0, 0, w, h);
      sg.save();
      sg.globalCompositeOperation = "destination-out";
      sg.globalAlpha = 0.9;
      sg.fillStyle = "#000";
      cone(sg);
      sg.fill();
      sg.restore();
      // Haze in the cone: thicker lower down, where there is more air between us and the lamp.
      const cg = sg.createLinearGradient(0, 0, 0, floorY + pry);
      cg.addColorStop(0, rgba(warm, 0.02 * lamp));
      cg.addColorStop(0.7, rgba(warm, 0.055 * lamp));
      cg.addColorStop(1, rgba(warm, 0.07 * lamp));
      sg.fillStyle = cg;
      cone(sg);
      sg.fill();
      // A brighter core down the middle of the beam.
      sg.save();
      sg.globalAlpha = 0.35;
      sg.beginPath();
      sg.moveTo(sx, sy);
      sg.lineTo(cx + prx * 0.35, floorY);
      sg.lineTo(cx - prx * 0.35, floorY);
      sg.closePath();
      sg.fill();
      sg.restore();
      // The pool on the floor: soft but definite edge.
      ellipse(sg, cx, floorY, prx * 1.05, pry * 1.05, [
        [0, warm, 0.13 * lamp],
        [0.75, warm, 0.11 * lamp],
        [0.95, warm, 0.03 * lamp],
        [1, warm, 0],
      ]);
      soft.end(g);
    }
    carveHaze(g, w, h, t, 0.3, ref * 0.55, 3, -1.5);
    const sp = glint();
    for (const m of ms) {
      if (dt > 0) driftMote(m, dt, t, 0.002, -0.006);
      const x = m.x * w;
      const y = m.y * floorY;
      const f = (y - sy) / (floorY - sy);
      if (f < 0.25 || f > 1) continue;
      const half = tw + (prx - tw) * f;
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
