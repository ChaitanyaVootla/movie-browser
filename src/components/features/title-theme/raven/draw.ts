/**
 * Drawing the raven from a pose. Our own drawing: a side view built from the
 * bird's real parts (heavy bill feathered at the base, shaggy throat, layered
 * folded wing, wedge tail, feathered thighs), a head that is a small 3D ball
 * so it can turn through a front view, and two wings that open and beat.
 *
 * Space: the caller has transformed the context so the ORIGIN is the feet
 * (the perch point), one unit is one body length, the bird faces +x and y is
 * down. Mirror the context to face left. Black on a near-black hero needs
 * light: a cold rim along everything that faces up.
 */

import { projectHead, type HeadPose } from "./head";

export interface RavenPose {
  /** Body axis above the horizontal, rad (perched about 0.44, level flight 0.1, the landing flare 1.0). */
  bodyAngle: number;
  /** 0..1: legs bent, body low (before the jump, after the landing). */
  crouch: number;
  head: HeadPose;
  /** 0 = at rest, 1 = stretched forward (flight). */
  neck: number;
  /** 0..1: the pale third eyelid. */
  blink: number;
  /** 0..1: feathers puffed out. */
  ruffle: number;
  /** 0 = folded, 1 = open. */
  wing: number;
  /** Wing elevation, rad (+ = up). */
  flap: number;
  /** 0..1: the hand swept back (the upstroke). */
  fold: number;
  /** 0..1 */
  tailFan: number;
  /** Tail lifted from the body axis, rad. */
  tailAngle: number;
  /** 0 = standing, 1 = tucked up (flight), -1 = reaching for the perch. */
  legs: number;
}

export const PERCHED: RavenPose = {
  bodyAngle: 0.44,
  crouch: 0,
  head: { yaw: 0.55, pitch: 0, tilt: 0 },
  neck: 0,
  blink: 0,
  ruffle: 0,
  wing: 0,
  flap: 0,
  fold: 0,
  tailFan: 0,
  tailAngle: 0.25,
  legs: 0,
};

/** How far the drawing reaches from the feet, in body lengths (for sizing the canvas). */
export const REACH = { left: 1.9, right: 1.9, up: 2.6, down: 1.2 };

type Ctx = CanvasRenderingContext2D;
type V = readonly [number, number];

const RIM = (a: number) => `rgba(158, 186, 226, ${a.toFixed(3)})`;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** A feather blade from root to tip (a leaf, widest at 45%). */
function blade(ctx: Ctx, r: V, t: V, half: number): void {
  const dx = t[0] - r[0];
  const dy = t[1] - r[1];
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * half;
  const ny = (dx / len) * half;
  const mx = r[0] + dx * 0.45;
  const my = r[1] + dy * 0.45;
  ctx.beginPath();
  ctx.moveTo(r[0], r[1]);
  ctx.quadraticCurveTo(mx + nx * 1.5, my + ny * 1.5, t[0], t[1]);
  ctx.quadraticCurveTo(mx - nx * 1.5, my - ny * 1.5, r[0], r[1]);
  ctx.closePath();
}

function feather(ctx: Ctx, r: V, t: V, half: number, fill: string, edge: number): void {
  blade(ctx, r, t, half);
  ctx.fillStyle = fill;
  ctx.fill();
  if (edge > 0) {
    ctx.strokeStyle = RIM(edge);
    ctx.lineWidth = 0.011;
    ctx.stroke();
  }
}

/** One open wing. `near` = the wing on the viewer's side. */
function drawWing(ctx: Ctx, shoulder: V, back: V, pose: RavenPose, near: boolean): void {
  const open = pose.wing;
  const L = 1.62 * (0.22 + 0.78 * open);
  const side = near ? 1 : -1;
  const c = Math.cos(pose.flap);
  const s = Math.sin(pose.flap);
  // The span runs toward (or away from) the viewer; the camera sits a little above and ahead.
  const sx = c * -0.2 * side;
  const sy = c * 0.34 * side - s;
  const P = (u: number, v: number): V => [shoulder[0] + (sx * u + back[0] * v) * L, shoulder[1] + (sy * u + back[1] * v) * L];
  const fold = pose.fold;
  const wrist: V = [0.46 - 0.16 * fold, -0.05];
  const fill = near ? "#283349" : "#161d2b";
  const dark = near ? "#1e2739" : "#111723";
  const edge = near ? 0.38 : 0.16;
  // Secondaries: from the forearm straight back.
  for (let i = 0; i < 6; i++) {
    const k = i / 5;
    const root = P(lerp(0.06, wrist[0] - 0.03, k), 0.07);
    const tip = P(lerp(0.02, wrist[0] + 0.02, k), 0.4 - 0.03 * k);
    feather(ctx, root, tip, 0.056 * L, i % 2 ? fill : dark, edge * 0.7);
  }
  // Primaries: a fan from the wrist, the outer ones narrow and apart (the raven's "fingers").
  for (let i = 6; i >= 0; i--) {
    const k = i / 6; // 0 = outermost
    const g = lerp(0.1, 1.2, k) + fold * 0.95;
    const len = lerp(0.58, 0.44, k) * (k < 0.2 ? 0.93 : 1);
    const root = P(wrist[0] + 0.05 * (1 - k), wrist[1] + 0.05);
    const tip = P(wrist[0] + Math.cos(g) * len, wrist[1] + 0.04 + Math.sin(g) * len);
    feather(ctx, root, tip, lerp(0.03, 0.048, k) * L, i % 2 ? dark : fill, edge);
  }
  // The arm and its coverts over the feather roots.
  const a0 = P(0, -0.03);
  const a1 = P(wrist[0], wrist[1] - 0.02);
  const a2 = P(wrist[0] + 0.1, wrist[1] + 0.1);
  const a3 = P(wrist[0] - 0.05, 0.2);
  const a4 = P(0.02, 0.17);
  ctx.beginPath();
  ctx.moveTo(a0[0], a0[1]);
  ctx.lineTo(a1[0], a1[1]);
  ctx.quadraticCurveTo(P(wrist[0] + 0.12, wrist[1])[0], P(wrist[0] + 0.12, wrist[1])[1], a2[0], a2[1]);
  ctx.quadraticCurveTo(P(wrist[0], 0.2)[0], P(wrist[0], 0.2)[1], a3[0], a3[1]);
  ctx.lineTo(a4[0], a4[1]);
  ctx.closePath();
  ctx.fillStyle = near ? "#313e58" : "#1a2231";
  ctx.fill();
  // The leading edge catches the light.
  ctx.beginPath();
  ctx.moveTo(a0[0], a0[1]);
  ctx.lineTo(a1[0], a1[1]);
  ctx.quadraticCurveTo(P(wrist[0] + 0.12, wrist[1])[0], P(wrist[0] + 0.12, wrist[1])[1], a2[0], a2[1]);
  ctx.strokeStyle = RIM(near ? 0.55 : 0.22);
  ctx.lineWidth = 0.016;
  ctx.stroke();
  if (near) {
    // A row of covert tips.
    ctx.strokeStyle = RIM(0.16);
    ctx.lineWidth = 0.009;
    for (let i = 0; i < 6; i++) {
      const u = lerp(0.06, wrist[0], i / 5);
      const p = P(u, 0.19);
      ctx.beginPath();
      ctx.arc(p[0], p[1], 0.045 * L, 0.2, Math.PI - 0.2);
      ctx.stroke();
    }
  }
}

function drawTail(ctx: Ctx, base: V, angle: number, fan: number): void {
  for (const i of [-2, 2, -1, 1, 0]) {
    const a = angle + i * (0.05 + 0.22 * fan);
    const len = 0.56 - Math.abs(i) * 0.045 * (1 + fan);
    const tip: V = [base[0] - Math.cos(a) * len, base[1] + Math.sin(a) * len];
    feather(ctx, base, tip, 0.09, i === 0 ? "#1b2230" : "#131924", i === 0 || fan > 0.3 ? 0.28 : 0.14);
  }
}

function drawLeg(ctx: Ctx, hip: V, foot: V, legs: number, far: boolean): void {
  const knee: V = [lerp(hip[0], foot[0], 0.45) + 0.05, lerp(hip[1], foot[1], 0.5)];
  // Feathered thigh ("trousers").
  ctx.beginPath();
  ctx.moveTo(hip[0] - 0.13, hip[1] - 0.02);
  ctx.quadraticCurveTo(knee[0] - 0.1, knee[1], knee[0], knee[1] + 0.02);
  ctx.quadraticCurveTo(knee[0] + 0.07, knee[1] - 0.05, hip[0] + 0.14, hip[1] - 0.03);
  ctx.closePath();
  ctx.fillStyle = far ? "#0a0d12" : "#11161e";
  ctx.fill();
  if (legs > 0.75) return;
  const grey = far ? "#1b2027" : "#2c333e";
  ctx.strokeStyle = grey;
  ctx.lineCap = "round";
  ctx.lineWidth = 0.04;
  ctx.beginPath();
  ctx.moveTo(knee[0], knee[1]);
  ctx.lineTo(foot[0], foot[1] - 0.012);
  ctx.stroke();
  // Three toes forward, one back, claws over the edge.
  const grip = legs > 0.2 ? 0.6 : 1;
  ctx.lineWidth = 0.028;
  for (const [dx, dy, len] of [
    [1, 0.0, 0.15],
    [0.96, 0.05, 0.12],
    [-1, 0.02, 0.08],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(foot[0], foot[1] - 0.012);
    const ex = foot[0] + dx * len * grip;
    const ey = foot[1] - 0.012 + dy * len;
    ctx.lineTo(ex, ey);
    ctx.quadraticCurveTo(ex + dx * 0.03, ey + 0.005, ex + dx * 0.035, ey + 0.035);
    ctx.stroke();
  }
}

function drawEye(ctx: Ctx, x: number, y: number, r: number, squash: number, angle: number, blink: number, third: boolean): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(Math.max(0.3, squash), 1);
  // The bare skin around the eye, a shade paler than the feathers, so the eye reads on black.
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.32, 0, Math.PI * 2);
  ctx.fillStyle = third ? "#39424f" : "#2a313b";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  if (third) {
    // The third eye: pale, milky, wide open.
    const g = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
    g.addColorStop(0, "#e9f1fa");
    g.addColorStop(0.55, "#a9bfd6");
    g.addColorStop(1, "#51657c");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = "#05070a";
    ctx.fill();
  } else {
    const g = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
    g.addColorStop(0, "#020203");
    g.addColorStop(0.6, "#0b0806");
    g.addColorStop(1, "#3a2c22");
    ctx.fillStyle = g;
    ctx.fill();
  }
  if (blink > 0.02) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.02, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = "#8f9cad";
    ctx.fillRect(-r * 1.1, -r * 1.1, r * 2.2 * blink, r * 2.2);
    ctx.restore();
  } else {
    ctx.beginPath();
    ctx.arc(-r * 0.3, -r * 0.34, r * 0.24, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(235, 244, 255, 0.95)";
    ctx.fill();
  }
  ctx.restore();
}

function drawBill(ctx: Ctx, c: V, r: number, h: HeadPose): void {
  const p = (l: number, u: number, f: number): V => {
    const q = projectHead(h, l, u, f);
    return [c[0] + q.x * r, c[1] + q.y * r];
  };
  const base = p(0, -0.12, 0.78);
  const tip = p(0, -0.4, 2.55);
  const upv = p(0, 1, 0.8);
  let dx = tip[0] - base[0];
  let dy = tip[1] - base[1];
  const len = Math.hypot(dx, dy);
  const hgt = 0.6 * r;
  if (len < 0.3 * r) {
    // Pointing at (or away from) the viewer: a blunt wedge seen end on.
    const cx = (base[0] + tip[0]) / 2;
    const cy = (base[1] + tip[1]) / 2 + 0.12 * r;
    ctx.beginPath();
    ctx.moveTo(cx, cy - hgt * 0.95);
    ctx.quadraticCurveTo(cx + hgt * 0.7, cy - hgt * 0.2, cx + hgt * 0.12, cy + hgt * 0.75);
    ctx.lineTo(cx - hgt * 0.12, cy + hgt * 0.75);
    ctx.quadraticCurveTo(cx - hgt * 0.7, cy - hgt * 0.2, cx, cy - hgt * 0.95);
    ctx.closePath();
    ctx.fillStyle = "#0c0f14";
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx, cy - hgt * 0.85);
    ctx.lineTo(cx, cy + hgt * 0.5);
    ctx.strokeStyle = RIM(0.4);
    ctx.lineWidth = 0.014;
    ctx.stroke();
    return;
  }
  dx /= len;
  dy /= len;
  let nx = -dy;
  let ny = dx;
  if (nx * (upv[0] - base[0]) + ny * (upv[1] - base[1]) < 0) {
    nx = -nx;
    ny = -ny;
  }
  const top: V = [base[0] + nx * hgt, base[1] + ny * hgt];
  const bot: V = [base[0] - nx * hgt * 0.62, base[1] - ny * hgt * 0.62];
  const end: V = [tip[0] - nx * 0.05 * r, tip[1] - ny * 0.05 * r];
  ctx.beginPath();
  ctx.moveTo(top[0], top[1]);
  // The culmen: high and arched, hooking down at the tip.
  ctx.bezierCurveTo(
    base[0] + dx * len * 0.4 + nx * hgt * 1.12,
    base[1] + dy * len * 0.4 + ny * hgt * 1.12,
    base[0] + dx * len * 0.88 + nx * hgt * 0.7,
    base[1] + dy * len * 0.88 + ny * hgt * 0.7,
    end[0],
    end[1]
  );
  ctx.quadraticCurveTo(base[0] + dx * len * 0.55 - nx * hgt * 0.5, base[1] + dy * len * 0.55 - ny * hgt * 0.5, bot[0], bot[1]);
  ctx.closePath();
  const g = ctx.createLinearGradient(top[0], top[1], bot[0], bot[1]);
  g.addColorStop(0, "#39424f");
  g.addColorStop(0.35, "#161b22");
  g.addColorStop(1, "#07090c");
  ctx.fillStyle = g;
  ctx.fill();
  // The ridge catches the light; the gape is a dark line.
  ctx.beginPath();
  ctx.moveTo(top[0], top[1]);
  ctx.bezierCurveTo(
    base[0] + dx * len * 0.4 + nx * hgt * 1.12,
    base[1] + dy * len * 0.4 + ny * hgt * 1.12,
    base[0] + dx * len * 0.88 + nx * hgt * 0.7,
    base[1] + dy * len * 0.88 + ny * hgt * 0.7,
    end[0],
    end[1]
  );
  ctx.strokeStyle = RIM(0.6);
  ctx.lineWidth = 0.013;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(base[0] - nx * hgt * 0.1, base[1] - ny * hgt * 0.1);
  ctx.quadraticCurveTo(base[0] + dx * len * 0.6 + nx * hgt * 0.05, base[1] + dy * len * 0.6 + ny * hgt * 0.05, end[0] - dx * 0.1 * r, end[1] - dy * 0.1 * r);
  ctx.strokeStyle = "rgba(0, 0, 0, 0.75)";
  ctx.lineWidth = 0.011;
  ctx.stroke();
  // Bristles: the feathers that run down over the base of the bill.
  ctx.beginPath();
  ctx.moveTo(top[0] - dx * 0.1 * r, top[1] - dy * 0.1 * r);
  ctx.lineTo(base[0] + dx * len * 0.42 + nx * hgt * 0.72, base[1] + dy * len * 0.42 + ny * hgt * 0.72);
  ctx.lineTo(base[0] + dx * len * 0.2, base[1] + dy * len * 0.2);
  ctx.lineTo(base[0] - nx * hgt * 0.2, base[1] - ny * hgt * 0.2);
  ctx.closePath();
  ctx.fillStyle = "#141920";
  ctx.fill();
}

function drawHead(ctx: Ctx, c: V, r: number, pose: RavenPose): void {
  const h = pose.head;
  const fwd = projectHead(h, 0, 0, 1);
  const billBehind = fwd.z < -0.25;
  if (billBehind) drawBill(ctx, c, r, h);
  const rr = r * (1 + 0.06 * pose.ruffle);
  const g = ctx.createRadialGradient(c[0] - r * 0.1, c[1] - r * 0.7, r * 0.1, c[0], c[1], rr * 1.15);
  g.addColorStop(0, "#43526e");
  g.addColorStop(0.55, "#1e2533");
  g.addColorStop(1, "#10141b");
  ctx.beginPath();
  ctx.arc(c[0], c[1], rr, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  // Rim on the crown.
  ctx.beginPath();
  ctx.arc(c[0], c[1], rr - 0.006, Math.PI * 1.08, Math.PI * 1.86);
  ctx.strokeStyle = RIM(0.8);
  ctx.lineWidth = 0.017;
  ctx.stroke();
  if (!billBehind) drawBill(ctx, c, r, h);
  // Eyes: one each side, and the third on the forehead.
  const eyes: [number, number, number, boolean][] = [
    [0.84, 0.16, 0.4, false],
    [-0.84, 0.16, 0.4, false],
    [0, 0.76, 0.56, true],
  ];
  for (const [l, u, f, third] of eyes) {
    const q = projectHead(h, l, u, f);
    const depth = q.z / Math.hypot(l, u, f);
    if (depth < (third ? -0.05 : 0.12)) continue;
    const squash = third ? Math.max(0.42, Math.min(1, depth + 0.42)) : Math.min(1, depth + 0.15);
    drawEye(ctx, c[0] + q.x * r, c[1] + q.y * r, r * (third ? 0.27 : 0.21), squash, Math.atan2(q.y, q.x), pose.blink, third);
  }
}

/** Draws the raven. See the file header for the space the context must be in. */
export function drawRaven(ctx: Ctx, pose: RavenPose): void {
  const b = pose.bodyAngle;
  const ax = Math.cos(b);
  const ay = -Math.sin(b);
  const nx = -Math.sin(b);
  const ny = -Math.cos(b);
  const hip: V = [-0.02, -0.3 + 0.13 * pose.crouch];
  const B = (p: number, q: number): V => [hip[0] + ax * p + nx * q, hip[1] + ay * p + ny * q];
  const back: V = [-ax, -ay];
  const puff = 0.035 * pose.ruffle;
  const shoulder = B(0.34, 0.3);
  const open = pose.wing > 0.02;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  if (open) drawWing(ctx, [shoulder[0] + 0.05, shoulder[1] - 0.03], back, pose, false);
  drawTail(ctx, B(-0.44, 0.16), b - pose.tailAngle, pose.tailFan);

  // Legs: standing on the perch, tucked up, or reaching for it.
  const L = pose.legs;
  const stand: V = [0, 0];
  const tuck = B(-0.28, -0.07);
  const reach: V = [hip[0] + 0.16, hip[1] + 0.36];
  const foot: V = L >= 0 ? [lerp(stand[0], tuck[0], L), lerp(stand[1], tuck[1], L)] : [lerp(stand[0], reach[0], -L), lerp(stand[1], reach[1], -L)];
  drawLeg(ctx, [hip[0] + 0.07, hip[1]], [foot[0] + 0.08, foot[1]], L, true);

  // Body.
  const t0 = B(-0.5, 0.2);
  ctx.beginPath();
  ctx.moveTo(t0[0], t0[1]);
  let c1 = B(-0.2, 0.43 + puff);
  let p1 = B(0.42, 0.41 + puff);
  ctx.quadraticCurveTo(c1[0], c1[1], p1[0], p1[1]);
  c1 = B(0.8, 0.36);
  p1 = B(0.68, 0.0);
  ctx.quadraticCurveTo(c1[0], c1[1], p1[0], p1[1]);
  c1 = B(0.5, -0.3 - puff);
  p1 = B(0.0, -0.17 - puff);
  ctx.quadraticCurveTo(c1[0], c1[1], p1[0], p1[1]);
  c1 = B(-0.32, -0.08);
  p1 = B(-0.52, 0.08);
  ctx.quadraticCurveTo(c1[0], c1[1], p1[0], p1[1]);
  ctx.closePath();
  const top = B(0.2, 0.45);
  const bottom = B(0.2, -0.25);
  const bg = ctx.createLinearGradient(top[0], top[1], bottom[0], bottom[1]);
  bg.addColorStop(0, "#3b4963");
  bg.addColorStop(0.4, "#1d2432");
  bg.addColorStop(1, "#0f131a");
  ctx.fillStyle = bg;
  ctx.fill();

  // Neck and head. The head keeps its own level whatever the body does.
  const headC: V = [
    B(0.58, 0.36)[0] + lerp(0.11, 0.26, pose.neck) - 0.03 * pose.crouch,
    B(0.58, 0.36)[1] + lerp(-0.13, -0.03, pose.neck) + 0.06 * pose.crouch,
  ];
  const r = 0.19;
  const sc = B(0.48, 0.2);
  const ndx = headC[0] - sc[0];
  const ndy = headC[1] - sc[1];
  const nl = Math.hypot(ndx, ndy) || 1;
  const px = -ndy / nl;
  const py = ndx / nl;
  const r1 = 0.27 + puff;
  const r2 = r * 0.98;
  ctx.beginPath();
  ctx.moveTo(sc[0] + px * r1, sc[1] + py * r1);
  ctx.lineTo(headC[0] + px * r2, headC[1] + py * r2);
  ctx.lineTo(headC[0] - px * r2, headC[1] - py * r2);
  ctx.lineTo(sc[0] - px * r1, sc[1] - py * r1);
  ctx.closePath();
  ctx.fillStyle = "#1a202c";
  ctx.fill();

  // Rim along the back and the nape.
  ctx.beginPath();
  const b0 = B(-0.46, 0.215);
  const bc = B(-0.2, 0.43 + puff);
  const b1 = B(0.4, 0.412 + puff);
  ctx.moveTo(b0[0], b0[1]);
  ctx.quadraticCurveTo(bc[0], bc[1], b1[0], b1[1]);
  ctx.lineTo(headC[0] - px * r2 * 0.98, headC[1] - py * r2 * 0.98);
  ctx.strokeStyle = RIM(0.72);
  ctx.lineWidth = 0.017;
  ctx.stroke();

  // Throat hackles: the shaggy beard that makes it a raven.
  const th0: V = [headC[0] + r * 0.55, headC[1] + r * 0.85];
  const th1 = B(0.72, 0.12);
  for (let i = 0; i < 6; i++) {
    const k = i / 5;
    const root: V = [lerp(th0[0], th1[0], k) - 0.04, lerp(th0[1], th1[1], k) - 0.03];
    const len = (0.13 + 0.04 * Math.sin(i * 2.3)) * (1 + 0.7 * pose.ruffle);
    const a = 1.15 + k * 0.2 - 0.35 * pose.ruffle;
    const tip: V = [root[0] + Math.cos(a) * len, root[1] + Math.sin(a) * len];
    feather(ctx, [root[0] - 0.03, root[1] - 0.05], tip, 0.034, i % 2 ? "#1a212c" : "#222a37", 0);
  }

  drawHead(ctx, headC, r, pose);
  drawLeg(ctx, hip, foot, L, false);

  // The folded wing over the flank, its long tips lying on the tail.
  const folded = 1 - Math.min(1, pose.wing / 0.3);
  if (folded > 0.01) {
    ctx.save();
    ctx.globalAlpha = folded;
    for (let i = 5; i >= 0; i--) {
      const root = B(0.12 - i * 0.035, 0.31 - i * 0.05);
      const tip = B(-0.86 + i * 0.1, 0.19 - i * 0.03);
      feather(ctx, root, tip, 0.055, i % 2 ? "#151b27" : "#1f2737", i === 0 ? 0.5 : 0.22);
    }
    // Shoulder and coverts.
    const s0 = B(0.44, 0.3);
    const s1 = B(-0.05, 0.37 + puff);
    const s2 = B(-0.3, 0.22);
    const s3 = B(0.0, 0.02);
    const s4 = B(0.4, 0.06);
    ctx.beginPath();
    ctx.moveTo(s0[0], s0[1]);
    ctx.quadraticCurveTo(B(0.2, 0.42 + puff)[0], B(0.2, 0.42 + puff)[1], s1[0], s1[1]);
    ctx.quadraticCurveTo(B(-0.26, 0.34)[0], B(-0.26, 0.34)[1], s2[0], s2[1]);
    ctx.quadraticCurveTo(B(-0.16, 0.06)[0], B(-0.16, 0.06)[1], s3[0], s3[1]);
    ctx.quadraticCurveTo(B(0.26, -0.03)[0], B(0.26, -0.03)[1], s4[0], s4[1]);
    ctx.quadraticCurveTo(B(0.52, 0.16)[0], B(0.52, 0.16)[1], s0[0], s0[1]);
    ctx.closePath();
    const wg = ctx.createLinearGradient(s1[0], s1[1], s3[0], s3[1]);
    wg.addColorStop(0, "#3d4b66");
    wg.addColorStop(0.35, "#222b3d");
    wg.addColorStop(1, "#121722");
    ctx.fillStyle = wg;
    ctx.fill();
    // The blue-violet gloss of a raven's wing, and rows of covert tips.
    const sh = ctx.createLinearGradient(s0[0], s0[1], s2[0], s2[1]);
    sh.addColorStop(0, "rgba(70, 96, 160, 0)");
    sh.addColorStop(0.5, "rgba(84, 104, 178, 0.2)");
    sh.addColorStop(1, "rgba(96, 80, 160, 0)");
    ctx.fillStyle = sh;
    ctx.fill();
    ctx.strokeStyle = RIM(0.2);
    ctx.lineWidth = 0.009;
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 5 - row; i++) {
        const p = B(0.3 - i * 0.11 - row * 0.03, 0.31 - row * 0.085 - i * 0.012);
        ctx.beginPath();
        ctx.arc(p[0], p[1], 0.05, Math.PI * 0.55 + b, Math.PI * 1.35 + b, true);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  if (open) drawWing(ctx, shoulder, back, pose, true);
}
