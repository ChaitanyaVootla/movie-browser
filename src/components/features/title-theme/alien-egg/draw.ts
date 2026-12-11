/**
 * Drawing the egg (our own drawing, from the facts of the prop: a leathery
 * fibreglass ovoid about knee high, four fleshy lips meeting in a cross on
 * top, lit cold from one side with a sheet of blue light lying across the
 * mist round it).
 *
 * Units: the egg's height is 1, the origin is the middle of its base, y runs
 * up as negative. `paintBody` is called once per size (the skin's texture is
 * a few hundred shapes); `drawTop` runs on the frames where the lips or the
 * light inside move, and is a few gradients and strokes.
 */

import { createRng } from "../kit/rng";
import { clamp, lerp, smoothstep } from "../kit/geometry";

/** The canvas round the egg, in egg heights: its size and where the base's middle is in it. */
export const EGG_BOX = { w: 1.7, h: 1.52, ox: 0.85, oy: 1.36 } as const;

/** The mouth: the ring the four lips hinge on, seen from a little above. */
const CAP = { x: 0, y: -0.925, rx: 0.168, ry: 0.062 } as const;

export interface EggPose {
  /** 0..1: how far the lips are open. */
  open: number;
  /** 0..1: the light behind it (a click): the shell glows through and shows what is inside. */
  lit: number;
  /** Radians: how the thing inside has turned. */
  stir: number;
}

function bodyPath(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath();
  // Not a turned shape: it sags to one side, its belly low on the left and its right shoulder slack.
  ctx.moveTo(-0.2, 0);
  ctx.bezierCurveTo(-0.33, -0.02, -0.44, -0.16, -0.415, -0.36);
  ctx.bezierCurveTo(-0.4, -0.5, -0.33, -0.6, -0.285, -0.7);
  ctx.bezierCurveTo(-0.24, -0.81, -0.21, -0.9, -0.168, -0.93);
  ctx.bezierCurveTo(-0.1, -0.985, 0.1, -0.985, 0.168, -0.93);
  ctx.bezierCurveTo(0.215, -0.895, 0.2, -0.8, 0.272, -0.71);
  ctx.bezierCurveTo(0.34, -0.6, 0.39, -0.47, 0.385, -0.33);
  ctx.bezierCurveTo(0.38, -0.14, 0.31, -0.03, 0.215, 0);
  ctx.bezierCurveTo(0.1, 0.035, -0.1, 0.035, -0.215, 0);
  ctx.closePath();
}

/** The egg's half-width at height t (0 base .. 1 top), near enough for laying texture on it. */
export function halfWidth(t: number): number {
  const c = clamp(t, 0, 1);
  return 0.215 + 0.125 * Math.sin(Math.PI * Math.min(1, c * 1.32)) - 0.215 * smoothstep(0.72, 1, c) ** 1.6;
}

/** Paints the shell, its roots and the light on it (everything that never moves). Unit coordinates. */
export function paintBody(ctx: CanvasRenderingContext2D, seed = 348): void {
  const rng = createRng(seed);
  const r = (a: number, b: number) => a + (b - a) * rng();

  // What it stands on: a pool of shadow, and the roots that hold it down.
  const pool = ctx.createRadialGradient(0, 0.02, 0.02, 0, 0.02, 0.5);
  pool.addColorStop(0, "rgba(0,0,0,0.7)");
  pool.addColorStop(1, "rgba(0,0,0,0)");
  ctx.save();
  ctx.scale(1, 0.24);
  ctx.fillStyle = pool;
  ctx.fillRect(-0.6, -0.5, 1.2, 1.1);
  ctx.restore();
  for (let i = 0; i < 7; i++) {
    const side = i % 2 ? 1 : -1;
    const x0 = side * r(0.08, 0.2);
    const len = r(0.16, 0.34);
    const x1 = x0 + side * len;
    const y1 = r(0.03, 0.1);
    const w = r(0.028, 0.05);
    ctx.beginPath();
    ctx.moveTo(x0, -0.05);
    ctx.quadraticCurveTo(x0 + side * len * 0.4, -0.02 - r(0, 0.03), x1, y1);
    ctx.quadraticCurveTo(x0 + side * len * 0.4, 0.05, x0 - side * w, 0.01);
    ctx.closePath();
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, "#1c1d14");
    g.addColorStop(1, "#090a08");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "rgba(96,150,140,0.2)";
    ctx.lineWidth = 0.006;
    ctx.beginPath();
    ctx.moveTo(x0, -0.05);
    ctx.quadraticCurveTo(x0 + side * len * 0.4, -0.02 - 0.02, x1, y1);
    ctx.stroke();
  }

  // Lumps where veins and folds break the outline: no egg is this smooth.
  for (let i = 0; i < 16; i++) {
    const t = r(0.06, 0.86);
    const sgn = rng() < 0.5 ? -1 : 1;
    ctx.fillStyle = sgn < 0 ? "#2a2919" : "#0b0c08";
    ctx.beginPath();
    ctx.ellipse(sgn * (halfWidth(t) + 0.006), -t, r(0.014, 0.026), r(0.03, 0.07), sgn * (0.5 - t) * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // The shell.
  ctx.save();
  bodyPath(ctx);
  const base = ctx.createRadialGradient(-0.12, -0.62, 0.04, 0, -0.5, 0.78);
  base.addColorStop(0, "#6a6240");
  base.addColorStop(0.3, "#433e27");
  base.addColorStop(0.7, "#1e1c12");
  base.addColorStop(1, "#070706");
  ctx.fillStyle = base;
  ctx.fill();
  ctx.clip();

  // Mottled hide: dark and pale patches, small and many.
  for (let i = 0; i < 300; i++) {
    const t = rng();
    const hw = halfWidth(t) + 0.04;
    const x = r(-hw, hw);
    const k = rng();
    // Dark rot, pale hide, and a sour brown stain here and there.
    ctx.fillStyle = k < 0.6 ? `rgba(4,5,3,${r(0.1, 0.3).toFixed(3)})` : k < 0.85 ? `rgba(150,140,92,${r(0.03, 0.11).toFixed(3)})` : `rgba(84,44,20,${r(0.08, 0.22).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(x, -t, r(0.012, 0.06), r(0.01, 0.045), r(0, Math.PI), 0, Math.PI * 2);
    ctx.fill();
  }

  // Veins under the hide, climbing from the roots and thinning out: a dark line with a pale edge.
  for (let i = 0; i < 15; i++) {
    const f = r(-0.92, 0.92);
    const top = r(0.5, 0.92);
    const wob = r(0.012, 0.03);
    const ph = r(0, 6);
    const pts: [number, number][] = [];
    for (let k = 0; k <= 14; k++) {
      const t = (k / 14) * top;
      pts.push([f * halfWidth(t) * (1 - 0.25 * t) + Math.sin(ph + t * r(9, 14)) * wob, -t]);
    }
    for (const pass of [0, 1]) {
      ctx.beginPath();
      pts.forEach(([x, y], k) => (k ? ctx.lineTo(x + pass * 0.007, y) : ctx.moveTo(x + pass * 0.007, y)));
      ctx.strokeStyle = pass ? "rgba(150,146,100,0.2)" : "rgba(3,4,2,0.7)";
      ctx.lineWidth = pass ? 0.006 : r(0.01, 0.024);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
    }
    // A branch or two.
    if (rng() < 0.7) {
      const [bx, by] = pts[Math.floor(r(4, 10))];
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + r(-0.06, 0.06), by - 0.07, bx + r(-0.1, 0.1), by - r(0.1, 0.18));
      ctx.strokeStyle = "rgba(5,6,3,0.4)";
      ctx.lineWidth = 0.006;
      ctx.stroke();
    }
  }

  // Creases where the shoulders gather toward the mouth.
  for (let i = 0; i < 16; i++) {
    const t = r(0.74, 0.93);
    const hw = halfWidth(t);
    const a = r(-0.9, 0.5);
    ctx.beginPath();
    ctx.ellipse(0, -t + 0.02, hw * 1.02, 0.03, 0, Math.PI * (0.5 - a * 0.5) - 0.3, Math.PI * (0.5 - a * 0.5) + r(0.15, 0.5));
    ctx.strokeStyle = `rgba(4,5,3,${r(0.25, 0.5).toFixed(2)})`;
    ctx.lineWidth = r(0.004, 0.009);
    ctx.stroke();
  }

  // Form: the far side and the foot fall into the dark.
  const side = ctx.createLinearGradient(-0.4, 0, 0.42, 0);
  side.addColorStop(0, "rgba(0,0,0,0.25)");
  side.addColorStop(0.3, "rgba(0,0,0,0)");
  side.addColorStop(0.62, "rgba(0,0,0,0.3)");
  side.addColorStop(1, "rgba(0,0,0,0.86)");
  ctx.fillStyle = side;
  ctx.fillRect(-0.5, -1.1, 1, 1.2);
  const foot = ctx.createLinearGradient(0, -0.34, 0, 0.03);
  foot.addColorStop(0, "rgba(0,0,0,0)");
  foot.addColorStop(1, "rgba(0,0,0,0.7)");
  ctx.fillStyle = foot;
  ctx.fillRect(-0.5, -0.4, 1, 0.5);

  // The cold light from the left: a soft sheen, then wet catches on the bumps.
  const sheen = ctx.createRadialGradient(-0.16, -0.64, 0.01, -0.14, -0.6, 0.27);
  sheen.addColorStop(0, "rgba(176,200,184,0.3)");
  sheen.addColorStop(1, "rgba(176,206,192,0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(-0.5, -1.1, 1, 1.2);
  for (let i = 0; i < 26; i++) {
    const t = r(0.3, 0.9);
    const hw = halfWidth(t);
    const x = -hw * r(0.3, 0.86);
    const rad = r(0.005, 0.016);
    const spot = ctx.createRadialGradient(x, -t, 0, x, -t, rad);
    spot.addColorStop(0, `rgba(226,244,232,${r(0.4, 0.95).toFixed(2)})`);
    spot.addColorStop(1, "rgba(226,244,232,0)");
    ctx.fillStyle = spot;
    ctx.beginPath();
    ctx.ellipse(x, -t, rad, rad * r(1, 2.2), 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Warts and blisters: a dark underside, a wet top.
  for (let i = 0; i < 70; i++) {
    const t = r(0.04, 0.9);
    const hw = halfWidth(t);
    const x = r(-hw, hw) * 0.96;
    const rad = r(0.007, 0.022);
    ctx.fillStyle = `rgba(2,3,1,${r(0.35, 0.7).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(x + rad * 0.25, -t + rad * 0.3, rad, rad * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(96,92,58,${r(0.25, 0.6).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(x, -t, rad * 0.8, rad * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    if (x < 0 && rng() < 0.6) {
      ctx.fillStyle = `rgba(214,228,210,${r(0.25, 0.7).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x - rad * 0.3, -t - rad * 0.25, rad * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Crust round the foot: dried, grey, flaking.
  for (let i = 0; i < 46; i++) {
    const t = r(0, 0.24) ** 1.6;
    const hw = halfWidth(t) + 0.03;
    ctx.fillStyle = rng() < 0.5 ? `rgba(120,116,96,${r(0.08, 0.26).toFixed(2)})` : `rgba(2,2,1,${r(0.3, 0.6).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(r(-hw, hw), -t, r(0.012, 0.05), r(0.006, 0.02), r(-0.3, 0.3), 0, Math.PI * 2);
    ctx.fill();
  }
  // Slime run down from the mouth: long wet tracks, each ending in a bead.
  for (let i = 0; i < 9; i++) {
    const f = r(-0.85, 0.7);
    const t0 = r(0.72, 0.9);
    const t1 = t0 - r(0.16, 0.5);
    ctx.beginPath();
    for (let k = 0; k <= 8; k++) {
      const t = lerp(t0, t1, k / 8);
      const x = f * halfWidth(t) + Math.sin(k * 1.7 + i) * 0.006;
      if (k) ctx.lineTo(x, -t);
      else ctx.moveTo(x, -t);
    }
    const lit = f < 0.1 ? 1 : 0.4;
    ctx.strokeStyle = `rgba(190,204,176,${(r(0.1, 0.24) * lit).toFixed(3)})`;
    ctx.lineWidth = r(0.006, 0.013);
    ctx.lineCap = "round";
    ctx.stroke();
    ctx.fillStyle = `rgba(214,226,200,${(0.5 * lit).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(f * halfWidth(t1), -t1 + 0.006, 0.007, 0.011, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Grime: the lower third is all but black.
  const grime = ctx.createLinearGradient(0, -0.5, 0, 0);
  grime.addColorStop(0, "rgba(10,7,3,0)");
  grime.addColorStop(1, "rgba(6,4,2,0.45)");
  ctx.fillStyle = grime;
  ctx.fillRect(-0.5, -0.5, 1, 0.6);
  // The one cold light there is, raking it from the left: a wet edge down that side and over the shoulder.
  bodyPath(ctx);
  const rake = ctx.createLinearGradient(-0.43, 0, 0.1, 0);
  rake.addColorStop(0, "rgba(176,206,196,0.75)");
  rake.addColorStop(0.5, "rgba(150,186,178,0.16)");
  rake.addColorStop(1, "rgba(150,186,178,0)");
  ctx.strokeStyle = rake;
  ctx.lineWidth = 0.034;
  ctx.stroke();
  ctx.restore();

  // The mist's glow on its lower edge.
  bodyPath(ctx);
  const rim = ctx.createLinearGradient(0, -0.5, 0, 0);
  rim.addColorStop(0, "rgba(96,190,196,0)");
  rim.addColorStop(1, "rgba(90,130,128,0.2)");
  ctx.strokeStyle = rim;
  ctx.lineWidth = 0.009;
  ctx.stroke();
}

function capPoint(a: number): [number, number] {
  return [CAP.x + Math.cos(a) * CAP.rx, CAP.y - Math.sin(a) * CAP.ry];
}

/** Where a lip's tip is: it first puckers up, then peels out and over. */
function tipAt(to: readonly [number, number], o: number): [number, number] {
  const ax = CAP.x;
  const ay = CAP.y;
  const mx = CAP.x + to[0] * 0.3;
  const my = CAP.y - 0.17;
  const u = 1 - o;
  // Closed, the four meet in a low point above the ring.
  return [u * u * ax + 2 * u * o * mx + o * o * to[0], u * u * (ay - 0.028) + 2 * u * o * my + o * o * to[1]];
}

const LIPS = [
  // [rim from, rim to (radians, counter-clockwise from the right), tip when open, when it starts to move, how lit]
  { a0: Math.PI * 0.25, a1: Math.PI * 0.75, tip: [0.012, -1.085], delay: 0.2, lit: 0.6 }, // back
  { a0: Math.PI * 0.75, a1: Math.PI * 1.25, tip: [-0.262, -0.888], delay: 0.08, lit: 1 }, // left
  { a0: -Math.PI * 0.25, a1: Math.PI * 0.25, tip: [0.256, -0.894], delay: 0.14, lit: 0.45 }, // right
  { a0: Math.PI * 1.25, a1: Math.PI * 1.75, tip: [-0.01, -0.835], delay: 0, lit: 0.8 }, // front
] as const;

const mix = (a: number, b: number, t: number) => Math.round(lerp(a, b, t));

/**
 * One lip: a short, thick flap of hide as wide as its hinge, rolled back off
 * the mouth. Shut, the four are wedges meeting in a low point; open, we see
 * the dark wet inside of each with the hide as a rim round it.
 */
function lip(ctx: CanvasRenderingContext2D, i: number, open: number): [number, number] {
  const L = LIPS[i];
  const o = smoothstep(L.delay, L.delay + 0.78, open);
  const p0 = capPoint(L.a0);
  const p1 = capPoint(L.a1);
  const tip = tipAt(L.tip, o);
  const mid = capPoint((L.a0 + L.a1) / 2);
  const hx = (p0[0] + p1[0]) / 2;
  const hy = (p0[1] + p1[1]) / 2;
  const dx = tip[0] - hx;
  const dy = tip[1] - hy;
  const dn = Math.hypot(dx, dy) || 1;
  // Half the hinge, as a vector: the tip keeps most of that width once it has left the others.
  const wx = (p0[0] - p1[0]) / 2;
  const wy = (p0[1] - p1[1]) / 2;
  const k = 0.8 * smoothstep(0, 0.45, o);
  const ta: [number, number] = [tip[0] + wx * k, tip[1] + wy * k];
  const tb: [number, number] = [tip[0] - wx * k, tip[1] - wy * k];
  const round = Math.hypot(wx, wy) * k * 0.55;
  const nose: [number, number] = [tip[0] + (dx / dn) * round, tip[1] + (dy / dn) * round];
  const swell = 0.022 * Math.sin(Math.PI * o) + 0.012 * o;
  const c0: [number, number] = [(p0[0] + ta[0]) / 2 + (wx / (Math.hypot(wx, wy) || 1)) * swell, (p0[1] + ta[1]) / 2 + (wy / (Math.hypot(wx, wy) || 1)) * swell];
  const c1: [number, number] = [(p1[0] + tb[0]) / 2 - (wx / (Math.hypot(wx, wy) || 1)) * swell, (p1[1] + tb[1]) / 2 - (wy / (Math.hypot(wx, wy) || 1)) * swell];
  const outline = () => {
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    ctx.quadraticCurveTo(c0[0], c0[1], ta[0], ta[1]);
    ctx.quadraticCurveTo(nose[0], nose[1], tb[0], tb[1]);
    ctx.quadraticCurveTo(c1[0], c1[1], p1[0], p1[1]);
    ctx.quadraticCurveTo(mid[0] * 1.1 - CAP.x * 0.1, mid[1] + (mid[1] - CAP.y) * 0.25, p0[0], p0[1]);
    ctx.closePath();
  };

  // The hide: all of the lip while shut, a thick rim round the flesh once open.
  outline();
  const hide = ctx.createLinearGradient(hx, hy, tip[0], tip[1]);
  const h = 18 + 34 * L.lit;
  hide.addColorStop(0, `rgb(${Math.round(h * 0.7)},${Math.round(h * 0.68)},${Math.round(h * 0.46)})`);
  hide.addColorStop(1, `rgb(${Math.round(h)},${Math.round(h * 0.96)},${Math.round(h * 0.64)})`);
  ctx.fillStyle = hide;
  ctx.fill();
  ctx.strokeStyle = `rgba(4,5,3,${(0.5 + 0.4 * o).toFixed(2)})`;
  ctx.lineWidth = 0.006;
  ctx.lineJoin = "round";
  ctx.stroke();

  if (o > 0.1) {
    // The inside: dark wet meat, inset from the edge, with folds running down into the mouth.
    const cx = (hx + tip[0]) / 2;
    const cy = (hy + tip[1]) / 2;
    const inset = lerp(1, 0.74, smoothstep(0.1, 0.5, o));
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(inset, inset);
    ctx.translate(-cx, -cy);
    outline();
    ctx.restore();
    const a = smoothstep(0.1, 0.4, o);
    const g = ctx.createLinearGradient(hx, hy, tip[0], tip[1]);
    g.addColorStop(0, `rgba(${mix(30, 44, L.lit)},${mix(16, 22, L.lit)},${mix(12, 16, L.lit)},${a})`);
    g.addColorStop(0.6, `rgba(${mix(34, 70, L.lit)},${mix(24, 50, L.lit)},${mix(18, 38, L.lit)},${a})`);
    g.addColorStop(1, `rgba(${mix(44, 98, L.lit)},${mix(34, 78, L.lit)},${mix(26, 58, L.lit)},${a})`);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = `rgba(24,8,6,${(0.55 * a).toFixed(2)})`;
    ctx.lineWidth = 0.007;
    ctx.lineCap = "round";
    for (const f of [-0.55, 0, 0.55]) {
      ctx.beginPath();
      ctx.moveTo(hx + wx * f, hy + wy * f);
      ctx.quadraticCurveTo(cx + wx * f * 1.2, cy + wy * f * 1.2, tip[0] + wx * f * 0.5, tip[1] + wy * f * 0.5);
      ctx.stroke();
    }
    ctx.restore();
    // Wet: one catch of the cold light along the near edge of the flesh.
    ctx.beginPath();
    ctx.moveTo(lerp(hx, tip[0], 0.3) + wx * 0.5, lerp(hy, tip[1], 0.3) + wy * 0.5);
    ctx.quadraticCurveTo(lerp(hx, tip[0], 0.6) + wx * 0.52, lerp(hy, tip[1], 0.6) + wy * 0.52, lerp(hx, tip[0], 0.85) + wx * 0.36, lerp(hy, tip[1], 0.85) + wy * 0.36);
    ctx.strokeStyle = `rgba(214,226,206,${(0.5 * a * L.lit).toFixed(2)})`;
    ctx.lineWidth = 0.006;
    ctx.stroke();
  }
  return tip;
}

/** The thing inside, as a shadow on the lit shell: a knot of long fingers round a body, and a tail. */
function shadowInside(ctx: CanvasRenderingContext2D, lit: number, stir: number): void {
  ctx.save();
  ctx.translate(0.015, -0.4);
  ctx.rotate(stir * 0.5);
  for (const [grow, alpha] of [
    [0.03, 0.22],
    [0.012, 0.3],
    [0, 0.62],
  ] as const) {
    ctx.strokeStyle = `rgba(14,12,5,${(alpha * lit).toFixed(3)})`;
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.ellipse(0, 0, 0.085 + grow, 0.105 + grow, 0.2, 0, Math.PI * 2);
    ctx.fill();
    // Fingers: four each side, folded under, flexing a little.
    for (let k = 0; k < 8; k++) {
      const sideSgn = k < 4 ? -1 : 1;
      const j = k % 4;
      const a = (-0.9 + j * 0.55 + Math.sin(stir * 3 + k) * 0.12) * sideSgn;
      const x1 = Math.sin(a) * 0.16 * sideSgn * sideSgn;
      const kx = sideSgn * (0.1 + 0.03 * j);
      const ky = -0.1 + j * 0.07;
      ctx.beginPath();
      ctx.moveTo(sideSgn * 0.05, -0.04 + j * 0.035);
      ctx.quadraticCurveTo(kx + x1 * 0.2, ky - 0.05, kx * 1.25, ky + 0.06 + Math.sin(stir * 4 + k * 2) * 0.012);
      ctx.lineWidth = 0.02 + grow * 1.6;
      ctx.stroke();
    }
    // The tail, coiled under it.
    ctx.beginPath();
    ctx.moveTo(0.02, 0.09);
    ctx.bezierCurveTo(0.2, 0.2, 0.04, 0.34, -0.1, 0.25 + Math.sin(stir * 2) * 0.01);
    ctx.bezierCurveTo(-0.2, 0.18, -0.1, 0.1, -0.04, 0.17);
    ctx.lineWidth = 0.024 + grow * 1.6;
    ctx.stroke();
  }
  ctx.restore();
}

/** Draws what moves, over the painted shell: the light inside, the mouth and its four lips. Unit coordinates. */
export function drawTop(ctx: CanvasRenderingContext2D, pose: EggPose): void {
  const open = clamp(pose.open, 0, 1);
  const lit = clamp(pose.lit, 0, 1);

  if (lit > 0.005) {
    ctx.save();
    bodyPath(ctx);
    ctx.clip();
    ctx.globalCompositeOperation = "lighter";
    const glow = ctx.createRadialGradient(0.02, -0.42, 0.03, 0.02, -0.42, 0.5);
    glow.addColorStop(0, `rgba(226,186,96,${(0.5 * lit).toFixed(3)})`);
    glow.addColorStop(0.5, `rgba(150,120,50,${(0.24 * lit).toFixed(3)})`);
    glow.addColorStop(1, "rgba(90,96,30,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(-0.5, -1.1, 1, 1.2);
    ctx.globalCompositeOperation = "source-over";
    shadowInside(ctx, lit, pose.stir);
    ctx.restore();
  }

  // The back lip first (it stands behind the mouth).
  const tips: [number, number][] = [];
  tips[0] = lip(ctx, 0, open);

  if (open > 0.02) {
    // The mouth: black, with something faintly lit far down in it.
    const k = smoothstep(0.02, 0.6, open);
    ctx.beginPath();
    ctx.ellipse(CAP.x, CAP.y, CAP.rx * (0.25 + 0.75 * k), CAP.ry * (0.2 + 0.8 * k), 0, 0, Math.PI * 2);
    const hole = ctx.createRadialGradient(CAP.x, CAP.y + 0.02, 0.005, CAP.x, CAP.y, CAP.rx);
    const a = clamp(0.2 * open + 0.75 * lit, 0, 0.9);
    hole.addColorStop(0, `rgba(${Math.round(34 + 150 * a)},${Math.round(36 + 132 * a)},${Math.round(14 + 50 * a)},1)`);
    hole.addColorStop(0.55, "rgb(12,13,6)");
    hole.addColorStop(1, "rgb(3,4,2)");
    ctx.fillStyle = hole;
    ctx.fill();
    // Breath out of it.
    const up = ctx.createRadialGradient(CAP.x, CAP.y - 0.05, 0.01, CAP.x, CAP.y - 0.08, 0.3);
    up.addColorStop(0, `rgba(200,196,110,${(0.07 * open + 0.2 * lit * open).toFixed(3)})`);
    up.addColorStop(1, "rgba(210,220,120,0)");
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = up;
    ctx.fillRect(-0.4, -1.4, 0.8, 0.6);
    ctx.globalCompositeOperation = "source-over";
  }

  tips[1] = lip(ctx, 1, open);
  tips[2] = lip(ctx, 2, open);
  tips[3] = lip(ctx, 3, open);

  // Strings of slime between the parting lips: they stretch, thin and let go.
  const s = smoothstep(0.1, 0.22, open) * (1 - smoothstep(0.5, 0.82, open));
  if (s > 0.01) {
    ctx.lineCap = "round";
    for (const [a, b, sag] of [
      [3, 1, 0.05],
      [3, 2, 0.06],
      [1, 0, -0.02],
      [2, 0, -0.02],
    ] as const) {
      const p = tips[a];
      const q = tips[b];
      ctx.beginPath();
      ctx.moveTo(lerp(p[0], CAP.x, 0.2), lerp(p[1], CAP.y, 0.2));
      ctx.quadraticCurveTo((p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + sag * (0.4 + open), lerp(q[0], CAP.x, 0.2), lerp(q[1], CAP.y, 0.2));
      ctx.strokeStyle = `rgba(208,216,168,${(0.55 * s).toFixed(3)})`;
      ctx.lineWidth = 0.0045 + 0.004 * s;
      ctx.stroke();
    }
  }
}

/** The mist's canvas, in egg heights: its size and where the egg's foot is in it. */
export const MIST_BOX = { w: 2.6, h: 0.5, ox: 1.3, oy: 0.34 } as const;

/**
 * Paints one sheet of the haze round the egg's foot: low, cold, dirty, and dark (the owner
 * found a brighter one "too bright": it is a stain on the air, not a glow). Every patch fades
 * to nothing well inside the canvas, so it has no edge. Unit coordinates, origin at the
 * middle of the egg's foot. Painted once: a drifting CSS layer of this size cost a frame
 * step of scroll and 5% of the main thread at 4x.
 */
export function paintMist(ctx: CanvasRenderingContext2D, front: boolean, seed = 349): void {
  const rng = createRng(seed + (front ? 17 : 0));
  const r = (a: number, b: number) => a + (b - a) * rng();
  const n = front ? 12 : 10;
  for (let i = 0; i < n; i++) {
    const x = r(-0.85, 0.95);
    // It lies on the ground: nothing of it stands higher than the egg's ankle.
    const y = front ? r(-0.02, 0.07) : r(-0.09, 0.02);
    const rx = r(0.16, 0.36) * (1 - Math.abs(x) * 0.35);
    const ry = rx * r(0.16, 0.3);
    const a = r(0.045, 0.12) * (1 - Math.abs(x) / 1.25);
    const c = Math.round(r(64, 96));
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, `rgba(${c},${c + Math.round(r(14, 26))},${c + Math.round(r(12, 24))},${a.toFixed(3)})`);
    g.addColorStop(1, "rgba(70,90,88,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
    ctx.restore();
  }
}
