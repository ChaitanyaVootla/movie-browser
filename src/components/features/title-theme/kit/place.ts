/** Where a prop stands. Pure (feed it the `watchLogoLedge` reading); only `faceCircles` reads the page. */
import { clamp, clearOf, type Circle, type Rect } from "./geometry";
import { backdropPoint, faceKeepOut, isPhone, measureBackdrop, NAVBAR_PX, relRect, type Backdrop } from "./hero-dom";
import { ledgeLevel, type LogoLedge } from "./ledge";

export interface BesideOptions {
  /** Width / height of the prop's body. */
  aspect: number;
  /** Body height as a share of the hero's height on desktop [0.27] (the bar: at least 0.2 for one object). */
  share?: number;
  /** Body height on phones, px [74]. */
  phonePx?: number;
  /** Gap to the last letter, as a share of the body's width [0.12]. */
  gap?: number;
  /** Moves it up (positive) from the letters' baseline, share of the body's height [0]. */
  lift?: number;
}

export interface Standing {
  rect: Rect;
  /** "beside" = right of the wordmark on its baseline; "on-logo" = no room there (phones, wide logos): on the letter tops at the right end. */
  mode: "beside" | "on-logo";
  /** The y its base rests on. */
  floor: number;
}

const inkOf = (l: LogoLedge): Rect => l.ink ?? { left: l.width * 0.05, top: l.height * 0.4, width: l.width * 0.3, height: l.height * 0.2 };
/** The y a base spanning the middle of x..x+w rests on. */
const topsAt = (l: LogoLedge, ink: Rect, x: number, w: number): number => ledgeLevel(l.tops, ink, x + w * 0.2, x + w * 0.8) ?? ink.top + ink.height * 0.08;
const EDGE = 12;

/** The default place of an object prop: right of the wordmark, standing on its baseline; on the last letters when there is no room. */
export function besideLogo(l: LogoLedge, o: BesideOptions): Standing {
  const ink = inkOf(l);
  let h = l.phone ? (o.phonePx ?? 74) : clamp(l.height * (o.share ?? 0.27), 96, 260);
  let w = h * o.aspect;
  const maxW = l.phone ? l.width * 0.4 : l.width * 0.3;
  if (w > maxW) [w, h] = [maxW, maxW / o.aspect];
  const left = ink.left + ink.width + w * (o.gap ?? 0.12);
  const floor = ink.top + ink.height;
  if (left + w <= l.width - EDGE) return { rect: { left, top: floor - h - h * (o.lift ?? 0), width: w, height: h }, mode: "beside", floor };
  const x = Math.min(ink.left + ink.width - w, l.width - EDGE - w);
  const y = topsAt(l, ink, x, w);
  return { rect: { left: x, top: y - h, width: w, height: h }, mode: "on-logo", floor: y };
}

/** From this window width on, unless the window is tall for its width, the picture lies clear of the title: props stand where they were designed to. */
export const ROOMY_WIDTH = 1280;
/** Height / width up to which that holds. The picture is as wide as the window is tall, so a taller one (a 1366x1024 tablet is 0.75) slides it under the title. */
const ROOMY_RATIO = 0.68;
const isRoomy = () => window.innerWidth >= ROOMY_WIDTH && window.innerHeight <= window.innerWidth * ROOMY_RATIO;
/** A face (or a figure) in the title's pinned still: its centre, and its radius as a share of the picture's width. */
export type FaceSpot = readonly [u: number, v: number, r: number];

/**
 * The still's faces on screen, for `standClear` and for whatever a click sends out. Empty on phones and in a roomy window
 * (ROOMY_WIDTH, ROOMY_RATIO), where nothing may change. Reads layout: call it from `place`. A picture that has not loaded yet counts as 16:9
 * (every TMDB backdrop), so the prop does not start on a face and hop off it.
 */
export function faceCircles(section: ParentNode, origin: DOMRect, faces: readonly FaceSpot[]): Circle[] {
  if (isPhone() || isRoomy()) return [];
  const b = measureBackdrop(section, origin) ?? waitingBackdrop(section, origin);
  if (!b) return [];
  const drawn = backdropPoint(b, 1, 0).x - backdropPoint(b, 0, 0).x;
  return faces.map(([u, v, r]) => faceKeepOut(b, u, v, (r * drawn) / Math.max(origin.width, 600), origin.width));
}
function waitingBackdrop(section: ParentNode, origin: DOMRect): Backdrop | null {
  for (const img of Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]"))) {
    const r = img.getBoundingClientRect();
    if (r.width > 1 && r.height > 1) return { img, rect: relRect(r, origin), natural: { w: 1280, h: 720 }, fit: "fill", focal: { x: 0.5, y: 0.5 } };
  }
  return null;
}

/** Room a prop needs round its body (a cable, a shadow, what lies beside it): shares of the body's width / height. */
export interface Room {
  left?: number;
  right?: number;
  top?: number;
  bottom?: number;
}
export function withRoom(r: Rect, room: Room = {}): Rect {
  const [left, top] = [r.left - r.width * (room.left ?? 0), r.top - r.height * (room.top ?? 0)];
  return { left, top, width: r.width * (1 + (room.left ?? 0) + (room.right ?? 0)), height: r.height * (1 + (room.top ?? 0) + (room.bottom ?? 0)) };
}

export interface ClearOptions extends BesideOptions {
  /** The least height it may shrink to, px [70] (and never under 15% of the hero). */
  minPx?: number;
  /** How far it may step away from the letters to get past something, in body widths [0.6]. */
  reach?: number;
  /** Its height on the letter tops, share of the hero [0.25]; 0 = it never stands on letters. */
  onLetters?: number;
  room?: Room;
}
/** Beside the title it may shrink to this; smaller than that it looks lost there, and the letters are tried first. */
const SMALL = 0.55;
/** On letters a taller neighbour may stand this far (share of the body's height) into it. */
const NUDGE = 0.1;
const STEP = 0.04;

/**
 * `besideLogo`, but never on a face: where it stands by default when that is clear (always, with nothing to keep out of);
 * else smaller or a step further beside the title; else smaller on the letter tops, from the right end leftwards, over no letter;
 * else null: do not draw it.
 */
export function standClear(l: LogoLedge, o: ClearOptions, keepOut: readonly (Rect | Circle)[]): Standing | null {
  const usual = besideLogo(l, o);
  const free = (r: Rect) => clearOf(withRoom(r, o.room), keepOut);
  if (free(usual.rect)) return usual;
  const ink = inkOf(l);
  const { width, height } = usual.rect;
  const least = Math.min(1, Math.max(o.minPx ?? 70, l.height * 0.15) / height);

  const beside = (): [number, Standing] | null => {
    const floor = ink.top + ink.height;
    for (let k = 1; k >= least; k -= STEP) {
      const [w, h] = [width * k, height * k];
      const from = ink.left + ink.width + w * (o.gap ?? 0.12);
      const to = Math.min(from + w * (o.reach ?? 0.6), l.width - EDGE - w);
      for (let left = from; left <= to; left += 6) {
        const rect = { left, top: floor - h - h * (o.lift ?? 0), width: w, height: h };
        if (free(rect)) return [k, { rect, mode: "beside", floor }];
      }
    }
    return null;
  };
  const onLetters = (): [number, Standing] | null => {
    for (let k = Math.min(1, (l.height * (o.onLetters ?? 0.25)) / height); k >= least; k -= STEP) {
      const [w, h] = [width * k, height * k];
      for (let left = Math.min(ink.left + ink.width, l.width - EDGE) - w; left >= ink.left; left -= 8) {
        const floor = topsAt(l, ink, left, w);
        const rect = { left, top: floor - h, width: w, height: h };
        const tallest = ledgeLevel(l.tops, ink, left, left + w, 0) ?? floor;
        if (rect.top >= NAVBAR_PX && floor - tallest <= h * NUDGE && free(rect)) return [k, { rect, mode: "on-logo", floor }];
      }
    }
    return null;
  };
  const a = beside();
  if (a && a[0] >= SMALL) return a[1];
  const b = onLetters();
  return (b && (!a || b[0] > a[0]) ? b : a)?.[1] ?? null;
}
