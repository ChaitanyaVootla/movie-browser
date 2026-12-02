/**
 * The sandworm that crosses the sand stage between stops. Where it is depends
 * only on how far the reader has scrolled through the crossing, so scrolling
 * back runs it backwards.
 *
 * Two resolutions on purpose: grains collide with a coarse chain of circles
 * (`WORM_SEGMENTS`), while the body is drawn as three times as many close-packed
 * plates, alternating ridge and furrow, each stamped from one of several
 * weathered sprites. Packed that tightly only a thin crescent of each plate
 * shows, so the body reads as one ribbed, top-lit hide rather than a string of
 * discs.
 */

/** Physics resolution: the circles grains collide with. */
export const WORM_SEGMENTS = 46;
/** Gap between neighbouring physics segments, as a share of the body radius. */
const SEGMENT_GAP = 0.42;
/** Plates drawn per physics segment. */
const PLATES_PER_SEGMENT = 3;
const PLATES = (WORM_SEGMENTS - 1) * PLATES_PER_SEGMENT + 1;
/** Differently weathered sprites, so neighbouring plates never look stamped. */
const VARIANTS = 6;
/** Sprites are painted larger than they are drawn, for clean edges. */
const SUPERSAMPLE = 1.7;
const PATH_SAMPLES = 420;
const SAND_RGB = "227, 192, 141";
const BONE_RGB = "241, 233, 218";

export interface Worm {
  /** Body radius in CSS pixels. */
  radius: number;
  /** Segment centres and radii for the current frame, head first. */
  x: Float32Array;
  y: Float32Array;
  r: Float32Array;
  /** Put the worm at `t` (0 to 1) of a crossing; `direction` 1 = left to right. */
  place(t: number, direction: 1 | -1): void;
  draw(ctx: CanvasRenderingContext2D): void;
}

/** Small seeded generator: the hide must look the same on every frame. */
function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * One plate of hide, lit from the upper left in screen space (plates are never
 * rotated, so the light stays put as the body turns). `ridge` plates are the
 * raised rings: paler, with a harder rim light.
 */
function paintPlate(
  radius: number,
  dpr: number,
  variant: number,
  ridge: boolean
): HTMLCanvasElement | null {
  const sprite = document.createElement("canvas");
  const scale = dpr * SUPERSAMPLE;
  const size = Math.ceil(radius * 2 * scale) + 4;
  sprite.width = size;
  sprite.height = size;
  const ctx = sprite.getContext("2d");
  if (!ctx) return null;
  const c = size / 2;
  const r = radius * scale;
  const random = seeded(977 + variant * 131 + (ridge ? 17 : 0));

  ctx.save();
  ctx.beginPath();
  ctx.arc(c, c, r, 0, Math.PI * 2);
  ctx.clip();

  // Hide: warm where the light lands, falling to black underneath.
  const hide = ctx.createRadialGradient(c - r * 0.28, c - r * 0.5, r * 0.04, c, c + r * 0.1, r * 1.05);
  hide.addColorStop(0, ridge ? "#7a5330" : "#5e3d22");
  hide.addColorStop(0.32, ridge ? "#4a2f19" : "#372211");
  hide.addColorStop(0.7, "#180e06");
  hide.addColorStop(1, "#050201");
  ctx.fillStyle = hide;
  ctx.fillRect(0, 0, size, size);

  // Grit: pale and dark flecks, densest near the lit edge.
  for (let i = 0; i < 260; i += 1) {
    const angle = Math.PI * (1 + random());
    const reach = r * (0.55 + random() * 0.45);
    const px = c + Math.cos(angle) * reach;
    const py = c + Math.sin(angle) * reach;
    const pale = random() > 0.45;
    ctx.fillStyle = pale
      ? `rgba(${SAND_RGB}, ${0.06 + random() * 0.2})`
      : `rgba(0, 0, 0, ${0.12 + random() * 0.28})`;
    const dot = r * (0.006 + random() * 0.02);
    ctx.beginPath();
    ctx.arc(px, py, dot, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cracks running back from the edge, a few per plate.
  ctx.lineCap = "round";
  const cracks = 5 + Math.floor(random() * 5);
  for (let i = 0; i < cracks; i += 1) {
    const angle = Math.PI * (1.05 + random() * 0.9);
    const from = r * (0.9 + random() * 0.08);
    const to = r * (0.62 + random() * 0.2);
    const bend = (random() - 0.5) * 0.16;
    ctx.strokeStyle = `rgba(0, 0, 0, ${0.3 + random() * 0.35})`;
    ctx.lineWidth = r * (0.008 + random() * 0.014);
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(angle) * from, c + Math.sin(angle) * from);
    ctx.lineTo(c + Math.cos(angle + bend) * to, c + Math.sin(angle + bend) * to);
    ctx.stroke();
  }
  ctx.restore();

  // The plate's own edge, dark, so the furrow behind it reads as depth.
  ctx.strokeStyle = "rgba(0, 0, 0, 0.75)";
  ctx.lineWidth = r * 0.035;
  ctx.beginPath();
  ctx.arc(c, c, r - ctx.lineWidth / 2, 0, Math.PI * 2);
  ctx.stroke();

  // Rim light along the top, broken up so it glints instead of drawing a line.
  const strength = (ridge ? 0.95 : 0.5) * (0.75 + random() * 0.25);
  const rim = ctx.createLinearGradient(0, c - r, 0, c - r * 0.3);
  rim.addColorStop(0, `rgba(${BONE_RGB}, ${strength})`);
  rim.addColorStop(0.45, `rgba(${SAND_RGB}, ${strength * 0.55})`);
  rim.addColorStop(1, `rgba(${SAND_RGB}, 0)`);
  ctx.strokeStyle = rim;
  ctx.lineWidth = r * (ridge ? 0.05 : 0.03);
  const glints = 3 + Math.floor(random() * 3);
  let cursor = Math.PI * 1.06;
  for (let i = 0; i < glints; i += 1) {
    const length = Math.PI * (0.1 + random() * 0.22);
    ctx.beginPath();
    ctx.arc(c, c, r - ctx.lineWidth * 0.9, cursor, Math.min(cursor + length, Math.PI * 1.94));
    ctx.stroke();
    cursor += length + Math.PI * (0.015 + random() * 0.05);
    if (cursor > Math.PI * 1.9) break;
  }
  return sprite;
}

/**
 * The route, left to right: in low on the left, up through the middle, out low
 * on the right. Beyond the screen edges it carries on in a straight line so the
 * body has somewhere to be before it arrives and after it leaves.
 */
function buildPath(width: number, height: number) {
  const xs = new Float32Array(PATH_SAMPLES);
  const ys = new Float32Array(PATH_SAMPLES);
  const along = new Float32Array(PATH_SAMPLES);
  const low = height * 0.9;
  const rise = height * 0.5;
  const from = -1.6;
  const to = 2.6;
  for (let i = 0; i < PATH_SAMPLES; i += 1) {
    const s = from + ((to - from) * i) / (PATH_SAMPLES - 1);
    let y = low - rise * Math.sin(Math.PI * s);
    if (s < 0) y = low - rise * Math.PI * s;
    if (s > 1) y = low + rise * Math.PI * (s - 1);
    xs[i] = s * width;
    ys[i] = y;
    if (i > 0) {
      const dx = (xs[i] ?? 0) - (xs[i - 1] ?? 0);
      const dy = (ys[i] ?? 0) - (ys[i - 1] ?? 0);
      along[i] = (along[i - 1] ?? 0) + Math.hypot(dx, dy);
    }
  }

  /** Distance along the route at which it crosses the given x. */
  const distanceAtX = (x: number): number => {
    for (let i = 1; i < PATH_SAMPLES; i += 1) {
      const x1 = xs[i] ?? 0;
      if (x1 >= x) {
        const x0 = xs[i - 1] ?? 0;
        const a0 = along[i - 1] ?? 0;
        const span = x1 - x0;
        return a0 + ((along[i] ?? 0) - a0) * (span > 0 ? (x - x0) / span : 0);
      }
    }
    return along[PATH_SAMPLES - 1] ?? 0;
  };

  /** The point `distance` along the route, written into `out`. */
  const pointAt = (distance: number, out: { x: number; y: number }) => {
    let lo = 0;
    let hi = PATH_SAMPLES - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if ((along[mid] ?? 0) <= distance) lo = mid;
      else hi = mid;
    }
    const a0 = along[lo] ?? 0;
    const span = (along[hi] ?? 0) - a0;
    const f = span > 0 ? Math.min(1, Math.max(0, (distance - a0) / span)) : 0;
    out.x = (xs[lo] ?? 0) + ((xs[hi] ?? 0) - (xs[lo] ?? 0)) * f;
    out.y = (ys[lo] ?? 0) + ((ys[hi] ?? 0) - (ys[lo] ?? 0)) * f;
  };

  return { distanceAtX, pointAt };
}

/** Full girth for most of the body, narrowing over the last quarter to the tail. */
function taper(f: number): number {
  return f < 0.72 ? 1 : 1 - Math.pow((f - 0.72) / 0.28, 1.4) * 0.72;
}

/** A ring of inward-pointing teeth on an ellipse: long, thin, slightly uneven. */
function drawTeeth(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  count: number,
  outer: number,
  inner: number,
  alpha: number,
  random: () => number
) {
  for (let i = 0; i < count; i += 1) {
    const angle = ((i + random() * 0.35) / count) * Math.PI * 2;
    const half = (Math.PI / count) * 0.42;
    const tip = inner + (random() - 0.5) * 0.06;
    const fade = ctx.createLinearGradient(
      Math.cos(angle) * rx * outer,
      Math.sin(angle) * ry * outer,
      Math.cos(angle) * rx * tip,
      Math.sin(angle) * ry * tip
    );
    fade.addColorStop(0, `rgba(${SAND_RGB}, ${alpha * 0.55})`);
    fade.addColorStop(1, `rgba(${BONE_RGB}, ${alpha})`);
    ctx.fillStyle = fade;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle - half) * rx * outer, Math.sin(angle - half) * ry * outer);
    ctx.lineTo(Math.cos(angle) * rx * tip, Math.sin(angle) * ry * tip);
    ctx.lineTo(Math.cos(angle + half) * rx * outer, Math.sin(angle + half) * ry * outer);
    ctx.closePath();
    ctx.fill();
  }
}

export function createWorm(width: number, height: number, dpr: number): Worm | null {
  // 7vmin; a little more on a tall screen, where 7vmin of the width reads as a snake.
  const radius = Math.min(width, height) * (height > width ? 0.09 : 0.07);
  const sprites: HTMLCanvasElement[] = [];
  for (let variant = 0; variant < VARIANTS; variant += 1) {
    for (const ridge of [false, true]) {
      const sprite = paintPlate(radius, dpr, variant, ridge);
      if (!sprite) return null;
      sprites.push(sprite);
    }
  }

  const path = buildPath(width, height);
  const gap = radius * SEGMENT_GAP;
  const plateGap = gap / PLATES_PER_SEGMENT;
  const bodyLength = gap * (WORM_SEGMENTS - 1);
  // Head just off one edge at t = 0; tail just off the other at t = 1.
  const start = path.distanceAtX(-radius * 1.5);
  const end = path.distanceAtX(width + radius * 1.5) + bodyLength;

  const x = new Float32Array(WORM_SEGMENTS);
  const y = new Float32Array(WORM_SEGMENTS);
  const r = new Float32Array(WORM_SEGMENTS);
  const plateX = new Float32Array(PLATES);
  const plateY = new Float32Array(PLATES);
  const plateR = new Float32Array(PLATES);
  // Fixed per plate, so the hide does not shimmer as the worm moves.
  const random = seeded(4004);
  const girth = Float32Array.from({ length: PLATES }, (_, i) => {
    const ridge = i % PLATES_PER_SEGMENT === 0;
    const swell = 1 + 0.04 * Math.sin(i * 0.19) + 0.02 * Math.sin(i * 0.63);
    const lip = i < 7 ? 1 + 0.09 * (1 - i / 7) : 1;
    return (ridge ? 1 : 0.935) * swell * lip * (0.985 + random() * 0.03);
  });
  const skin = Uint8Array.from({ length: PLATES }, (_, i) => {
    const ridge = i % PLATES_PER_SEGMENT === 0 ? 1 : 0;
    return Math.floor(random() * VARIANTS) * 2 + ridge;
  });
  const point = { x: 0, y: 0 };
  let heading = 0;

  return {
    radius,
    x,
    y,
    r,
    place(t, direction) {
      const head = start + (end - start) * t;
      for (let i = 0; i < PLATES; i += 1) {
        path.pointAt(head - i * plateGap, point);
        plateX[i] = direction === 1 ? point.x : width - point.x;
        plateY[i] = point.y;
        plateR[i] = radius * taper(i / (PLATES - 1)) * (girth[i] ?? 1);
      }
      for (let i = 0; i < WORM_SEGMENTS; i += 1) {
        const plate = i * PLATES_PER_SEGMENT;
        x[i] = plateX[plate] ?? 0;
        y[i] = plateY[plate] ?? 0;
        r[i] = radius * taper(i / (WORM_SEGMENTS - 1));
      }
      heading = Math.atan2(
        (plateY[0] ?? 0) - (plateY[6] ?? 0),
        (plateX[0] ?? 0) - (plateX[6] ?? 0)
      );
    },
    draw(ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 1;
      ctx.imageSmoothingQuality = "high";
      // Tail first, so each plate overlaps the one behind it.
      for (let i = PLATES - 1; i >= 0; i -= 1) {
        const ri = plateR[i] ?? 0;
        const xi = plateX[i] ?? 0;
        const yi = plateY[i] ?? 0;
        if (xi < -ri || xi > width + ri || yi < -ri || yi > height + ri) continue;
        const sprite = sprites[skin[i] ?? 0];
        if (sprite) ctx.drawImage(sprite, xi - ri, yi - ri, ri * 2, ri * 2);
      }

      // The mouth, turned three-quarters to the viewer: a flared lip, three rows
      // of teeth closing in, and a throat that falls away to black.
      const hx = plateX[0] ?? 0;
      const hy = plateY[0] ?? 0;
      if (hx > -radius * 2 && hx < width + radius * 2 && hy < height + radius * 2) {
        const rx = radius * 0.6;
        const ry = radius * 1.06;
        const teeth = seeded(88);
        ctx.save();
        ctx.translate(hx + Math.cos(heading) * radius * 0.34, hy + Math.sin(heading) * radius * 0.34);
        ctx.rotate(heading);

        // Lip: hide colour, lit on its upper edge.
        ctx.beginPath();
        ctx.ellipse(0, 0, rx * 1.1, ry * 1.06, 0, 0, Math.PI * 2);
        const lip = ctx.createLinearGradient(0, -ry, 0, ry);
        lip.addColorStop(0, "#6b4526");
        lip.addColorStop(0.5, "#2a1a0e");
        lip.addColorStop(1, "#080402");
        ctx.fillStyle = lip;
        ctx.fill();
        ctx.strokeStyle = `rgba(${BONE_RGB}, 0.8)`;
        ctx.lineWidth = Math.max(1, radius * 0.028);
        ctx.stroke();

        // Throat.
        ctx.beginPath();
        ctx.ellipse(0, 0, rx * 0.95, ry * 0.94, 0, 0, Math.PI * 2);
        const throat = ctx.createRadialGradient(0, 0, 0, 0, 0, ry);
        throat.addColorStop(0, "#000000");
        throat.addColorStop(0.5, "#0a0502");
        throat.addColorStop(1, "#24140a");
        ctx.fillStyle = throat;
        ctx.fill();
        ctx.clip();

        drawTeeth(ctx, rx, ry, 46, 0.95, 0.68, 0.95, teeth);
        drawTeeth(ctx, rx, ry, 34, 0.7, 0.46, 0.7, teeth);
        drawTeeth(ctx, rx, ry, 22, 0.48, 0.28, 0.42, teeth);

        // Depth: the inner rows sink into shadow.
        const depth = ctx.createRadialGradient(0, 0, ry * 0.1, 0, 0, ry * 0.75);
        depth.addColorStop(0, "rgba(0, 0, 0, 0.95)");
        depth.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = depth;
        ctx.fillRect(-rx, -ry, rx * 2, ry * 2);
        ctx.restore();
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    },
  };
}
