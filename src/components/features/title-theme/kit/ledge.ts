/**
 * Standing a prop on the logo's letters: the logo's ink box, its letter tops
 * (from the logo's real pixels, loaded once per logo and size), and the level
 * a base of a given width rests on.
 *
 * `watchLogoLedge` owns the plumbing (CORS copy, retry, cache per size); a prop
 * calls `read()` from its measure step and `ledgeLevel` for its base. Without
 * readable pixels (a text title, a tainted copy) `tops` stays null and the prop
 * falls back to a fixed drop under the top of the logo's box.
 */

import type { Rect } from "./geometry";
import { PHONE_WIDTH, heroLogoElement, relRect } from "./hero-dom";
import { letterTops, loadReadableCopy, logoInkBox, readAlpha } from "./logo-pixels";

/**
 * Pure: the y (layer space) a base spanning x0..x1 rests on, from the letter tops under it
 * (`tops` per column of `ink`'s width, Infinity = no letter). `share` picks the level among the
 * columns sorted from highest: 0 = the very highest pixel, 0.12 = near the top but ignoring specks.
 * Null when fewer than 3 columns under the base carry a letter.
 */
export function ledgeLevel(tops: Float32Array | null, ink: Rect, x0: number, x1: number, share = 0.12): number | null {
  if (!tops || tops.length < 4 || ink.width <= 0) return null;
  const scale = ink.width / tops.length;
  const a = Math.max(0, Math.floor((x0 - ink.left) / scale));
  const b = Math.min(tops.length - 1, Math.ceil((x1 - ink.left) / scale));
  const ys: number[] = [];
  for (let i = a; i <= b; i++) if (Number.isFinite(tops[i])) ys.push(tops[i]);
  if (ys.length < 3) return null;
  ys.sort((p, q) => p - q);
  return ink.top + ys[Math.min(ys.length - 1, Math.floor(ys.length * share))] * scale;
}

export interface LogoLedge {
  /** Where the letters are drawn (layer space); null without a logo. */
  ink: Rect | null;
  /** Letter tops per column of `ink` (in ink px from its top); null when the pixels cannot be read (yet). */
  tops: Float32Array | null;
  /** True once the pixels were read or will never be (show the prop then, so it does not hop). */
  settled: boolean;
  /** The layer's size and whether this is the phone layout. */
  width: number;
  height: number;
  phone: boolean;
}

/**
 * Reads the hero logo for a prop standing on it. `read()` measures layout (call it from the
 * measure step only); `changed` is called when the logo's pixels arrive. `depth` = the least
 * stroke depth that counts as a letter (px).
 */
export function watchLogoLedge(layer: HTMLElement, section: HTMLElement, changed: () => void, { bust = "ledge", depth = 4 }: { bust?: string; depth?: number } = {}): { read: () => LogoLedge; dispose: () => void } {
  let disposed = false;
  let readable: HTMLImageElement | null | undefined;
  let readableFor = "";
  let tops: Float32Array | null = null;
  let topsKey = "";
  return {
    read: () => {
      const origin = layer.getBoundingClientRect();
      const el = heroLogoElement(section);
      const r = el?.getBoundingClientRect();
      const box = r && r.width > 8 && r.height > 8 ? relRect(r, origin) : null;
      const img = el instanceof HTMLImageElement && el.naturalWidth > 0 ? el : null;
      const ink = box ? (img ? logoInkBox(img, box) : box) : null;
      const src = img ? img.currentSrc || img.src : "";
      if (img && src && src !== readableFor) {
        readableFor = src;
        readable = undefined;
        topsKey = "";
        void loadReadableCopy(img, bust).then((copy) => {
          if (disposed || readableFor !== src) return;
          readable = copy;
          changed();
        });
      } else if (!img && el) readable = null;
      if (ink && readable) {
        const w = Math.max(8, Math.round(ink.width));
        const h = Math.max(8, Math.round(ink.height));
        const key = `${w}x${h}`;
        if (key !== topsKey) {
          topsKey = key;
          const alpha = readAlpha(readable, w, h);
          tops = alpha ? letterTops(alpha, w, h, { depth }) : null;
        }
      } else if (!readable) tops = null;
      return { ink, tops, settled: readable !== undefined, width: Math.max(1, origin.width), height: Math.max(1, origin.height), phone: window.innerWidth < PHONE_WIDTH };
    },
    dispose: () => {
      disposed = true;
    },
  };
}
