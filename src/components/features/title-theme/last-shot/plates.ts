/**
 * The two pictures behind the glass, made in the visitor's browser from the still itself:
 * `stand` = the city with its towers, their painted fires taken out and the room (bars, people)
 * filled in, so live fire and a shivering pane never pull a silhouette along. Its alpha says where
 * fire was painted: only there may the difference to the photograph burn;
 * `clean` = the same city with the buildings gone. Pure pixel work on RGBA arrays.
 */
import { BUILDINGS, FIRE_PATCHES } from "./buildings";
import { PIC_H, PIC_W } from "./outline";

/** Cells of the smooth colour field. */
const GW = 160;
const GH = 90;

export interface Plates {
  stand: Uint8ClampedArray;
  clean: Uint8ClampedArray;
}

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a || 1)));
  return t * t * (3 - 2 * t);
};

/**
 * Colour of sky and city haze everywhere, from the pixels that show it: cell averages of the known
 * pixels, unknown cells relaxed to a smooth membrane between them. Three floats per cell.
 */
export function colourField(px: Uint8ClampedArray, known: Uint8Array, w: number, h: number): Float32Array {
  const sum = new Float32Array(GW * GH * 4);
  for (let y = 0; y < h; y++) {
    const gy = Math.min(GH - 1, Math.floor((y / h) * GH));
    for (let x = 0; x < w; x++) {
      if (!known[y * w + x]) continue;
      const g = (gy * GW + Math.min(GW - 1, Math.floor((x / w) * GW))) * 4;
      const i = (y * w + x) * 4;
      // City lights are detail, not haze: they count little.
      const k = px[i + 1] > 92 ? 0.15 : 1;
      sum[g] += px[i] * k;
      sum[g + 1] += px[i + 1] * k;
      sum[g + 2] += px[i + 2] * k;
      sum[g + 3] += k;
    }
  }
  const need = ((w * h) / (GW * GH)) * 0.3;
  const field = new Float32Array(GW * GH * 3);
  const fixed = new Uint8Array(GW * GH);
  for (let y = 0; y < GH; y++) {
    let last = -1;
    for (let x = 0; x < GW; x++) {
      const g = y * GW + x;
      const n = sum[g * 4 + 3];
      if (n >= need) {
        for (let c = 0; c < 3; c++) field[g * 3 + c] = sum[g * 4 + c] / n;
        fixed[g] = 1;
        // First guess for the gap just crossed: a straight line between its two sides.
        for (let k = last + 1; k < x; k++) {
          const t = last < 0 ? 1 : (k - last) / (x - last);
          const a = last < 0 ? g : y * GW + last;
          for (let c = 0; c < 3; c++) field[(y * GW + k) * 3 + c] = field[a * 3 + c] * (1 - t) + field[g * 3 + c] * t;
        }
        last = x;
      }
    }
    for (let k = last + 1; k < GW && last >= 0; k++) for (let c = 0; c < 3; c++) field[(y * GW + k) * 3 + c] = field[(y * GW + last) * 3 + c];
    if (last < 0 && y > 0) field.copyWithin(y * GW * 3, (y - 1) * GW * 3, y * GW * 3);
  }
  for (let pass = 0; pass < 90; pass++) {
    for (let y = 1; y < GH - 1; y++) {
      for (let x = 1; x < GW - 1; x++) {
        const g = y * GW + x;
        if (fixed[g]) continue;
        for (let c = 0; c < 3; c++) {
          const i = g * 3 + c;
          field[i] = (field[i - 3] + field[i + 3] + field[i - GW * 3] + field[i + GW * 3]) * 0.25;
        }
      }
    }
  }
  return field;
}

/** The field at a pixel (bilinear between cell centres). */
function fieldAt(field: Float32Array, x: number, y: number, w: number, h: number, c: number): number {
  const fx = Math.min(GW - 1.001, Math.max(0, (x / w) * GW - 0.5));
  const fy = Math.min(GH - 1.001, Math.max(0, (y / h) * GH - 0.5));
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const i = (y0 * GW + x0) * 3 + c;
  const a = field[i] + (field[i + 3] - field[i]) * (fx - x0);
  const b = field[i + GW * 3] + (field[i + GW * 3 + 3] - field[i + GW * 3]) * (fx - x0);
  return a + (b - a) * (fy - y0);
}

/** A silhouette's soft edge that goes with it, and how far in the fill mirrors the city beside it (picture px). */
const INSET = 10;
const MIRROR = 52;
/** Where the towers stand (x, y, x, y): a mirror would bend their straight lines, so here both ends are blended and softened. */
const STRAIGHT = [540, 330, 1400, 930] as const;
/** Alpha of a filled pixel while the plate is being made. */
const FILLED = 1;

/**
 * Fills every run of masked pixels in a line (`step` 1 = rows, w = columns): just inside, the picture
 * beside it mirrored, so a tilt uncovers more city and no streaks; deeper in, or on a `plain` line, a blend of both ends.
 */
function fillRuns(px: Uint8ClampedArray, solid: Uint8Array, start: number, step: number, count: number, scale: number, plain: readonly [number, number] = [0, 0]): void {
  const inset = Math.round(INSET * scale);
  const mirror = MIRROR * scale;
  let any = false;
  for (let i = 0; i < count && !any; i++) any = solid[start + i * step] === 1;
  if (!any) return;
  const from = new Uint8ClampedArray(count * 4);
  for (let i = 0; i < count; i++) for (let c = 0; c < 3; c++) from[i * 4 + c] = px[(start + i * step) * 4 + c];
  const open = (i: number) => i >= 0 && i < count && !solid[start + i * step];
  let i = 0;
  while (i < count) {
    if (!solid[start + i * step]) {
      i++;
      continue;
    }
    let j = i;
    while (j < count && solid[start + j * step]) j++;
    const a = i - 1 - inset;
    const b = j + inset;
    const [hasA, hasB] = [open(a), open(b)];
    if (hasA || hasB) {
      for (let k = Math.max(0, i - inset); k < Math.min(count, j + inset); k++) {
        const t = !hasA ? 1 : !hasB ? 0 : (k - a) / (b - a);
        const [ma, mb] = [2 * a - k, 2 * b - k];
        const mirrored = k < plain[0] || k >= plain[1];
        const ka = mirrored && open(ma) && hasA ? 1 - smooth(mirror * 0.4, mirror, k - a) : 0;
        const kb = mirrored && open(mb) && hasB ? 1 - smooth(mirror * 0.4, mirror, b - k) : 0;
        const o = (start + k * step) * 4;
        for (let c = 0; c < 3; c++) {
          const v = from[(hasA ? a : b) * 4 + c] * (1 - t) + from[(hasB ? b : a) * 4 + c] * t;
          const share = Math.min(1, ka + kb);
          // A mirror past the end of the line has no pixel, so it must not even be multiplied by 0.
          const m = (ka ? ka * from[ma * 4 + c] : 0) + (kb ? kb * from[mb * 4 + c] : 0);
          px[o + c] = v * (1 - share) + (share ? (m / (ka + kb)) * share : 0);
        }
        px[o + 3] = FILLED;
      }
    }
    i = j;
  }
}

/** Blended rows differ from each other: averages the filled pixels over `reach` rows each way and gives them the picture's noise. */
function soften(px: Uint8ClampedArray, w: number, [x0, y0, x1, y1]: readonly number[], reach: number): void {
  const from = px.slice(y0 * w * 4, y1 * w * 4);
  for (let y = reach; y < y1 - y0 - reach; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * w + x) * 4;
      if (from[i + 3] !== FILLED) continue;
      const noise = (((x * 73 + (y + y0) * 151 + ((x * (y + y0)) % 97) * 31) % 29) - 14) * 0.3;
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (let k = -reach; k <= reach; k++) sum += from[i + k * w * 4 + c];
        px[y0 * w * 4 + i + c] = sum / (2 * reach + 1) + noise;
      }
    }
  }
}

/** `room` = the room's matte at the picture's size, 0..255 (255 = in front of the glass). It rests between its parts, so the page can breathe. */
export function* buildPlates(photo: Uint8ClampedArray, room: ArrayLike<number>, w: number, h: number): Generator<undefined, Plates> {
  const sx = w / PIC_W;
  const sy = h / PIC_H;
  const solid = new Uint8Array(w * h);
  const known = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    solid[i] = room[i] > 40 ? 1 : 0;
    known[i] = room[i] < 6 ? 1 : 0;
  }
  for (const b of BUILDINGS) {
    const [fx, fy, fw, fh] = b.footprint;
    for (let y = Math.floor(fy * sy); y < (fy + fh) * sy; y++) known.fill(0, y * w + Math.floor(fx * sx), y * w + Math.ceil((fx + fw) * sx));
  }
  const field = colourField(photo, known, w, h);
  yield;

  const stand = new Uint8ClampedArray(photo);
  // The cross bar first (columns), then everything upright (rows), which also takes the places
  // where the two cross: a column there has no open end.
  const top = Math.floor(205 * sy);
  const deep = Math.ceil(60 * sy);
  const [px0, px1, py0, py1] = [STRAIGHT[0] * sx, STRAIGHT[2] * sx, STRAIGHT[1] * sy, STRAIGHT[3] * sy].map(Math.round);
  const fillRows = () => {
    for (let y = 0; y < h; y++) fillRuns(stand, solid, y * w, 1, w, sx, y > py0 && y < py1 ? [px0, px1] : undefined);
  };
  for (let x = 0; x < w; x++) {
    const rows = Array.from({ length: deep }, (_, k) => (top + k) * w + x);
    if (rows.every((i) => solid[i])) continue;
    fillRuns(stand, solid, top * w + x, w, deep, sy / 2);
    for (const i of rows) solid[i] = 0;
  }
  // Rows alone would leave the soft edge on top of heads and shoulders.
  const own = solid.slice();
  const grow = Math.round(9 * sy);
  for (let y = top + deep + grow; y < 1160 * sy; y++) {
    for (let x = 0; x < w; x++) if (own[y * w + x]) for (let k = 1; k <= grow; k++) solid[(y - k) * w + x] = solid[(y + k) * w + x] = 1;
  }
  fillRows();
  yield;

  const burnt = new Uint8Array(w * h);
  for (const [px, py, pw, ph, dx, dy] of FIRE_PATCHES) {
    const x0 = Math.round(px * sx);
    const y0 = Math.round(py * sy);
    const x1 = Math.round((px + pw) * sx);
    const y1 = Math.round((py + ph) * sy);
    const from = stand.slice();
    const [mx, my] = [Math.round(dx * sx), Math.round(dy * sy)];
    for (let y = y0; y < y1; y++) {
      const ky = smooth(0, 5, y - y0) * smooth(0, 5, y1 - 1 - y);
      for (let x = x0; x < x1; x++) {
        const k = ky * smooth(0, 5, x - x0) * smooth(0, 5, x1 - 1 - x);
        const o = (y * w + x) * 4;
        const s = ((y + my) * w + x + mx) * 4;
        for (let c = 0; c < 3; c++) stand[o + c] = from[o + c] * (1 - k) + from[s + c] * k;
        burnt[o / 4] = Math.max(burnt[o / 4], 255 * k);
      }
    }
  }

  // Again, now that the ends of the runs no longer burn.
  fillRows();
  soften(stand, w, [px0, py0, px1, py1], Math.round(8 * sy));
  for (let i = 0; i < burnt.length; i++) stand[i * 4 + 3] = burnt[i];

  yield;
  const clean = new Uint8ClampedArray(stand);
  for (const b of BUILDINGS) {
    const [fx, fy, fw, fh] = b.footprint;
    const [x0, y0] = [Math.round(fx * sx), Math.round(fy * sy)];
    const [x1, y1] = [Math.round((fx + fw) * sx), Math.round((fy + fh) * sy)];
    for (let y = y0; y < y1; y++) {
      const ky = smooth(0, 9, y - y0);
      for (let x = x0; x < x1; x++) {
        const k = ky * smooth(0, 9, x - x0) * smooth(0, 9, x1 - 1 - x);
        // Grain and city lights come from an open part of the same rows: the horizon stays level.
        const [ux, uy] = donor(b.id, x / sx, y / sy, fx);
        const s = Math.round(uy * sy) * w + Math.round(ux * sx);
        const sky = y / sy < 590;
        const o = (y * w + x) * 4;
        for (let c = 0; c < 3; c++) {
          let detail = photo[s * 4 + c] - fieldAt(field, ux * sx, uy * sy, w, h, c);
          if (sky && Math.abs(detail) > 10) detail = 0; // a light in the donor's sky would show twice
          clean[o + c] = stand[o + c] * (1 - k) + (fieldAt(field, x, y, w, h, c) + detail) * k;
        }
      }
    }
  }
  for (let i = 3; i < clean.length; i += 4) clean[i] = 255;
  return { stand, clean };
}

/**
 * The still's window bar glows where it crosses the painted fires. Takes that out of the picture
 * (in place), so the bar is dark once the tower is gone; live light puts it back.
 */
export function coolBar(photo: Uint8ClampedArray, w: number, h: number): void {
  const [sx, sy] = [w / PIC_W, h / PIC_H];
  const [x0, x1] = [Math.floor(1267 * sx), Math.ceil(1295 * sx)];
  const from = Math.round(420 * sy);
  for (let y = Math.round(480 * sy); y < Math.round(880 * sy); y++) {
    for (let x = x0; x < x1; x++) {
      const o = (y * w + x) * 4;
      const s = ((from + (y % Math.round(40 * sy))) * w + x) * 4;
      for (let c = 0; c < 3; c++) photo[o + c] = Math.min(photo[o + c], photo[s + c]);
    }
  }
}

/** Which open pixel lends its detail to a footprint pixel. */
function donor(id: string, x: number, y: number, left: number): [number, number] {
  const low = y > 890 ? y - 44 : y; // the hotel's roof is in the way
  if (id === "left") return [x + 1330, low];
  if (id === "right") return y > 588 && x > 1190 ? [x - 838, low] : [2284 - (x - left) * 0.94, low];
  if (id === "hotel") return [2116 + ((x - left) % 160), y];
  if (id === "far-a") return [x - 108, y];
  return [x + (id === "far-b" ? 88 : 116), y];
}
