/**
 * Where the snap's canvas sits. Not the whole hero: a box around the logo that
 * reaches up and to the right, where the wind carries the ash. The ash thins
 * out by 0.55 of the hero's width on desktop (it never drifts over the faces in
 * the picture for long); on phones it leaves by the right edge.
 *
 * Pure: rectangles in, rectangles out (CSS px, relative to the skin's layer).
 */

export const PHONE_WIDTH = 768;

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Region extends Rect {
  /** Free flakes thin out between these x (layer CSS px). */
  fadeX0: number;
  fadeX1: number;
}

/** Room kept above the logo for the drift, and below it for Endgame's trail. */
const ABOVE = 230;
const ABOVE_PHONE = 190;
const BELOW = 110;
const BELOW_PHONE = 80;

export function canvasRegion(layer: { width: number; height: number }, logo: Rect, hero: Rect, phone: boolean): Region {
  const logoRight = logo.left + logo.width;
  const logoBottom = logo.top + logo.height;
  if (phone) {
    const top = Math.max(0, Math.floor(logo.top - ABOVE_PHONE));
    const bottom = Math.min(layer.height, Math.ceil(logoBottom + BELOW_PHONE));
    const width = Math.max(1, Math.round(layer.width));
    return {
      left: 0,
      top,
      width,
      height: Math.max(1, bottom - top),
      fadeX0: width - 70,
      fadeX1: width + 40,
    };
  }
  const left = Math.max(0, Math.floor(logo.left - 28));
  const top = Math.max(0, Math.floor(logo.top - ABOVE));
  const fadeX1 = Math.max(logoRight + 150, hero.left + hero.width * 0.55);
  const right = Math.min(layer.width, Math.ceil(Math.max(logoRight + 260, fadeX1 + 40)));
  const bottom = Math.min(layer.height, Math.ceil(logoBottom + BELOW));
  const fadeEnd = Math.min(fadeX1, right - 6);
  return {
    left,
    top,
    width: Math.max(1, right - left),
    height: Math.max(1, bottom - top),
    fadeX0: fadeEnd - Math.max(140, (fadeEnd - logo.left) * 0.42),
    fadeX1: fadeEnd,
  };
}

/**
 * Where the image is painted inside its element (`object-fit: contain`,
 * `object-position: left center`), CSS px.
 */
export function containedBox(box: Rect, naturalWidth: number, naturalHeight: number): Rect {
  const scale = Math.min(box.width / Math.max(1, naturalWidth), box.height / Math.max(1, naturalHeight));
  const width = naturalWidth * scale;
  const height = naturalHeight * scale;
  return { left: box.left, top: box.top + (box.height - height) / 2, width, height };
}
