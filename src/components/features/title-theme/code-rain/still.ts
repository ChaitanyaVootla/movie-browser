/**
 * What the rain knows about the still it falls beside. Measured on the pinned
 * TMDB backdrop (3840x2160), in fractions of the picture. Pure data + helpers.
 *
 * The face exclusion is centred on the pinned focal point (the hero sets it as
 * the image's `object-position`), so it follows a re-pin; the rest (hands,
 * shades) belong to this one still and are used only while it is on screen.
 */

import { imageEllipse, type Box, type Ellipse } from "./field";

/** The pinned still: Morpheus in the red chair. */
export const PINNED_STILL = "5L0RxqIZQivZPxAcM9Yssd9lKqn";

/** Around the focal point: the head, the shades and the chin (fractions of the picture). */
const FACE_RX = 0.17;
const FACE_RY = 0.38;

/** His left hand on the chair arm, bottom left of the picture. */
const HANDS: readonly [number, number, number, number][] = [
  [0.035, 0.94, 0.09, 0.14],
  [0.985, 0.94, 0.06, 0.14],
];

/** The two lenses (centre x, centre y, radius x, radius y), kept a little inside the rims. */
export const LENSES: readonly [number, number, number, number][] = [
  [0.5975, 0.2265, 0.0222, 0.0305],
  [0.6775, 0.2235, 0.0238, 0.0305],
];

export function isPinnedStill(src: string | null | undefined): boolean {
  return typeof src === "string" && src.includes(PINNED_STILL);
}

/** Where nothing may fall, in canvas space. */
export function exclusionsFor(
  image: Box | null,
  focal: { x: number; y: number } | null,
  pinned: boolean
): Ellipse[] {
  if (!image) return [];
  const f = focal ?? (pinned ? { x: 0.64, y: 0.28 } : null);
  const out: Ellipse[] = [];
  if (f) out.push(imageEllipse(image, f.x, Math.max(f.y, 0.3), FACE_RX, FACE_RY));
  if (pinned) for (const [x, y, rx, ry] of HANDS) out.push(imageEllipse(image, x, y, rx, ry));
  return out;
}

/**
 * The lenses in canvas space, or none when the picture is cropped (its box's
 * aspect is not the image's own): then the shades are not where we measured.
 */
export function lensesFor(image: Box | null, naturalW: number, naturalH: number): Ellipse[] {
  if (!image || naturalW <= 0 || naturalH <= 0) return [];
  const boxAspect = image.width / Math.max(1, image.height);
  const aspect = naturalW / naturalH;
  if (Math.abs(boxAspect / aspect - 1) > 0.015) return [];
  return LENSES.map(([x, y, rx, ry]) => imageEllipse(image, x, y, rx, ry));
}
