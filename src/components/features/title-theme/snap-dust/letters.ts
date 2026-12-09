/**
 * Whole letters out of a logo bitmap. The snap takes whole letters, so the
 * logo's pixels are split into letter groups.
 *
 * Title logos are rarely made of separate shapes: the Avengers letters touch
 * through their dark outlines and bevels, so plain connected components give
 * one blob. What does separate them is light: each letter's FACE is a bright
 * island, and the outlines between letters are dark. So:
 * 1. find the brightness threshold at which the faces fall apart into the most
 *    big islands (the "cores");
 * 2. grow every core through the logo's solid pixels at once (a watershed), so
 *    the dark outline between two letters is split down its middle;
 * 3. whatever no core reaches (a subtitle in a dimmer colour, a rule) becomes
 *    letters of its own, by connected components;
 * 4. specks go to the nearest letter, pieces inside another letter's box join
 *    it, and the anti-aliased fringe goes to the nearest letter.
 * A logo that still will not split falls back to column gaps, then to equal
 * vertical slices.
 *
 * Pure: works on RGBA bytes, no DOM. Letters come out ordered left to right.
 */

/** Alpha above this is a solid pixel. */
export const SOLID_ALPHA = 40;
const MIN_LETTERS = 4;
const FALLBACK_SLICES = 6;
/** Brightness levels tried for the cores. */
const CORE_LEVELS = [70, 100, 130, 160, 190, 215] as const;
/** A core is a letter seed when it holds this share of the solid pixels. */
const CORE_SHARE = 0.012;

export interface LetterBox {
  x0: number;
  y0: number;
  /** Exclusive. */
  x1: number;
  y1: number;
  /** Solid pixels. */
  area: number;
}

export interface LetterMap {
  /** Per pixel: its letter, or -1. */
  labels: Int32Array;
  letters: LetterBox[];
  /** How the split was made, for the dev overlay and the tests. */
  method: "cores" | "components" | "columns" | "slices" | "empty";
}

interface Group extends LetterBox {
  /** The group it was merged into (itself when a root). */
  parent: number;
}

function find(groups: Group[], i: number): number {
  let r = i;
  while (groups[r].parent !== r) r = groups[r].parent;
  let j = i;
  while (groups[j].parent !== r) {
    const next = groups[j].parent;
    groups[j].parent = r;
    j = next;
  }
  return r;
}

function union(groups: Group[], into: number, from: number) {
  const a = find(groups, into);
  const b = find(groups, from);
  if (a === b) return;
  groups[b].parent = a;
  const ga = groups[a];
  const gb = groups[b];
  ga.x0 = Math.min(ga.x0, gb.x0);
  ga.y0 = Math.min(ga.y0, gb.y0);
  ga.x1 = Math.max(ga.x1, gb.x1);
  ga.y1 = Math.max(ga.y1, gb.y1);
  ga.area += gb.area;
}

/**
 * 8-connected components of the pixels where `mask` is set and `labels` is
 * still -1. New ids start at `first`; returns their areas.
 */
function components(mask: Uint8Array, w: number, h: number, labels: Int32Array, first = 0): number[] {
  const areas: number[] = [];
  const stack = new Int32Array(w * h);
  for (let start = 0; start < w * h; start += 1) {
    if (labels[start] !== -1 || !mask[start]) continue;
    const id = first + areas.length;
    let area = 0;
    let top = 0;
    stack[top++] = start;
    labels[start] = id;
    while (top > 0) {
      const p = stack[--top];
      area += 1;
      const x = p % w;
      const y = (p - x) / w;
      for (let dy = -1; dy <= 1; dy += 1) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -1; dx <= 1; dx += 1) {
          const nx = x + dx;
          if (nx < 0 || nx >= w || (dx === 0 && dy === 0)) continue;
          const q = ny * w + nx;
          if (labels[q] !== -1 || !mask[q]) continue;
          labels[q] = id;
          stack[top++] = q;
        }
      }
    }
    areas.push(area);
  }
  return areas;
}

/** The bright islands at the level that splits the logo into the most big ones; null if none does. */
function findCores(data: Uint8ClampedArray, w: number, h: number, solidArea: number): Int32Array | null {
  const lum = new Uint8Array(w * h);
  for (let p = 0; p < w * h; p += 1) {
    if (data[p * 4 + 3] <= SOLID_ALPHA) continue;
    lum[p] = Math.round(0.2126 * data[p * 4] + 0.7152 * data[p * 4 + 1] + 0.0722 * data[p * 4 + 2]);
  }
  const minArea = Math.max(8, solidArea * CORE_SHARE);
  let best: Int32Array | null = null;
  let bestCount = 0;
  const mask = new Uint8Array(w * h);
  for (const level of CORE_LEVELS) {
    for (let p = 0; p < w * h; p += 1) mask[p] = data[p * 4 + 3] > SOLID_ALPHA && lum[p] >= level ? 1 : 0;
    const labels = new Int32Array(w * h).fill(-1);
    const areas = components(mask, w, h, labels);
    const keep = new Int32Array(areas.length).fill(-1);
    let count = 0;
    areas.forEach((a, i) => {
      if (a >= minArea) keep[i] = count++;
    });
    if (count > bestCount) {
      for (let p = 0; p < w * h; p += 1) labels[p] = labels[p] >= 0 ? keep[labels[p]] : -1;
      best = labels;
      bestCount = count;
    }
  }
  return bestCount >= 2 ? best : null;
}

/** Grow the seeds through the solid pixels, all at once (8-neighbour BFS). */
function watershed(solid: Uint8Array, w: number, h: number, labels: Int32Array) {
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;
  for (let p = 0; p < w * h; p += 1) if (labels[p] >= 0) queue[tail++] = p;
  while (head < tail) {
    const p = queue[head++];
    const k = labels[p];
    const x = p % w;
    const y = (p - x) / w;
    for (let dy = -1; dy <= 1; dy += 1) {
      const ny = y + dy;
      if (ny < 0 || ny >= h) continue;
      for (let dx = -1; dx <= 1; dx += 1) {
        const nx = x + dx;
        if (nx < 0 || nx >= w) continue;
        const q = ny * w + nx;
        if (labels[q] !== -1 || !solid[q]) continue;
        labels[q] = k;
        queue[tail++] = q;
      }
    }
  }
}

function boxGap(a: LetterBox, b: LetterBox): number {
  const gx = Math.max(0, Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1));
  const gy = Math.max(0, Math.max(a.y0, b.y0) - Math.min(a.y1, b.y1));
  return Math.hypot(gx, gy);
}

function inside(small: LetterBox, big: LetterBox): number {
  const ox = Math.max(0, Math.min(small.x1, big.x1) - Math.max(small.x0, big.x0));
  const oy = Math.max(0, Math.min(small.y1, big.y1) - Math.max(small.y0, big.y0));
  const area = Math.max(1, (small.x1 - small.x0) * (small.y1 - small.y0));
  return (ox * oy) / area;
}

/** Specks into the nearest group; small pieces inside a bigger group's box into it. */
function tidy(groups: Group[], solidArea: number) {
  const speck = Math.max(6, solidArea * 0.0015);
  const roots = () => groups.map((_, i) => i).filter((i) => find(groups, i) === i);
  const big = roots().filter((i) => groups[i].area >= speck);
  if (big.length === 0) return;
  for (const i of roots()) {
    if (groups[i].area >= speck) continue;
    let best = big[0];
    let bestGap = Infinity;
    for (const j of big) {
      const gap = boxGap(groups[i], groups[find(groups, j)]);
      if (gap < bestGap) {
        bestGap = gap;
        best = j;
      }
    }
    union(groups, best, i);
  }
  const list = roots().sort((a, b) => groups[a].area - groups[b].area);
  for (const i of list) {
    if (find(groups, i) !== i) continue;
    for (const j of list) {
      const r = find(groups, j);
      if (r === i || groups[r].area < groups[i].area * 2) continue;
      if (inside(groups[i], groups[r]) >= 0.8) {
        union(groups, r, i);
        break;
      }
    }
  }
}

/** Letters from gaps in the column profile: for logos whose letters touch. */
function columnLetters(data: Uint8ClampedArray, w: number, h: number): LetterBox[] {
  const solid = new Uint32Array(w);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) if (data[(y * w + x) * 4 + 3] > SOLID_ALPHA) solid[x] += 1;
  }
  const out: LetterBox[] = [];
  let x = 0;
  while (x < w) {
    while (x < w && solid[x] === 0) x += 1;
    if (x >= w) break;
    const x0 = x;
    let area = 0;
    while (x < w && solid[x] > 0) area += solid[x++];
    out.push({ x0, y0: 0, x1: x, y1: h, area });
  }
  return out;
}

function sliceLetters(data: Uint8ClampedArray, w: number, h: number, n: number): LetterBox[] {
  let left = w;
  let right = 0;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (data[(y * w + x) * 4 + 3] > SOLID_ALPHA) {
        if (x < left) left = x;
        if (x + 1 > right) right = x + 1;
      }
    }
  }
  if (right <= left) return [];
  const step = (right - left) / n;
  return Array.from({ length: n }, (_, i) => ({
    x0: Math.round(left + i * step),
    y0: 0,
    x1: Math.round(left + (i + 1) * step),
    y1: h,
    area: 0,
  }));
}

/** Label every solid pixel by the column band it falls in, with tight boxes. */
function labelByBands(data: Uint8ClampedArray, w: number, h: number, bands: LetterBox[], labels: Int32Array) {
  labels.fill(-1);
  const bandOf = new Int32Array(w);
  for (let x = 0; x < w; x += 1) {
    let k = bands.findIndex((b) => x >= b.x0 && x < b.x1);
    if (k < 0) k = x < bands[0].x0 ? 0 : bands.length - 1;
    bandOf[x] = k;
  }
  for (const b of bands) {
    b.area = 0;
    b.y0 = h;
    b.y1 = 0;
  }
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const p = y * w + x;
      if (data[p * 4 + 3] <= SOLID_ALPHA) continue;
      const b = bands[bandOf[x]];
      labels[p] = bandOf[x];
      b.area += 1;
      if (y < b.y0) b.y0 = y;
      if (y + 1 > b.y1) b.y1 = y + 1;
    }
  }
}

/**
 * Give every other visible pixel (the soft fringe, a faint glow) to a letter:
 * first by growing the letters through them, then, for any left over (not
 * touching a letter at all), to the letter whose box is nearest. Every pixel
 * with any alpha ends up in exactly one letter, so the letters drawn together
 * are the whole image.
 */
function growFringe(data: Uint8ClampedArray, w: number, h: number, labels: Int32Array) {
  // Only pixels next to an unlabelled visible pixel can grow: start from those.
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;
  const open = (q: number) => labels[q] === -1 && data[q * 4 + 3] > 0;
  for (let p = 0; p < w * h; p += 1) {
    if (labels[p] < 0) continue;
    const x = p % w;
    if ((x > 0 && open(p - 1)) || (x < w - 1 && open(p + 1)) || (p >= w && open(p - w)) || (p + w < w * h && open(p + w)))
      queue[tail++] = p;
  }
  while (head < tail) {
    const p = queue[head++];
    const x = p % w;
    const k = labels[p];
    if (x > 0 && open(p - 1)) {
      labels[p - 1] = k;
      queue[tail++] = p - 1;
    }
    if (x < w - 1 && open(p + 1)) {
      labels[p + 1] = k;
      queue[tail++] = p + 1;
    }
    if (p >= w && open(p - w)) {
      labels[p - w] = k;
      queue[tail++] = p - w;
    }
    if (p + w < w * h && open(p + w)) {
      labels[p + w] = k;
      queue[tail++] = p + w;
    }
  }
}

function claimStrays(data: Uint8ClampedArray, w: number, h: number, labels: Int32Array, letters: readonly LetterBox[]) {
  if (letters.length === 0) return;
  for (let p = 0; p < w * h; p += 1) {
    if (labels[p] !== -1 || data[p * 4 + 3] === 0) continue;
    const x = p % w;
    const y = (p - x) / w;
    let best = 0;
    let bestGap = Infinity;
    for (let k = 0; k < letters.length; k += 1) {
      const b = letters[k];
      const gap = Math.hypot(Math.max(0, b.x0 - x, x - b.x1 + 1), Math.max(0, b.y0 - y, y - b.y1 + 1));
      if (gap < bestGap) {
        bestGap = gap;
        best = k;
      }
    }
    labels[p] = best;
  }
}

/** Fringe and strays to their letters, then the letters' final boxes. */
function finish(data: Uint8ClampedArray, w: number, h: number, labels: Int32Array, letters: LetterBox[]): LetterBox[] {
  growFringe(data, w, h, labels);
  claimStrays(data, w, h, labels, letters);
  return measure(labels, w, h, letters.length).map(({ x0, y0, x1, y1, area }) =>
    x1 > x0 ? { x0, y0, x1, y1, area } : { x0: 0, y0: 0, x1: 1, y1: 1, area: 0 }
  );
}

/** Boxes and areas of the labelled groups. */
function measure(labels: Int32Array, w: number, h: number, count: number): Group[] {
  const groups: Group[] = Array.from({ length: count }, (_, i) => ({ x0: w, y0: h, x1: 0, y1: 0, area: 0, parent: i }));
  for (let p = 0; p < w * h; p += 1) {
    const k = labels[p];
    if (k < 0) continue;
    const x = p % w;
    const y = (p - x) / w;
    const g = groups[k];
    g.area += 1;
    if (x < g.x0) g.x0 = x;
    if (y < g.y0) g.y0 = y;
    if (x + 1 > g.x1) g.x1 = x + 1;
    if (y + 1 > g.y1) g.y1 = y + 1;
  }
  return groups;
}

export function segmentLetters(data: Uint8ClampedArray, w: number, h: number): LetterMap {
  const solid = new Uint8Array(w * h);
  let solidArea = 0;
  for (let p = 0; p < w * h; p += 1) {
    if (data[p * 4 + 3] > SOLID_ALPHA) {
      solid[p] = 1;
      solidArea += 1;
    }
  }
  const empty = new Int32Array(w * h).fill(-1);
  if (solidArea === 0) return { labels: empty, letters: [], method: "empty" };

  // Cores grown through the solid pixels, then whatever they did not reach.
  const cores = findCores(data, w, h, solidArea);
  let labels: Int32Array;
  let method: LetterMap["method"];
  let count: number;
  if (cores) {
    labels = cores;
    count = 0;
    for (let p = 0; p < w * h; p += 1) if (labels[p] + 1 > count) count = labels[p] + 1;
    watershed(solid, w, h, labels);
    count += components(solid, w, h, labels, count).length;
    method = "cores";
  } else {
    labels = empty;
    count = components(solid, w, h, labels).length;
    method = "components";
  }
  const groups = measure(labels, w, h, count);
  tidy(groups, solidArea);

  const rootIds = groups.map((_, i) => i).filter((i) => find(groups, i) === i);
  let letters: LetterBox[];
  if (rootIds.length >= MIN_LETTERS) {
    // Left to right (by the box's middle), then relabel.
    rootIds.sort((a, b) => groups[a].x0 + groups[a].x1 - (groups[b].x0 + groups[b].x1));
    const index = new Int32Array(groups.length).fill(-1);
    rootIds.forEach((r, k) => {
      index[r] = k;
    });
    for (let p = 0; p < w * h; p += 1) {
      const c = labels[p];
      if (c >= 0) labels[p] = index[find(groups, c)];
    }
    letters = rootIds.map((r) => {
      const { x0, y0, x1, y1, area } = groups[r];
      return { x0, y0, x1, y1, area };
    });
  } else {
    letters = columnLetters(data, w, h);
    method = "columns";
    if (letters.length < MIN_LETTERS) {
      letters = sliceLetters(data, w, h, FALLBACK_SLICES);
      method = "slices";
    }
    labelByBands(data, w, h, letters, labels);
  }
  return { labels, letters: finish(data, w, h, labels, letters), method };
}

/**
 * A letter map made on a copy `factor` times smaller, brought to the full-size
 * bitmap: each pixel takes its small pixel's letter, boxes are measured again,
 * and pixels the small copy lost go to the nearest letter (the fringe).
 */
export function upsampleLetters(
  small: LetterMap,
  sw: number,
  sh: number,
  data: Uint8ClampedArray,
  w: number,
  h: number
): LetterMap {
  const labels = new Int32Array(w * h).fill(-1);
  const fx = sw / w;
  const fy = sh / h;
  for (let y = 0; y < h; y += 1) {
    const sy = Math.min(sh - 1, Math.floor(y * fy));
    for (let x = 0; x < w; x += 1) {
      const p = y * w + x;
      if (data[p * 4 + 3] <= SOLID_ALPHA) continue;
      labels[p] = small.labels[sy * sw + Math.min(sw - 1, Math.floor(x * fx))];
    }
  }
  // Boxes for the strays: the small map's, scaled up.
  const scaled = small.letters.map((b) => ({
    x0: Math.floor(b.x0 / fx),
    y0: Math.floor(b.y0 / fy),
    x1: Math.ceil(b.x1 / fx),
    y1: Math.ceil(b.y1 / fy),
    area: b.area,
  }));
  return { labels, letters: finish(data, w, h, labels, scaled), method: small.method };
}
