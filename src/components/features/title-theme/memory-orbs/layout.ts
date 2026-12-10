/**
 * The orbs' scene: the track on the logo's letter tops, how many orbs of what
 * size it holds, and their seats. `orbScene` is pure (tested); `measureOrbLogo`
 * reads the hero's DOM (call it from a measure step only).
 */

import type { Rect } from "../kit/geometry";
import { heroLogoElement, measureLogo, NAVBAR_PX, PHONE_WIDTH } from "../kit/hero-dom";
import { logoInkBox } from "../kit/logo-pixels";
import type { OrbsParams } from "./params";
import { buildTrack, centrePath, fitOrbs, flatTrack, inkSpan, seatsOn, type Track } from "./track";

export { PHONE_WIDTH };

export interface OrbScene {
  width: number;
  height: number;
  phone: boolean;
  track: Track;
  seats: number[];
  /** Orbs and their diameter (px). */
  n: number;
  d: number;
  /** Highest a dropped orb's centre starts (clear of the navbar's items). */
  dropTop: number;
  /** The track follows the letters (false: the logo box's top edge, no readable logo). */
  onLetters: boolean;
}

/** The logo's letter tops in layer space: per column from `left`, the layer y (Infinity = none). */
export interface LogoTops {
  left: number;
  tops: Float32Array;
}

/**
 * Phone (Dec 10 2026, owner: "the orbs sit over the logo letters"): the balls rest a hair
 * ABOVE the letters (antialiased edges and the drop shadow no longer read as a ball sunk
 * into a letter), and the end seats stay a full radius in from the ends of the letter
 * tops, so no ball hangs over the last letter's corner.
 */
export function perchClearance(phone: boolean, d: number): number {
  return phone ? Math.max(2, d * 0.08) : 0;
}

function trackOnTops(t: LogoTops, d: number, clear: number): Track | null {
  const span = inkSpan(t.tops);
  if (!span) return null;
  const path = centrePath(t.tops, d / 2);
  if (clear > 0) for (let i = 0; i < path.length; i++) path[i] -= clear;
  return buildTrack(path, t.left, span.first, span.last);
}

/** Pure: the scene for a hero of this size, from the letter tops when readable, else the logo box. */
export function orbScene(width: number, height: number, phone: boolean, params: OrbsParams, tops: LogoTops | null, logo: Rect | null): OrbScene | null {
  const want = phone ? params.phoneCount : params.count;
  const ideal = (phone ? 34 : 0.08 * height) * params.size;
  const min = (phone ? 20 : 0.07 * height) * Math.min(1, params.size);
  let track: Track | null = null;
  let fit = { n: want, d: ideal };
  const span = tops ? inkSpan(tops.tops) : null;
  if (tops && span) {
    fit = fitOrbs((span.last - span.first) * 1.06, want, ideal, min);
    track = trackOnTops(tops, fit.d, perchClearance(phone, fit.d));
    for (let i = 0; i < 2 && track; i++) {
      const next = fitOrbs(track.length, want, ideal, min);
      if (next.n === fit.n && Math.abs(next.d - fit.d) < fit.d * 0.04) break;
      fit = next;
      track = trackOnTops(tops, fit.d, perchClearance(phone, fit.d));
    }
  }
  const onLetters = track !== null;
  if (!track) {
    if (!logo || logo.width < 8) return null;
    fit = fitOrbs(logo.width, want, ideal, min);
    track = flatTrack(logo.left, logo.left + logo.width, logo.top - fit.d / 2);
  }
  const r = fit.d / 2;
  const spacing = (track.length - r * 1.1) / Math.max(1, fit.n);
  const seats = seatsOn(track, fit.n + 1, r * (phone && onLetters ? 1 : 0.55), spacing * 0.22, fit.d * 1.02);
  return { width, height, phone, track, seats, n: fit.n, d: fit.d, dropTop: (phone ? 8 : NAVBAR_PX + 8) + r, onLetters };
}

/** The logo <img> and where its letters are drawn (layer space), or nulls. Reads layout. */
export function measureOrbLogo(section: HTMLElement, origin: DOMRect): { img: HTMLImageElement | null; box: Rect | null; ink: Rect | null } {
  const box = measureLogo(section, origin);
  const el = heroLogoElement(section);
  const img = el instanceof HTMLImageElement ? el : null;
  const ink = img && box && img.naturalWidth > 0 ? logoInkBox(img, box) : null;
  return { img, box, ink };
}
