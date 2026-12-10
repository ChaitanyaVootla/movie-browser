/**
 * Where the hole sits in the hero, and where space (black, with stars) shows.
 * Pure, from measured rects (client CSS px), so it is unit-tested.
 *
 * Rule (owner, Dec 2026): the shadow, the photon ring and the disk's bright
 * front band never sit under the title. Only the faint outer disk and the stars
 * may pass behind the text. So the hole goes in the free band ABOVE the logo
 * (below the desktop navbar), centred in it, and shrinks if that band is
 * shorter than its default size allows.
 * - Desktop: above the logo, over the title's left half (x from the skin box),
 *   space over the dark left of the hero, fading out where the still's own
 *   dark fade ends (no stars on the ice or on Cooper).
 * - Phone (owner, Dec 10 2026): the hole REPLACES the still. It is centred in
 *   the free band above the title, larger, and space fills the whole hero (the
 *   canvas covers the hero and the still fades out once the hole has drawn).
 */

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface PlaceInput {
  phone: boolean;
  viewportWidth: number;
  /** The hero section. */
  hero: Rect;
  /** The title logo (image) box, if laid out. */
  logo: Rect | null;
  /** The skin's box (its CSS position: the default centre and size). */
  box: Rect;
  /** Fixed navbar height over the hero (desktop 64, phone 0). */
  navHeight: number;
  /** Shadow radius the box asks for at rest, CSS px. */
  defaultRadius: number;
}

export interface Placement {
  /** Hole centre, client CSS px. */
  x: number;
  y: number;
  /** Shadow radius, CSS px. */
  radius: number;
  /** Space: full up to client x = xFull, gone by xZero (Infinity = no edge). */
  skyXFull: number;
  skyXZero: number;
  /** Space round the hole: full within rFull, gone by rZero (0 = no radial edge). */
  skyRFull: number;
  skyRZero: number;
}

/**
 * How far the hole's bright parts reach above and below its centre, in shadow
 * radii, at the rest pose: the lensed far side arcs over and under the shadow
 * to about 1.3 radii, plus its glow.
 */
export const CLEARANCE = 1.42;
const LOGO_GAP = 14;
const NAV_GAP = 6;
/** Never smaller than this share of the default (a hole too small to read is worse). */
const MIN_SHARE = 0.6;
/**
 * Desktop: black space to here (share of the viewport width), gone by
 * SKY_X_ZERO, across the still's own fade. The shader stops the stars half a
 * ramp earlier (0.25 .. 0.37), so none sits on the ice.
 */
const SKY_X_FULL = 0.31;
const SKY_X_ZERO = 0.43;
/** Phone: the largest shadow radius, as a share of the hero width. */
const PHONE_MAX_SHARE = 0.21;

export function placeHole(input: PlaceInput): Placement {
  const { hero, logo, box, navHeight, defaultRadius } = input;
  const top = hero.top + navHeight + NAV_GAP;
  const logoTop = logo && logo.height > 0 ? logo.top : box.top + box.height / 2 + defaultRadius * CLEARANCE * 2;
  const bottom = Math.min(logoTop - LOGO_GAP, hero.top + hero.height);
  const room = Math.max(0, bottom - top);
  const cap = input.phone ? Math.max(defaultRadius, hero.width * PHONE_MAX_SHARE) : defaultRadius;
  const radius = Math.max(defaultRadius * MIN_SHARE, Math.min(cap, room / (2 * CLEARANCE)));
  const y = room > 0 ? (top + bottom) / 2 : box.top + box.height / 2;

  if (input.phone) {
    return {
      x: hero.left + hero.width / 2,
      y,
      radius,
      skyXFull: Infinity,
      skyXZero: Infinity,
      skyRFull: 0,
      skyRZero: 0,
    };
  }
  return {
    x: box.left + box.width / 2,
    y,
    radius,
    skyXFull: input.viewportWidth * SKY_X_FULL,
    skyXZero: input.viewportWidth * SKY_X_ZERO,
    skyRFull: 0,
    skyRZero: 0,
  };
}
