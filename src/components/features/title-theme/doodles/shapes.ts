/**
 * The doodles, as a hand would draw them with a crayon: each is a list of
 * strokes (in the order the hand draws them) in layer coordinates (CSS px
 * relative to the prop's layer). Our own drawings, wordless on purpose.
 * Pure geometry; the hand's wobble is added here once per doodle (seeded), the
 * "boil" is added at paint time.
 */

import { arcLengths, between, createRng, densify, wobble, type Pt, type Rng } from "./pen";

export type Ink = "red" | "white";

export interface Stroke {
  pts: Pt[];
  ink: Ink;
  /** Line weight multiplier (1 = the crayon's width). */
  weight: number;
}

export type StickPose = "wave-a" | "wave-b" | "rest" | "cover";

const TAU = Math.PI * 2;

/** Straight segments between corners, resampled (keeps the corners sharp). */
export function polyline(ctrl: readonly Pt[], step = 3): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < ctrl.length - 1; i++) {
    const a = ctrl[i];
    const b = ctrl[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let j = 0; j < n; j++) out.push([a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n]);
  }
  if (ctrl.length) out.push(ctrl[ctrl.length - 1]);
  return out;
}

/** Control points round an ellipse, from angle a0 through `sweep` radians. */
function ellipse(cx: number, cy: number, rx: number, ry: number, rot: number, a0: number, sweep: number, n: number): Pt[] {
  const out: Pt[] = [];
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  for (let i = 0; i <= n; i++) {
    const a = a0 + (sweep * i) / n;
    const x = rx * Math.cos(a);
    const y = ry * Math.sin(a);
    out.push([cx + x * c - y * s, cy + x * s + y * c]);
  }
  return out;
}

function stroke(pts: Pt[], ink: Ink = "red", weight = 1): Stroke {
  return { pts, ink, weight };
}

/** Rotates points about a centre. */
function rotate(pts: readonly Pt[], cx: number, cy: number, angle: number): Pt[] {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return pts.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]);
}

/** A hand's heart: one line round, starting at the dip, with a little overshoot past the start. */
export function heartStrokes(cx: number, top: number, w: number, h: number, rng: Rng, fat = 2.2): Stroke[] {
  const ctrl: Pt[] = [];
  const t0 = -between(rng, 0.05, 0.18);
  const t1 = TAU + between(rng, 0.18, 0.34);
  const n = 34;
  const lean = between(rng, -0.07, 0.05);
  for (let i = 0; i <= n; i++) {
    const t = t0 + ((t1 - t0) * i) / n;
    const st = Math.sin(t);
    const lobe = st < 0 ? 1.04 : 0.98; // one lobe a bit bigger: a hand, not a font
    const x = Math.sign(st) * Math.pow(Math.abs(st), fat) * lobe;
    const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    ctrl.push([cx + (x * w) / 2, top + ((y + 12) / 29) * h]);
  }
  return [stroke(rotate(densify(ctrl), cx, top + h * 0.45, lean))];
}

/**
 * An arrow with a curly tail: a pigtail loop at `s`, a swoop through `via`, the
 * head at `e`. `r` is the loop's radius.
 */
export function arrowStrokes(s: Pt, via: readonly Pt[], e: Pt, r: number, head: number, rng: Rng): Stroke[] {
  const k = via[0] ?? e;
  const dx = k[0] - s[0];
  const dy = k[1] - s[1];
  const len = Math.hypot(dx, dy) || 1;
  const d: Pt = [dx / len, dy / len];
  // The loop curls away from the side the shaft bends to.
  const side = d[0] * (e[1] - s[1]) - d[1] * (e[0] - s[0]) > 0 ? -1 : 1;
  const perp: Pt = [-d[1] * side, d[0] * side];
  const ctrl: Pt[] = [];
  const turns = between(rng, 1.05, 1.2);
  const a0 = Math.atan2(-perp[1], -perp[0]);
  const n = 12;
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const cx = s[0] + perp[0] * r + d[0] * f * r * 1.1;
    const cy = s[1] + perp[1] * r + d[1] * f * r * 1.1;
    const a = a0 - side * TAU * turns * f;
    ctrl.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  ctrl.push(...via, e);
  const shaft = densify(ctrl);
  // The head: back along the incoming line, two wings, one stroke.
  const before = shaft[Math.max(0, shaft.length - 6)];
  const tx = e[0] - before[0];
  const ty = e[1] - before[1];
  const tl = Math.hypot(tx, ty) || 1;
  const back = Math.atan2(-ty / tl, -tx / tl);
  const spread = between(rng, 0.42, 0.55);
  const w1: Pt = [e[0] + head * Math.cos(back + spread), e[1] + head * Math.sin(back + spread)];
  const w2: Pt = [e[0] + head * 1.08 * Math.cos(back - spread), e[1] + head * 1.08 * Math.sin(back - spread)];
  return [stroke(shaft), stroke(polyline([w1, e, w2]))];
}

/**
 * A tiny stick-figure Deadpool standing on (fx, fy): round head, white eyes,
 * two swords crossed behind the back, one hand on the hip and one waving (or,
 * `cover`, both hands over his eyes). `H` is his height.
 */
export function stickmanStrokes(fx: number, fy: number, H: number, pose: StickPose): Stroke[] {
  const r = H * 0.14;
  const hx = fx;
  const hy = fy - H + r;
  const neck: Pt = [fx + H * 0.01, hy + r];
  const hip: Pt = [fx - H * 0.01, fy - H * 0.37];
  const sh: Pt = [fx + H * 0.005, fy - H * 0.66];
  const out: Stroke[] = [];
  // Head: a loop with a little overshoot.
  out.push(stroke(densify(ellipse(hx, hy, r, r * 1.08, 0.1, -2.2, TAU * 1.08, 12))));
  if (pose !== "cover") {
    // The mask's eyes: white, slanting up at the outer corners.
    out.push(stroke(densify([[hx - r * 0.1, hy + r * 0.12], [hx - r * 0.42, hy + r * 0.02], [hx - r * 0.62, hy - r * 0.26]], 1.5), "white", 1));
    out.push(stroke(densify([[hx + r * 0.1, hy + r * 0.12], [hx + r * 0.42, hy + r * 0.02], [hx + r * 0.62, hy - r * 0.26]], 1.5), "white", 1));
  }
  out.push(stroke(densify([neck, [fx + H * 0.025, fy - H * 0.55], hip])));
  // Legs: one stroke down, up, down, with little feet.
  out.push(stroke(polyline([[fx - H * 0.2, fy], [fx - H * 0.15, fy - H * 0.01], hip, [fx + H * 0.13, fy - H * 0.01], [fx + H * 0.2, fy]])));
  // Arms.
  if (pose === "cover") {
    // See no evil: elbows out wide, forearms up, a scribbled mitt over each eye.
    for (const sx of [-1, 1]) {
      const eye: Pt = [hx + sx * r * 0.42, hy - r * 0.02];
      out.push(stroke(densify([sh, [fx + sx * H * 0.3, fy - H * 0.54], [eye[0] + sx * r * 0.55, eye[1] + r * 0.55]])));
      const spiral: Pt[] = [];
      for (let i = 0; i <= 14; i++) {
        const a = sx * (i / 14) * TAU * 2.2;
        const rr = r * (0.56 - 0.38 * (i / 14));
        spiral.push([eye[0] + rr * Math.cos(a), eye[1] + rr * 0.9 * Math.sin(a)]);
      }
      out.push(stroke(densify(spiral, 1.5), "red", 0.95));
    }
  } else {
    out.push(stroke(densify([sh, [fx - H * 0.17, fy - H * 0.5], [fx - H * 0.05, fy - H * 0.39]])));
    const swing = pose === "wave-a" ? -0.32 : pose === "wave-b" ? 0.3 : -0.1;
    const elbow: Pt = [fx + H * 0.33, fy - H * 0.56];
    const fore = H * 0.24;
    const a = -Math.PI / 2 + 0.3 + swing;
    const hand: Pt = [elbow[0] + fore * Math.cos(a), elbow[1] + fore * Math.sin(a)];
    out.push(stroke(densify([sh, elbow, hand])));
    // An open hand: three short fingers.
    for (const f of [-0.55, 0, 0.55]) {
      const fa = a + f;
      out.push(stroke(polyline([hand, [hand[0] + r * 0.55 * Math.cos(fa), hand[1] + r * 0.55 * Math.sin(fa)]], 1.5), "red", 0.8));
    }
    if (pose !== "rest") {
      // Wave marks beside the hand.
      const mx = hand[0] + r * 1.1 * (pose === "wave-a" ? 1 : 1.2);
      const my = hand[1] + r * 0.1;
      out.push(stroke(densify(ellipse(mx, my, r * 0.9, r * 1.1, 0, -0.9, 1.6, 5), 1.5), "red", 0.75));
      out.push(stroke(densify(ellipse(mx - r * 0.1, my, r * 1.55, r * 1.75, 0, -0.75, 1.4, 5), 1.5), "red", 0.75));
    }
  }
  // Two katanas on his back: long handles rising from behind the shoulders, past the
  // head, each with its guard low by the shoulder.
  for (const sx of [-1, 1]) {
    const base: Pt = [fx + sx * H * 0.15, fy - H * 0.6];
    const end: Pt = [fx + sx * H * 0.34, fy - H * 1.1];
    out.push(stroke(polyline([base, end], 2), "red", 1.15));
    const dx = end[0] - base[0];
    const dy = end[1] - base[1];
    const len = Math.hypot(dx, dy) || 1;
    const gx = base[0] + dx * 0.34;
    const gy = base[1] + dy * 0.34;
    const q = r * 0.55;
    out.push(stroke(polyline([[gx - (dy / len) * q, gy + (dx / len) * q], [gx + (dy / len) * q, gy - (dx / len) * q]], 1.5), "red", 1.05));
  }
  return out;
}

/** A small unicorn facing right in the box (x, y, w, h): horn and sparkle in white. */
export function unicornStrokes(x: number, y: number, w: number, h: number): Stroke[] {
  const P = (u: number, v: number): Pt => [x + u * w, y + v * h];
  const out: Stroke[] = [];
  // Body: a bean, one loop.
  out.push(stroke(densify(ellipse(x + 0.4 * w, y + 0.57 * h, 0.24 * w, 0.14 * h, -0.04, Math.PI * 0.85, TAU * 1.06, 14))));
  // Neck, head and snout in one line, back of the neck down to the chest.
  out.push(stroke(densify([P(0.54, 0.46), P(0.62, 0.3), P(0.7, 0.16), P(0.8, 0.13), P(0.92, 0.22), P(0.94, 0.3), P(0.86, 0.33), P(0.76, 0.32), P(0.7, 0.42), P(0.63, 0.57)])));
  // Legs.
  for (const [u, lean] of [[0.24, -0.02], [0.33, 0.02], [0.49, -0.015], [0.58, 0.025]] as const) {
    out.push(stroke(densify([P(u, 0.68), P(u + lean, 0.84), P(u + lean * 0.5, 0.98)])));
  }
  // Mane: scallops down the back of the neck.
  out.push(stroke(densify([P(0.72, 0.12), P(0.64, 0.12), P(0.66, 0.2), P(0.58, 0.22), P(0.6, 0.31), P(0.52, 0.33), P(0.54, 0.42)])));
  // Tail: a curl.
  out.push(stroke(densify([P(0.17, 0.5), P(0.09, 0.47), P(0.05, 0.56), P(0.08, 0.66), P(0.03, 0.76)])));
  // Eye.
  out.push(stroke(polyline([P(0.8, 0.2), P(0.815, 0.215)], 1), "red", 1.1));
  // Horn, white: a thin cone with two spiral ticks.
  out.push(stroke(polyline([P(0.74, 0.14), P(0.87, -0.1), P(0.83, 0.15)], 2), "white", 1));
  out.push(stroke(polyline([P(0.78, 0.08), P(0.835, 0.07)], 1), "white", 0.8));
  out.push(stroke(polyline([P(0.8, 0.02), P(0.845, 0.01)], 1), "white", 0.8));
  return out;
}

/** A scribbled five-point star (drawn once round, then half again) with white sparkle ticks. */
export function starStrokes(cx: number, cy: number, R: number, rng: Rng): Stroke[] {
  const tilt = between(rng, -0.12, 0.12);
  const pts = (scale: number, start: number, count: number, rot: number): Pt[] => {
    const out: Pt[] = [];
    for (let i = 0; i <= count; i++) {
      const k = start + i;
      const a = -Math.PI / 2 + tilt + rot + ((k * 4 * Math.PI) / 5);
      const rr = R * scale * (0.94 + 0.12 * ((k * 7919) % 5) / 5);
      out.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]);
    }
    return out;
  };
  const out: Stroke[] = [stroke(polyline(pts(1, 0, 5, 0))), stroke(polyline(pts(0.88, 2, 3, 0.07)), "red", 0.85)];
  for (const a of [-0.35, 0.25, 2.6]) {
    const r0 = R * 1.3;
    const r1 = R * 1.62;
    out.push(stroke(polyline([[cx + r0 * Math.cos(a), cy + r0 * Math.sin(a)], [cx + r1 * Math.cos(a), cy + r1 * Math.sin(a)]], 1.5), "white", 0.85));
  }
  return out;
}

/** A crown sitting on (bx, by) (the middle of its base), tipped at an angle, with white gems. */
export function crownStrokes(bx: number, by: number, w: number, h: number, tilt: number): Stroke[] {
  const P = (u: number, v: number): Pt => [bx + u * w, by - v * h];
  const outline = polyline([P(-0.5, 0.02), P(-0.52, 0.72), P(-0.26, 0.34), P(0.01, 1), P(0.25, 0.34), P(0.5, 0.78), P(0.49, 0), P(-0.53, -0.02)]);
  const out: Stroke[] = [stroke(rotate(outline, bx, by, tilt))];
  for (const [u, v] of [[-0.52, 0.84], [0.01, 1.13], [0.5, 0.9]] as const) {
    const [gx, gy] = P(u, v);
    out.push(stroke(rotate(densify(ellipse(gx, gy, w * 0.06, w * 0.06, 0, 0, TAU * 1.1, 6), 1.5), bx, by, tilt), "white", 0.85));
  }
  return out;
}

/** A body count: four strokes and a slash, then two more. */
export function tallyStrokes(x: number, y: number, mh: number, rng: Rng): Stroke[] {
  const out: Stroke[] = [];
  const gap = mh * 0.3;
  let cx = x;
  for (const group of [5, 2]) {
    const marks = Math.min(4, group);
    const start = cx;
    for (let i = 0; i < marks; i++) {
      const lean = between(rng, -0.08, 0.1) * mh;
      out.push(stroke(polyline([[cx + lean, y + between(rng, -0.04, 0.05) * mh], [cx, y + mh + between(rng, -0.05, 0.04) * mh]])));
      cx += gap;
    }
    if (group === 5) {
      out.push(stroke(polyline([[start - gap * 0.6, y + mh * 0.78], [cx - gap * 0.35, y + mh * 0.18]])));
      cx += gap * 1.6;
    }
  }
  return out;
}

/** Two katanas crossed, handles up: thick wrapped grips, wide guards, slim curved blades. */
export function katanaStrokes(x: number, y: number, w: number, h: number): Stroke[] {
  const out: Stroke[] = [];
  for (const sx of [1, -1]) {
    const top: Pt = sx > 0 ? [x + w * 0.06, y + h * 0.02] : [x + w * 0.94, y + h * 0.04];
    const tip: Pt = sx > 0 ? [x + w * 0.95, y + h * 0.98] : [x + w * 0.05, y + h * 0.96];
    const len = Math.hypot(tip[0] - top[0], tip[1] - top[1]) || 1;
    const ux = (tip[0] - top[0]) / len;
    const uy = (tip[1] - top[1]) / len;
    const at = (f: number): Pt => [top[0] + ux * len * f, top[1] + uy * len * f];
    // Grip: heavy, with white wrap ticks.
    out.push(stroke(polyline([top, at(0.27)], 2), "red", 1.55));
    for (const f of [0.07, 0.14, 0.21]) {
      const [hx, hy] = at(f);
      const q = w * 0.055;
      out.push(stroke(polyline([[hx + uy * q, hy - ux * q], [hx - uy * q, hy + ux * q]], 1), "white", 0.7));
    }
    // Guard.
    const [gx, gy] = at(0.3);
    const half = w * 0.13;
    out.push(stroke(polyline([[gx + uy * half, gy - ux * half], [gx - uy * half, gy + ux * half]], 1.5), "red", 1.2));
    // Blade: a slight curve.
    const [mx, my] = at(0.66);
    out.push(stroke(densify([at(0.33), [mx - uy * sx * w * 0.035, my + ux * sx * w * 0.035], tip], 2.5), "red", 0.85));
  }
  return out;
}

/** Scribbled out: three quick zigzags over the box, each at its own slant. */
export function scribbleStrokes(x: number, y: number, w: number, h: number, rng: Rng): Stroke[] {
  const out: Stroke[] = [];
  for (let pass = 0; pass < 3; pass++) {
    const zig = 5 + Math.floor(rng() * 3);
    const ctrl: Pt[] = [];
    const slant = between(rng, -0.25, 0.25);
    for (let i = 0; i <= zig; i++) {
      const v = (i + between(rng, -0.2, 0.2)) / zig;
      const left = i % 2 === 0;
      const u = left ? between(rng, -0.04, 0.12) : between(rng, 0.88, 1.04);
      ctrl.push([x + u * w, y + (0.04 + v * 0.92) * h + slant * (u - 0.5) * h]);
    }
    out.push(stroke(polyline(pass % 2 ? ctrl.reverse() : ctrl, 4), "red", 1.05));
  }
  return out;
}

/**
 * Scribbled out along a line (for a long, thin doodle like the arrow, whose box would
 * cover the buttons it points at): zigzags that follow the line, there and back.
 */
export function scribbleAlong(pts: readonly Pt[], amp: number, rng: Rng): Stroke[] {
  const s = arcLengths(pts);
  const len = s[s.length - 1];
  const out: Stroke[] = [];
  for (let pass = 0; pass < 2; pass++) {
    const ctrl: Pt[] = [];
    const step = between(rng, 8, 11);
    let side = pass ? -1 : 1;
    let j = 0;
    for (let d = 0; d <= len; d += step) {
      while (j < s.length - 2 && s[j + 1] < d) j++;
      const a = pts[j];
      const b = pts[j + 1] ?? a;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const f = Math.min(1, Math.max(0, (d - s[j]) / l));
      const x = a[0] + (b[0] - a[0]) * f;
      const y = a[1] + (b[1] - a[1]) * f;
      const k = amp * between(rng, 0.7, 1.15) * side;
      ctrl.push([x - ((b[1] - a[1]) / l) * k, y + ((b[0] - a[0]) / l) * k]);
      side = -side;
    }
    out.push(stroke(polyline(pass ? ctrl.reverse() : ctrl, 4), "red", 1));
  }
  return out;
}

/** The hand's own unsteadiness, applied once per doodle: lines are never straight. */
export function handed(strokes: readonly Stroke[], seed: number, scale: number): Stroke[] {
  const rng = createRng(seed);
  return strokes.map((s, i) => ({
    ...s,
    pts: wobble(s.pts, (seed + i * 131 + Math.floor(rng() * 1000)) >>> 0, 1.3 * scale, 0.45 * scale),
  }));
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The bounding box of strokes. */
export function boundsOf(strokes: readonly Stroke[]): Box {
  let l = Infinity;
  let t = Infinity;
  let r = -Infinity;
  let b = -Infinity;
  for (const s of strokes)
    for (const [x, y] of s.pts) {
      if (x < l) l = x;
      if (y < t) t = y;
      if (x > r) r = x;
      if (y > b) b = y;
    }
  if (!Number.isFinite(l)) return { x: 0, y: 0, w: 0, h: 0 };
  return { x: l, y: t, w: r - l, h: b - t };
}

/** Total line length (drives how long the hand takes). */
export function inkLength(strokes: readonly Stroke[]): number {
  let n = 0;
  for (const s of strokes) for (let i = 1; i < s.pts.length; i++) n += Math.hypot(s.pts[i][0] - s.pts[i - 1][0], s.pts[i][1] - s.pts[i - 1][1]);
  return n;
}
