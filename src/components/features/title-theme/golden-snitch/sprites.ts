/**
 * Pre-rendered pieces of the Snitch, drawn once per page (and per mood):
 * the shaded gold sphere, a wing, the warm aura and the specular hot spot.
 * The frame loop only rotates, scales and composites these.
 */

/** Sprite radius of the sphere, in sprite pixels (drawn down to ~15 CSS px). */
export const BODY_PX = 96;
export const WING_W = 220;
export const WING_H = 80;
/** The wing's span axis (leading-edge spar) sits this far down the sprite. */
export const WING_AXIS = 14;
export const GLOW_PX = 128;
export const SPEC_PX = 48;

export interface SnitchSprites {
  body: HTMLCanvasElement;
  /** The sphere's lid and cup seen while it is open (interior glow). */
  interior: HTMLCanvasElement;
  wing: HTMLCanvasElement;
  /** The same wing, blurred: the samples of the beat blur are drawn with it. */
  wingSoft: HTMLCanvasElement;
  glow: HTMLCanvasElement;
  spec: HTMLCanvasElement;
  /** Gold of the trail and the flash for this mood, "r g b". */
  gold: string;
  goldHot: string;
}

type Rgb = readonly [number, number, number];

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  return ctx ? [c, ctx] : null;
}

/** Candle gold, pulled toward a cold greyed brass and darkened by the mood. */
export function tone(rgb: Rgb, brightness: number, tarnish: number): Rgb {
  const grey = (rgb[0] * 0.3 + rgb[1] * 0.55 + rgb[2] * 0.15) * 0.92;
  const brass: Rgb = [grey * 1.02, grey * 0.98, grey * 0.86];
  const ch = (i: 0 | 1 | 2) => Math.round(Math.min(255, (rgb[i] + (brass[i] - rgb[i]) * tarnish) * brightness));
  return [ch(0), ch(1), ch(2)];
}

function css(rgb: Rgb, a = 1): string {
  return `rgb(${rgb[0]} ${rgb[1]} ${rgb[2]} / ${a})`;
}

/**
 * The sphere, lit from straight above at about 45 degrees (the loop rotates
 * the sprite so this light points at the scene's key light). Polished gold
 * reads as metal through contrast: a bright sky reflection over the top, a
 * dark horizon band under it, warm bounce light along the bottom rim.
 */
function drawBody(ctx: CanvasRenderingContext2D, brightness: number, tarnish: number): void {
  const R = BODY_PX;
  const c = R + 4;
  const t = (rgb: Rgb, a = 1) => css(tone(rgb, brightness, tarnish), a);
  ctx.save();
  ctx.beginPath();
  ctx.arc(c, c, R, 0, Math.PI * 2);
  ctx.clip();

  const base = ctx.createRadialGradient(c, c - R * 0.42, R * 0.05, c, c + R * 0.1, R * 1.12);
  base.addColorStop(0, t([255, 236, 160]));
  base.addColorStop(0.18, t([246, 200, 84]));
  base.addColorStop(0.45, t([214, 150, 38]));
  base.addColorStop(0.75, t([140, 86, 16]));
  base.addColorStop(1, t([46, 26, 4]));
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, c * 2, c * 2);

  // The horizon of the reflected world: a dark band just under the middle.
  const band = ctx.createLinearGradient(0, c - R, 0, c + R);
  band.addColorStop(0, "rgb(0 0 0 / 0)");
  band.addColorStop(0.5, "rgb(0 0 0 / 0)");
  band.addColorStop(0.6, t([40, 20, 0], 0.5));
  band.addColorStop(0.72, "rgb(0 0 0 / 0.12)");
  band.addColorStop(0.86, "rgb(0 0 0 / 0)");
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, c * 2, c * 2);

  // Warm bounce light under the horizon, strongest along the bottom rim.
  const bounce = ctx.createRadialGradient(c, c + R * 1.05, R * 0.2, c, c + R * 0.9, R * 0.9);
  bounce.addColorStop(0, t([255, 196, 90], 0.55));
  bounce.addColorStop(1, t([255, 196, 90], 0));
  ctx.fillStyle = bounce;
  ctx.fillRect(0, 0, c * 2, c * 2);

  // Sky reflection: a soft bright cap over the top third.
  const sky = ctx.createRadialGradient(c, c - R * 0.7, R * 0.1, c, c - R * 0.55, R * 0.75);
  sky.addColorStop(0, t([255, 246, 210], 0.55));
  sky.addColorStop(1, t([255, 246, 210], 0));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, c * 2, c * 2);

  // Fresnel: the limb darkens, then a hair of light right at the edge.
  const limb = ctx.createRadialGradient(c, c, R * 0.72, c, c, R);
  limb.addColorStop(0, "rgb(0 0 0 / 0)");
  limb.addColorStop(0.85, "rgb(20 10 0 / 0.35)");
  limb.addColorStop(1, t([255, 214, 130], 0.5));
  ctx.fillStyle = limb;
  ctx.fillRect(0, 0, c * 2, c * 2);
  ctx.restore();
}

/** Inside of the opened Snitch: a shallow gold cup full of light. */
function drawInterior(ctx: CanvasRenderingContext2D, brightness: number, tarnish: number): void {
  const R = BODY_PX;
  const c = R + 4;
  const g = ctx.createRadialGradient(c, c, 0, c, c, R);
  const t = (rgb: Rgb, a = 1) => css(tone(rgb, brightness, tarnish), a);
  g.addColorStop(0, "rgb(255 252 235 / 1)");
  g.addColorStop(0.35, t([255, 228, 150]));
  g.addColorStop(0.8, t([200, 130, 30]));
  g.addColorStop(1, t([90, 52, 8]));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(c, c, R, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * A wing: thin, silvery, ribbed, like the film's prop. Root at (0, WING_AXIS),
 * span along +x. A bright leading-edge spar, ten ribs fanning to a scalloped
 * trailing edge, translucent membrane between them, thinning toward the tip.
 */
function drawWing(ctx: CanvasRenderingContext2D): void {
  const W = WING_W;
  const H = WING_H;
  const A = WING_AXIS;
  const tip = { x: W - 4, y: A + 6 };
  const ribs = 10;
  // Trailing-edge points, from the tip back to the root.
  const trail: { x: number; y: number }[] = [];
  for (let i = 0; i <= ribs; i++) {
    const t = i / ribs;
    const x = tip.x - t * (tip.x - 10);
    // Deepest chord a third of the way out from the root, like a fan.
    const depth = (H - A - 6) * Math.sin(Math.min(1, (1 - t) * 1.1 + 0.08) * Math.PI * 0.62 + t * 0.9) * (0.25 + 0.75 * t);
    trail.push({ x, y: A + 6 + depth * (0.6 + 0.4 * Math.sin(t * Math.PI)) });
  }

  const outline = new Path2D();
  outline.moveTo(0, A);
  outline.bezierCurveTo(W * 0.3, A - 12, W * 0.72, A - 10, tip.x, tip.y);
  for (let i = 1; i < trail.length; i++) {
    const p = trail[i - 1];
    const q = trail[i];
    // Scallops: each panel's edge bows inward between two ribs.
    outline.quadraticCurveTo((p.x + q.x) / 2, (p.y + q.y) / 2 - 7, q.x, q.y);
  }
  outline.lineTo(0, A + 8);
  outline.closePath();

  const membrane = ctx.createLinearGradient(0, 0, W, 0);
  membrane.addColorStop(0, "rgb(232 234 238 / 0.62)");
  membrane.addColorStop(0.5, "rgb(206 212 222 / 0.36)");
  membrane.addColorStop(1, "rgb(196 204 218 / 0.16)");
  ctx.fillStyle = membrane;
  ctx.fill(outline);

  // A cool sheen across the middle of the membrane.
  const sheen = ctx.createLinearGradient(0, A, 0, H);
  sheen.addColorStop(0, "rgb(255 255 255 / 0.35)");
  sheen.addColorStop(0.5, "rgb(255 255 255 / 0)");
  sheen.addColorStop(1, "rgb(120 130 150 / 0.25)");
  ctx.save();
  ctx.clip(outline);
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  // Ribs, fanning from the root to each scallop point.
  ctx.lineCap = "round";
  for (let i = 0; i < trail.length; i++) {
    const q = trail[i];
    ctx.strokeStyle = "rgb(140 148 162 / 0.75)";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(6, A + 3);
    ctx.quadraticCurveTo(q.x * 0.55, A + (q.y - A) * 0.25, q.x, q.y);
    ctx.stroke();
    ctx.strokeStyle = "rgb(240 244 250 / 0.6)";
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }
  // Leading-edge spar.
  ctx.strokeStyle = "rgb(250 250 252 / 1)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, A + 1);
  ctx.bezierCurveTo(W * 0.3, A - 11, W * 0.72, A - 9, tip.x, tip.y);
  ctx.stroke();
  ctx.strokeStyle = "rgb(170 176 190 / 0.8)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function drawGlow(ctx: CanvasRenderingContext2D, rgb: Rgb): void {
  const c = GLOW_PX / 2;
  const g = ctx.createRadialGradient(c, c, 0, c, c, c);
  g.addColorStop(0, css(rgb, 1));
  g.addColorStop(0.25, css(rgb, 0.45));
  g.addColorStop(0.6, css(rgb, 0.1));
  g.addColorStop(1, css(rgb, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, GLOW_PX, GLOW_PX);
}

function drawSpec(ctx: CanvasRenderingContext2D): void {
  const c = SPEC_PX / 2;
  const g = ctx.createRadialGradient(c, c, 0, c, c, c);
  g.addColorStop(0, "rgb(255 255 250 / 1)");
  g.addColorStop(0.18, "rgb(255 250 225 / 0.95)");
  g.addColorStop(0.45, "rgb(255 230 160 / 0.35)");
  g.addColorStop(1, "rgb(255 220 140 / 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SPEC_PX, SPEC_PX);
}

export function buildSprites(brightness: number, tarnish: number): SnitchSprites | null {
  const size = (BODY_PX + 4) * 2;
  const body = canvas(size, size);
  const interior = canvas(size, size);
  const wing = canvas(WING_W, WING_H);
  const wingSoft = canvas(WING_W + 16, WING_H + 16);
  const glow = canvas(GLOW_PX, GLOW_PX);
  const spec = canvas(SPEC_PX, SPEC_PX);
  if (!body || !interior || !wing || !wingSoft || !glow || !spec) return null;
  drawBody(body[1], brightness, tarnish);
  drawInterior(interior[1], brightness, tarnish);
  drawWing(wing[1]);
  // ctx.filter is missing in older Safari: the soft wing is then just the wing.
  wingSoft[1].filter = "blur(3px)";
  wingSoft[1].drawImage(wing[0], 8, 8);
  const gold = tone([255, 196, 72], brightness, tarnish);
  const hot = tone([255, 236, 170], brightness, tarnish);
  drawGlow(glow[1], gold);
  drawSpec(spec[1]);
  return {
    body: body[0],
    interior: interior[0],
    wing: wing[0],
    wingSoft: wingSoft[0],
    glow: glow[0],
    spec: spec[0],
    gold: `${gold[0]} ${gold[1]} ${gold[2]}`,
    goldHot: `${hot[0]} ${hot[1]} ${hot[2]}`,
  };
}
