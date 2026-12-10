/**
 * The bunch's world in layer space (CSS px relative to the prop's layer): the
 * knot on the top edge of the logo's letters, the bunch's place above it, the
 * ceiling (the navbar), the logo's top edge as a floor for the balloons, and
 * the faces in the backdrop to keep clear of. `balloonScene` is pure.
 */

export const PHONE_WIDTH = 768;
/** Desktop navbar height (DESIGN.md: exactly 64px). */
const NAVBAR = 64;

export interface Circle {
  x: number;
  y: number;
  r: number;
}

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The top edge of the logo's letters: `tops[i]` is the highest opaque y at x = x0 + i * step (Infinity = no letter). */
export interface Profile {
  x0: number;
  step: number;
  tops: Float32Array;
}

export interface BalloonScene {
  width: number;
  height: number;
  phone: boolean;
  /** Where every string is tied: on the top edge of a letter. */
  knot: { x: number; y: number };
  /** The bunch's rest place (an ellipse). */
  bunch: { cx: number; cy: number; rx: number; ry: number };
  /** Base balloon radius (horizontal, px). */
  r: number;
  /** Balloons the bunch starts with (a phone may take fewer to keep clear of the faces). */
  count: number;
  /** Balloons tied to the knot stay below this line. */
  ceiling: number;
  /** tan of the bunch's rest lean from the knot (+ right). */
  lean: number;
  profile: Profile | null;
  faces: Circle[];
  /** The canvas's extent in layer space (x from 0). */
  canvasWidth: number;
}

/** The top of the logo's letters at x (Infinity where there is no letter). */
export function profileTop(p: Profile | null, x: number): number {
  if (!p) return Infinity;
  const i = Math.round((x - p.x0) / p.step);
  if (i < 0 || i >= p.tops.length) return Infinity;
  return p.tops[i];
}

/** The highest letter top over [x0, x1]. */
export function profileMin(p: Profile | null, x0: number, x1: number): number {
  if (!p) return Infinity;
  let m = Infinity;
  const a = Math.max(0, Math.floor((x0 - p.x0) / p.step));
  const b = Math.min(p.tops.length - 1, Math.ceil((x1 - p.x0) / p.step));
  for (let i = a; i <= b; i++) m = Math.min(m, p.tops[i]);
  return m;
}

/** Builds a profile from an alpha mask (row-major, `w` x `h`) drawn into `box` in layer space. */
export function profileFromAlpha(alpha: Uint8ClampedArray | Uint8Array, w: number, h: number, box: Rect, step = 2): Profile | null {
  if (w < 2 || h < 2 || box.width < 4) return null;
  const n = Math.max(2, Math.floor(box.width / step) + 1);
  const tops = new Float32Array(n);
  let any = false;
  for (let i = 0; i < n; i++) {
    const u = Math.min(w - 1, Math.floor(((i * step) / box.width) * w));
    let top = Infinity;
    // A column counts as a letter where 2 rows in a row are mostly opaque (no stray anti-aliasing).
    for (let y = 0; y < h - 1; y++) {
      if (alpha[y * w + u] > 110 && alpha[(y + 1) * w + u] > 110) {
        top = box.top + (y / h) * box.height;
        break;
      }
    }
    tops[i] = top;
    if (Number.isFinite(top)) any = true;
  }
  return any ? { x0: box.left, step, tops } : null;
}

/** Where image point (u, v) (shares of the image) lands inside its <img> box, for fill / cover / contain. */
export function imagePoint(
  box: Rect,
  natural: { w: number; h: number },
  fit: string,
  pos: { x: number; y: number },
  u: number,
  v: number
): { x: number; y: number; scale: number } {
  if (fit === "fill" || natural.w <= 0 || natural.h <= 0) {
    return { x: box.left + u * box.width, y: box.top + v * box.height, scale: box.width / Math.max(1, natural.w) };
  }
  const s =
    fit === "contain"
      ? Math.min(box.width / natural.w, box.height / natural.h)
      : Math.max(box.width / natural.w, box.height / natural.h);
  const w = natural.w * s;
  const h = natural.h * s;
  return { x: box.left + (box.width - w) * pos.x + u * w, y: box.top + (box.height - h) * pos.y + v * h, scale: s };
}

export interface SceneInput {
  width: number;
  height: number;
  phone: boolean;
  size: number;
  side: number;
  /** Balloons wanted. */
  count: number;
  /** The drawn logo (its glyph box) and its letters' top edge, when known. */
  logo: Rect | null;
  profile: Profile | null;
  faces: Circle[];
}

/** How far a face circle reaches into the bunch's ellipse (px; 0 = clear). */
export function faceOverlap(f: Circle, cx: number, cy: number, rx: number, ry: number): number {
  // The circle's centre inside the ellipse: fully overlapped.
  const ex = (f.x - cx) / rx;
  const ey = (f.y - cy) / ry;
  if (ex * ex + ey * ey <= 1) return f.r + Math.min(rx, ry);
  let d = Infinity;
  for (let i = 0; i < 32; i++) {
    const t = (i / 32) * Math.PI * 2;
    d = Math.min(d, Math.hypot(cx + Math.cos(t) * rx - f.x, cy + Math.sin(t) * ry - f.y));
  }
  return Math.max(0, f.r - d);
}

/** The bunch leans at most this far from straight up (balloons pull up, they do not lie on their side). */
export const MAX_LEAN = Math.tan((25 * Math.PI) / 180);
/** Fewest balloons the phone shrinks to before it gives up on keeping clear of the faces. */
export const MIN_COUNT = 10;

/** Bunch size (px) for n balloons of radius r: the dome's area grows with the count. */
function bunchSize(phone: boolean, r: number, n: number): { W: number; H: number } {
  const k = Math.sqrt(n / (phone ? 12 : 16));
  return phone ? { W: r * 6.2 * k, H: r * 5 * k } : { W: r * 9 * k, H: r * 4.8 * k };
}

interface Candidate {
  score: number;
  kx: number;
  ky: number;
  cx: number;
  H: number;
  W: number;
  overlap: number;
}

/** Pure: the scene for a hero of this size. */
export function balloonScene(input: SceneInput): BalloonScene {
  const { width, height, phone, size, side, logo, profile, faces } = input;
  // Phone balloons are at least 34px across; desktop ~54px on a 540px hero.
  const r0 = phone ? Math.min(20, Math.max(17, width * 0.044)) * size : Math.min(32, Math.max(20, height * 0.05)) * size;
  const ceiling = phone ? 10 : NAVBAR + 8;
  const canvasWidth = phone ? width : Math.min(width, Math.max(width * 0.62, 760));
  const rightLimit = phone ? width - 6 : Math.min(width * 0.52, canvasWidth - 20);
  const leftLimit = phone ? 6 : 12;
  const targetX = phone ? width * 0.5 : width * 0.2;
  // Free string between the knot and the lowest balloons: you can count the strings.
  const minString = r0 * (phone ? 1.3 : 2.1);
  const knots: number[] = [];
  if (profile) {
    for (let i = 0; i < profile.tops.length; i += 2) if (Number.isFinite(profile.tops[i])) knots.push(profile.x0 + i * profile.step);
  } else if (logo) {
    for (let k = 0.15; k <= 0.86; k += 0.05) knots.push(logo.left + logo.width * k);
  }

  /** Best spot for n balloons: hard limits on the lean and (unless `soft`) on the faces. */
  const search = (n: number, soft: boolean): Candidate | null => {
    const { W: Wt, H: Ht } = bunchSize(phone, r0, n);
    let best: Candidate | null = null;
    for (const kx of knots) {
      const ky = profile ? profileTop(profile, kx) : (logo?.top ?? height * 0.4);
      if (!Number.isFinite(ky) || ky - ceiling < Ht * 0.5) continue;
      for (let o = -0.4; o <= 0.8001; o += 0.1) {
        const cx = kx + side * o * Wt;
        const l = cx - Wt / 2;
        const rr = cx + Wt / 2;
        if (l < leftLimit || rr > rightLimit) continue;
        const floor = Math.min(profileMin(profile, l, rr) - r0 * 0.3, ky - minString);
        const H = Math.min(Ht, floor - ceiling);
        if (H < Ht * 0.6) continue;
        const cy = floor - H / 2;
        if (Math.abs(cx - kx) > MAX_LEAN * (ky - cy)) continue;
        let overlap = 0;
        // A little air between the bunch and any face.
        for (const f of faces) overlap += faceOverlap({ x: f.x, y: f.y, r: f.r + r0 * 0.4 }, cx, cy, Wt / 2, H / 2);
        if (!soft && overlap > 0) continue;
        const score = (H / Ht) * 3 - (overlap / Math.max(1, r0)) * 1.2 - (Math.abs(cx - targetX) / width) * 1.5 - Math.abs(o) * 0.25;
        if (!best || score > best.score) best = { score, kx, ky, cx, H, W: Wt * Math.min(1, H / Ht), overlap };
      }
    }
    return best;
  };

  // The full bunch if it fits clear of the faces; on a phone, fewer balloons before it leans further.
  let count = input.count;
  let best = search(count, false);
  if (phone) {
    while (!best && count > MIN_COUNT) {
      count = Math.max(MIN_COUNT, count - 2);
      best = search(count, false);
    }
  }
  if (!best) best = search(count, true);
  if (!best) {
    // No room found: a smaller bunch straight above the middle of the logo (or a fallback point).
    const { W: Wt, H: Ht } = bunchSize(phone, r0, count);
    const kx = logo ? logo.left + logo.width * 0.4 : width * 0.2;
    const ky = logo ? Math.min(profileTop(profile, kx), logo.top + logo.height * 0.5) : height * 0.45;
    const kyf = Number.isFinite(ky) ? ky : (logo?.top ?? height * 0.45);
    const H = Math.max(r0 * 2.6, Math.min(Ht, kyf - r0 * 1.5 - ceiling));
    best = { score: 0, kx, ky: kyf, cx: kx, H, W: Wt * Math.min(1, H / Ht), overlap: 0 };
  }
  const { H: Hfull } = bunchSize(phone, r0, count);
  const k = Math.max(0.72, Math.min(1, best.H / Hfull));
  const r = r0 * k;
  const H = best.H;
  const W = best.W;
  const cy = Math.min(best.ky - minString, profileMin(profile, best.cx - W / 2, best.cx + W / 2) - r * 0.3) - H / 2;
  const knot = { x: best.kx, y: best.ky + 1.5 };
  return {
    width,
    height,
    phone,
    knot,
    bunch: { cx: best.cx, cy, rx: W / 2, ry: H / 2 },
    r,
    count,
    ceiling,
    lean: (best.cx - knot.x) / Math.max(20, knot.y - cy),
    profile,
    faces,
    canvasWidth,
  };
}

// ---- DOM ------------------------------------------------------------------------------

function parsePos(raw: string): { x: number; y: number } {
  const m = raw.match(/(-?[\d.]+)%\s+(-?[\d.]+)%/);
  return m ? { x: Number(m[1]) / 100, y: Number(m[2]) / 100 } : { x: 0.5, y: 0.5 };
}

export interface LogoShape {
  /** The logo image's URL (for the alpha mask) and its drawn glyph box. */
  src: string;
  box: Rect;
}

/** The logo's drawn glyph box in layer space (object-fit and object-position applied). */
export function measureLogo(layer: HTMLElement, section: HTMLElement): LogoShape | null {
  const img = section.querySelector<HTMLImageElement>("[data-testid='hero-logo'] img");
  if (!img || img.naturalWidth === 0) return null;
  const origin = layer.getBoundingClientRect();
  const rc = img.getBoundingClientRect();
  if (rc.width < 4 || rc.height < 4) return null;
  const cs = getComputedStyle(img);
  const box = { left: rc.left - origin.left, top: rc.top - origin.top, width: rc.width, height: rc.height };
  const fit = cs.objectFit === "contain" || cs.objectFit === "cover" ? cs.objectFit : "fill";
  const pos = parsePos(cs.objectPosition);
  const a = imagePoint(box, { w: img.naturalWidth, h: img.naturalHeight }, fit, pos, 0, 0);
  const b = imagePoint(box, { w: img.naturalWidth, h: img.naturalHeight }, fit, pos, 1, 1);
  return { src: img.currentSrc || img.src, box: { left: a.x, top: a.y, width: b.x - a.x, height: b.y - a.y } };
}

/** Loads the logo again with CORS and reads its alpha; resolves null if it cannot (a tainted canvas, an error). */
export function loadLogoProfile(shape: LogoShape): Promise<Profile | null> {
  return new Promise((resolve) => {
    const im = new Image();
    im.crossOrigin = "anonymous";
    im.decoding = "async";
    im.onload = () => {
      try {
        const w = Math.max(2, Math.min(400, Math.round(shape.box.width)));
        const h = Math.max(2, Math.round((w * im.naturalHeight) / Math.max(1, im.naturalWidth)));
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const ctx = c.getContext("2d", { willReadFrequently: true });
        if (!ctx) return resolve(null);
        ctx.drawImage(im, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;
        const alpha = new Uint8ClampedArray(w * h);
        for (let i = 0; i < w * h; i++) alpha[i] = data[i * 4 + 3];
        resolve(profileFromAlpha(alpha, w, h, shape.box));
      } catch (error: unknown) {
        void error;
        resolve(null);
      }
    };
    im.onerror = () => resolve(null);
    im.src = shape.src;
  });
}

/** The faces in the backdrop, in layer space. */
export function measureFaces(layer: HTMLElement, section: HTMLElement, faces: readonly { x: number; y: number; r: number }[]): Circle[] {
  const origin = layer.getBoundingClientRect();
  for (const img of Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]"))) {
    const rc = img.getBoundingClientRect();
    if (rc.width < 1 || rc.height < 1 || img.naturalWidth === 0) continue;
    const cs = getComputedStyle(img);
    const fit = cs.objectFit === "contain" || cs.objectFit === "cover" ? cs.objectFit : "fill";
    const pos = parsePos(cs.objectPosition);
    const box = { left: rc.left - origin.left, top: rc.top - origin.top, width: rc.width, height: rc.height };
    return faces.map((f) => {
      const p = imagePoint(box, { w: img.naturalWidth, h: img.naturalHeight }, fit, pos, f.x, f.y);
      return { x: p.x, y: p.y, r: f.r * img.naturalWidth * p.scale };
    });
  }
  return [];
}
