/** Five of the ten hands: chalk, wax crayon, wet brush, spray can, fountain pen. Pure but for the 2D sheets. */
import { along, each, flush, lit, mix, PAD_X, PAD_Y, put, sheet, slope, step, strength, STROKES, unit, type Board, type Ctx, type Rgb } from "./board";
import { at } from "./noise";

export type Hand = (b: Board) => Generator<void, Uint8ClampedArray, void>;

const grey = (v: number, a = 1) => `rgba(255,255,255,${(v * a).toFixed(3)})`;

/** Back and forth across one letter, the way one fills a shape: `turn` in radians. */
function scribble(ctx: Ctx, b: Board, [x0, x1]: readonly [number, number], o: { turn: number; gap: number; width: number; wobble: number; hairs: number }): void {
  const [cx, cy] = [PAD_X + (x0 + x1) / 2, PAD_Y + b.inkH / 2];
  const reach = Math.hypot(x1 - x0, b.inkH) / 2 + 10;
  const [ux, uy] = [Math.cos(o.turn), Math.sin(o.turn)];
  const r = () => (b.random() - 0.5) * 2 * o.wobble;
  ctx.save();
  ctx.beginPath();
  ctx.rect(PAD_X + x0 - 12, 0, x1 - x0 + 24, b.h);
  ctx.clip();
  for (let s = -reach, side = 1; s < reach; s += o.gap * (0.75 + b.random() * 0.5), side = -side) {
    const a = [cx - uy * s - ux * reach * side + r(), cy + ux * s - uy * reach * side + r()];
    const m = [cx - uy * (s + o.gap * 0.25) + 2 * r(), cy + ux * (s + o.gap * 0.25) + 2 * r()];
    const e = [cx - uy * (s + o.gap * 0.5) + ux * reach * side + r(), cy + ux * (s + o.gap * 0.5) + uy * reach * side + r()];
    for (let k = 0; k < o.hairs; k++) {
      const off = ((k + 0.5) / o.hairs - 0.5) * o.width;
      const [ox, oy] = [-uy * off, ux * off];
      ctx.strokeStyle = grey(0.45 + 0.55 * b.random());
      ctx.lineWidth = (o.width / o.hairs) * 1.35;
      ctx.beginPath();
      ctx.moveTo(a[0] + ox, a[1] + oy);
      ctx.quadraticCurveTo(m[0] + ox, m[1] + oy, e[0] + ox, e[1] + oy);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Fat chalk on a school slate, in a few broad strokes; the dust hangs below them. */
export function* chalk(b: Board): Generator<void, Uint8ClampedArray, void> {
  const { grain: g, d } = b;
  const ctx = sheet(b);
  for (const [i, l] of b.letters.entries()) {
    scribble(ctx, b, l, { turn: -1.02 + 0.12 * Math.sin(i * 2.4), gap: 19, width: 21, wobble: 5, hairs: 3 });
    flush(ctx);
    yield;
  }
  const drawn = yield* strength(b, ctx);
  yield;
  const out = new Uint8ClampedArray(b.w * b.h * 4);
  yield* each(b, (x, y, i) => {
    const edge = d[i] + (at(g.mid, x, y) - 0.5) * 7;
    const rim = 1 - unit(Math.abs(edge - 5) / 6);
    const press = step(-2.5, 1.5, edge) * Math.max(0.3 + 0.7 * drawn[i], rim);
    // Coarse: the slate shows as spots one can count.
    const tooth = at(g.mid, x + 90, y) * 0.62 + at(g.fine, x, y) * 0.38;
    const laid = unit((tooth - (0.78 - press * 0.68)) * 4.6) * step(0.02, 0.2, press);
    const dust = 0.34 * step(-26, 0, edge) * step(0.35, 0.75, at(g.mid, x * 2, y >> 1));
    const slate = mix([44, 60, 70], [70, 88, 98], at(g.soft, x, y) * 0.7 + 0.3 * at(g.hair, x, y));
    put(out, i, mix(mix(slate, [206, 214, 214], dust), [255, 253, 244], laid), 1, Math.max(laid, dust));
  });
  return out;
}

const WAX: readonly Rgb[] = [[244, 78, 58], [255, 210, 52], [84, 176, 246], [122, 206, 92], [255, 142, 54]];

/** A child's wax crayons, a new colour for every letter, on black paper. */
export function* crayon(b: Board): Generator<void, Uint8ClampedArray, void> {
  const { grain: g, d } = b;
  const ctx = sheet(b);
  for (const [i, l] of b.letters.entries()) {
    scribble(ctx, b, l, { turn: [-0.62, 1.1, -0.5, 0.75, -0.7][i % 5], gap: 20, width: 21, wobble: 7, hairs: 4 });
    flush(ctx);
    yield;
  }
  const drawn = yield* strength(b, ctx);
  const wax = new Float32Array(b.w * b.h);
  yield* each(b, (x, y, i) => {
    const edge = d[i] + (at(g.soft, x * 2, y * 2) - 0.45) * 20;
    const line = 1 - unit(Math.abs(d[i] - 3 + (at(g.soft, x * 2 + 99, y * 2) - 0.5) * 13) / 5.5);
    const press = Math.max(step(-3, 2, edge) * (0.2 + 0.8 * drawn[i]), line * 1.1);
    const tooth = at(g.fine, x, y) * 0.34 + at(g.mid, x, y) * 0.66;
    wax[i] = unit((tooth - (0.76 - press * 0.68)) * 3.4) * step(0.03, 0.3, press) * (0.5 + 0.5 * press);
  });
  const out = new Uint8ClampedArray(b.w * b.h * 4);
  const owner = Uint8Array.from({ length: b.w }, (_, x) => Math.max(0, b.letters.findIndex(([, e], k) => x - PAD_X < (k + 1 < b.letters.length ? (e + b.letters[k + 1][0]) / 2 : Infinity))));
  yield* each(b, (x, y, i) => {
    const [sx, sy] = slope(b, wax, x, y, i);
    const light = lit(sx * 0.62, sy * 0.62);
    const paper = 26 + 18 * at(g.hair, y, x) + 8 * at(g.fine, x, y);
    const c = WAX[owner[x] % WAX.length];
    // Where the wax lies thick it shines.
    const shine = 70 * step(0.78, 1, light) * wax[i];
    const t = unit(wax[i] * 1.5);
    const w = 0.42 + 0.95 * light;
    out[i * 4] = paper * (1 - t) + (c[0] * w + shine) * t;
    out[i * 4 + 1] = paper * 0.98 * (1 - t) + (c[1] * w + shine) * t;
    out[i * 4 + 2] = paper * 0.96 * (1 - t) + (c[2] * w + shine) * t;
    out[i * 4 + 3] = t * 255;
  });
  return out;
}

/** One pull of a loaded brush after the other; it still runs. */
export function* brush(b: Board): Generator<void, Uint8ClampedArray, void> {
  const { grain: g } = b;
  const ctx = sheet(b);
  ctx.lineCap = "butt";
  for (const [s, stroke] of STROKES.entries()) {
    const path = along(stroke.line, 5);
    ctx.strokeStyle = grey(0.4);
    ctx.lineWidth = stroke.half * 1.85;
    ctx.beginPath();
    path.slice(2, Math.floor(path.length * 0.86)).forEach((p) => ctx.lineTo(PAD_X + p.x, PAD_Y + p.y));
    ctx.stroke();
    const bristles = Math.round(stroke.half * 1.7);
    for (let k = 0; k < bristles; k++) {
      const u = ((k + b.random()) / bristles) * 2 - 1;
      const tone = 0.3 + 0.7 * at(g.mid, k * 2 + s * 40, s * 17 + 5);
      const from = Math.floor(path.length * 0.05 * b.random() * (0.5 + Math.abs(u)));
      const till = path.length - Math.floor(path.length * (0.02 + 0.2 * b.random() ** 2 + 0.05 * Math.abs(u)));
      ctx.lineWidth = 1.6 + 4.4 * b.random() ** 2;
      ctx.strokeStyle = grey(tone, 0.72);
      ctx.beginPath();
      for (let i = from; i < till; i++) {
        const p = path[i];
        const half = stroke.half * (1 + 0.1 * Math.sin(i * 0.11 + s)) * (0.96 + 0.05 * u);
        const [x, y] = [PAD_X + p.x - p.dy * u * half, PAD_Y + p.y + p.dx * u * half + (b.random() - 0.5) * 0.5];
        if (i === from) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    flush(ctx);
    yield;
  }
  // It was too much paint: runs from the lower edges.
  ctx.lineCap = "round";
  for (const [x, y, long, r] of [[62, 184, 26, 3], [118, 192, 40, 3.6], [246, 190, 34, 3.4], [330, 118, 30, 2.6], [466, 188, 24, 3], [548, 188, 41, 3.8], [655, 190, 30, 3], [738, 34, 40, 2.8], [782, 190, 36, 3.6], [846, 36, 24, 2.4]]) {
    const run = ctx.createLinearGradient(0, PAD_Y + y, 0, PAD_Y + y + long);
    run.addColorStop(0, grey(0.9));
    run.addColorStop(0.7, grey(0.7));
    run.addColorStop(1, grey(1));
    ctx.strokeStyle = run;
    ctx.lineWidth = r * 1.7;
    ctx.beginPath();
    ctx.moveTo(PAD_X + x, PAD_Y + y - 8);
    ctx.lineTo(PAD_X + x + 0.6, PAD_Y + y + long - r);
    ctx.stroke();
    ctx.fillStyle = grey(1);
    ctx.beginPath();
    ctx.ellipse(PAD_X + x + 0.6, PAD_Y + y + long - r, r * 1.5, r * 2.1, 0, 0, 7);
    ctx.fill();
  }
  const paint = yield* strength(b, ctx);
  yield;
  const out = new Uint8ClampedArray(b.w * b.h * 4);
  yield* each(b, (x, y, i) => {
    const [sx, sy] = slope(b, paint, x, y, i);
    const light = lit(sx * 2.1, sy * 2.1);
    const wall = mix([22, 26, 34], [40, 46, 58], at(g.soft, x, y) * 0.7 + at(g.fine, x, y) * 0.3);
    const t = step(0.12, 0.5, paint[i]);
    const thick = mix([62, 122, 176], [178, 224, 255], step(0.28, 0.85, paint[i]));
    const wet = 120 * step(0.84, 0.98, light) * t * at(g.soft, x * 2, y);
    const v = 0.4 + 1.0 * light;
    out[i * 4] = wall[0] * (1 - t) + (thick[0] * v + wet) * t;
    out[i * 4 + 1] = wall[1] * (1 - t) + (thick[1] * v + wet) * t;
    out[i * 4 + 2] = wall[2] * (1 - t) + (thick[2] * v + wet) * t;
    out[i * 4 + 3] = t * 255;
  });
  return out;
}

/** Sprayed on a concrete wall through a stencil with bridges, too close: it spits and it runs. */
export function* spray(b: Board): Generator<void, Uint8ClampedArray, void> {
  const { grain: g, d } = b;
  const ctx = sheet(b);
  for (const { line, half } of STROKES) {
    // It runs where the can stood still.
    for (let k = 0; k < 2; k++) {
      const [x, y] = line[Math.floor(b.random() * line.length)];
      const [from, long, r] = [PAD_Y + y + half * 0.5, 26 + 44 * b.random(), 2.6 + 1.6 * b.random()];
      ctx.strokeStyle = ctx.fillStyle = grey(1);
      ctx.lineWidth = 2 * r;
      ctx.beginPath();
      ctx.moveTo(PAD_X + x, from);
      ctx.lineTo(PAD_X + x, from + long);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(PAD_X + x, from + long, r * 1.5, 0, 7);
      ctx.fill();
    }
    // Spat drops round about.
    for (let k = 0; k < 26; k++) {
      const [x, y] = line[Math.floor(b.random() * line.length)];
      const [turn, far] = [b.random() * 6.3, half * (1.1 + 1.3 * b.random() ** 2)];
      ctx.beginPath();
      ctx.arc(PAD_X + x + Math.cos(turn) * far, PAD_Y + y + Math.sin(turn) * far, 0.9 + 2.4 * b.random() ** 3, 0, 7);
      ctx.fill();
    }
  }
  const spat = yield* strength(b, ctx);
  yield;
  // The stencil is held together by bridges across every letter.
  const gap = (x: number, y: number) => b.letters.some(([x0, x1]) => Math.abs(x - PAD_X - x0 - (x1 - x0) * 0.62 - 0.12 * (y - PAD_Y)) < 5);
  const out = new Uint8ClampedArray(b.w * b.h * 4);
  yield* each(b, (x, y, i) => {
    const mist = step(-15, 3, d[i]) * (gap(x, y) ? 0.3 : 1);
    const speck = unit((at(g.fine, x, y) * 0.55 + at(g.mid, x * 2, y * 2) * 0.45 - (0.86 - mist * 0.8)) * 5);
    const t = Math.max(speck, spat[i]);
    const pit = step(0.68, 0.8, at(g.mid, x + 33, y + 71)) * 0.55;
    const wall = mix([54, 56, 58], [88, 90, 90], at(g.soft, x, y) * 0.6 + at(g.fine, x, y) * 0.4);
    const paint = mix([246, 104, 20], [255, 154, 58], at(g.soft, x + 60, y) * 0.7 + at(g.fine, y, x) * 0.3);
    put(out, i, mix(wall, paint, t), 1 - pit * (1 - 0.72 * t), t);
  });
  return out;
}

/** Drawn with a fountain pen by somebody very neat: the ground is hatched, the letters are the bare paper. */
export function* pen(b: Board): Generator<void, Uint8ClampedArray, void> {
  const { grain: g, d } = b;
  const ctx = sheet(b);
  const hatch = (turn: number, gap: number, width: number) => {
    const reach = b.w + b.h;
    for (let s = -reach; s < reach; s += gap) {
      ctx.strokeStyle = grey(0.82 + 0.18 * b.random());
      ctx.lineWidth = width * (0.86 + 0.28 * b.random());
      ctx.beginPath();
      ctx.moveTo(s, turn > 0 ? 0 : b.h);
      ctx.lineTo(s + b.h, turn > 0 ? b.h : 0);
      ctx.stroke();
    }
  };
  hatch(1, 16, 8);
  flush(ctx);
  yield;
  hatch(-1, 16, 8);
  const ground = yield* strength(b, ctx);
  yield;
  ctx.clearRect(0, 0, b.w, b.h);
  for (let y = 2; y < b.h; y += 8) {
    ctx.strokeStyle = grey(0.9);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(b.w, y - 3);
    ctx.stroke();
  }
  const shade = yield* strength(b, ctx);
  yield;
  const out = new Uint8ClampedArray(b.w * b.h * 4);
  yield* each(b, (x, y, i) => {
    const [gx, gy] = slope(b, d, x, y, i, 2);
    const wob = (at(g.mid, x, y) - 0.5) * 0.9;
    const outline = 1 - step(2.2, 3.2, Math.abs(d[i] - 1 + wob));
    // The side away from the lamp gets fine lines, which end in a row.
    const far = step(0.35, 0.6, -gx * 0.7 - gy * 0.7) * step(3, 4, d[i]) * (1 - step(13, 15, d[i]));
    const ink = Math.max(d[i] < 0 ? ground[i] : 0, outline, far * shade[i]);
    const wetInk = ink * (0.84 + 0.16 * at(g.mid, x + 40, y));
    const paper = mix([236, 232, 216], [255, 252, 238], at(g.soft, x, y) * 0.5 + at(g.hair, x, y) * 0.5);
    put(out, i, mix(paper, mix([16, 26, 74], [28, 46, 116], at(g.soft, x + 60, y)), unit(wetInk * 1.08)), 0.96 + 0.05 * at(g.fine, x, y), step(-2.2, -0.8, d[i]));
  });
  return out;
}
