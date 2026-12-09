/**
 * Where the woodsprites live: the empty space beside the title, measured from
 * the hero in canvas space (CSS px, origin = the hero section's top left).
 * Pure: the controller measures the boxes, this turns them into zones and
 * home spots. Never over the logo, the text column or the face in the art.
 */

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Zone {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  weight: number;
}

export interface HeroBoxes {
  width: number;
  height: number;
  /** The title logo (or text title). */
  logo: Box | null;
  /** Everything readable in the column except the logo (badges, Watch row). */
  rest: Box | null;
  /** The backdrop picture as shown. */
  image: Box | null;
}

export interface Home {
  x: number;
  y: number;
  /** 0.55 (far, small, dim) .. 1 (near). */
  depth: number;
}

export const PHONE_WIDTH = 768;
/** Clear of the desktop navbar (DESIGN.md: navbar h-16) plus a little air. */
const NAV = 76;
/** Kept between a home and the logo / text: a woodsprite reaches ~60px out. */
const MARGIN = 70;
/** Where the face starts in both Avatar backdrops, as a share of the picture's width. */
const FACE_AT = 0.42;

function right(b: Box): number {
  return b.left + b.width;
}
function bottom(b: Box): number {
  return b.top + b.height;
}

function usable(z: Zone, minW: number, minH: number): boolean {
  return z.x1 - z.x0 >= minW && z.y1 - z.y0 >= minH;
}

export function zonesFor(boxes: HeroBoxes): Zone[] {
  const { width: w, height: h, logo, rest, image } = boxes;
  if (w < 40 || h < 40) return [];
  const zones: Zone[] = [];

  if (w >= PHONE_WIDTH) {
    const logoBox: Box = logo ?? { left: 48, top: h * 0.4, width: w * 0.3, height: h * 0.2 };
    const columnRight = Math.max(right(logoBox), rest ? right(rest) : 0);
    const face = image ? image.left + image.width * FACE_AT : w * 0.6;
    const zoneRight = Math.min(w - 40, Math.max(face, columnRight + MARGIN + 180));
    // A: the tall gap between the title column and the face.
    zones.push({ x0: right(logoBox) + MARGIN, y0: NAV, x1: zoneRight, y1: h - 30, weight: 0.6 });
    // B: the dark band above the logo.
    zones.push({ x0: logoBox.left + 20, y0: NAV, x1: right(logoBox), y1: logoBox.top - MARGIN * 0.7, weight: 0.2 });
    // C: right of the badges and Watch row, under the logo.
    const restRight = rest ? right(rest) : logoBox.left + 200;
    zones.push({
      x0: restRight + MARGIN,
      y0: bottom(logoBox) + MARGIN * 0.8,
      x1: right(logoBox) + MARGIN,
      y1: h - 30,
      weight: 0.2,
    });
    return zones.filter((z) => usable(z, 60, 50));
  }

  // Phone: the picture on top (the art's own woodsprites are on its left), the
  // centred column below.
  const picBottom = image ? bottom(image) : w * 0.5625;
  zones.push({ x0: 10, y0: 14, x1: w * 0.46, y1: picBottom - 26, weight: 0.55 });
  const below = logo ? bottom(logo) + 6 : picBottom + 60;
  const colLeft = Math.min(rest?.left ?? w, logo ? logo.left + logo.width * 0.25 : w);
  const colRight = Math.max(rest ? right(rest) : 0, logo ? right(logo) - logo.width * 0.25 : 0);
  zones.push({ x0: 8, y0: below, x1: colLeft - 30, y1: h - 18, weight: 0.225 });
  zones.push({ x0: colRight + 30, y0: below, x1: w - 8, y1: h - 18, weight: 0.225 });
  return zones.filter((z) => usable(z, 34, 40));
}

/** Small deterministic PRNG: the same title lays out the same way every visit. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Splits `count` over the zones by weight (largest remainder). */
export function shares(zones: readonly Zone[], count: number): number[] {
  const total = zones.reduce((s, z) => s + z.weight, 0);
  if (!zones.length || total <= 0) return [];
  const exact = zones.map((z) => (z.weight / total) * count);
  const out = exact.map(Math.floor);
  let left = count - out.reduce((s, n) => s + n, 0);
  const order = exact.map((e, i) => [e - Math.floor(e), i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) {
    if (left <= 0) break;
    out[i] += 1;
    left -= 1;
  }
  return out;
}

/**
 * `count` homes spread over the zones: a jittered column of cells per zone, so
 * they never bunch. Far ones (small depth) are mixed in among near ones.
 */
export function homesFor(zones: readonly Zone[], count: number, seed: number): Home[] {
  const random = rng(seed);
  const per = shares(zones, count);
  const homes: Home[] = [];
  zones.forEach((z, zi) => {
    const n = per[zi] ?? 0;
    if (n <= 0) return;
    const zw = z.x1 - z.x0;
    const zh = z.y1 - z.y0;
    // Cells along the zone's long side, two lanes across when it is wide enough.
    const lanes = Math.min(n, zw > zh ? Math.max(1, Math.round(zh / 140)) : Math.max(1, Math.round(zw / 140)));
    const along = Math.ceil(n / lanes);
    for (let i = 0; i < n; i++) {
      const a = Math.floor(i / lanes);
      const b = i % lanes;
      // Stagger alternate lanes by half a cell.
      const u = (a + 0.5 + (b % 2) * 0.35 + (random() - 0.5) * 0.5) / along;
      const v = (b + 0.5 + (random() - 0.5) * 0.6) / lanes;
      const fu = Math.min(0.97, Math.max(0.03, u));
      const fv = Math.min(0.95, Math.max(0.05, v));
      const x = zw > zh ? z.x0 + fu * zw : z.x0 + fv * zw;
      const y = zw > zh ? z.y0 + fv * zh : z.y0 + fu * zh;
      homes.push({ x, y, depth: 0.55 + random() * 0.45 });
    }
  });
  return homes;
}
