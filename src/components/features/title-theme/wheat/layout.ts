/**
 * The wheat's world in layer space (CSS px relative to the prop's layer, which
 * covers the hero's text layer): the band the field stands in, where each stalk
 * is rooted, how tall it is, how sharp, and the title's text rows it must stay
 * quiet behind. `wheatScene` is pure (seeded); `measureWheatScene` reads the DOM.
 */

import { clamp, smoothstep, type Rect } from "../kit/geometry";
import { measureLogo, PHONE_WIDTH, relRect } from "../kit/hero-dom";
import { between, createRng } from "../kit/rng";
import type { WheatParams } from "./params";

export { PHONE_WIDTH };

/** Where one stalk stands and how it is made (its motion lives in `field.ts`). */
export interface StalkSpot {
  /** Root x; the root sits on `groundY`, just under the layer's bottom edge. */
  x: number;
  /** Root to the base of the ear. */
  length: number;
  /** Rest lean, radians from upright (+ = to the right). */
  lean: number;
  /** 0 = back row (darker, thinner), 1 = front row. */
  depth: 0 | 1;
  /** 0 sharp, 1 soft, 2 out of focus (the band's two ends). */
  blur: 0 | 1 | 2;
  /** Which ear sprite: 0-1 caught by the light (warm straw), 2-3 in shade (cool grey). */
  variant: 0 | 1 | 2 | 3;
  /** Base opacity (depth, and the fade into the picture at the band's right end). */
  alpha: number;
  /** Natural frequency (rad/s) and damping ratio: one overshoot, then it settles. */
  w0: number;
  zeta: number;
  /** How much the wind takes this stalk (0.75..1.25). */
  gain: number;
  /** A leaf blade off the stem: -1 left, 1 right, 0 none. */
  leaf: -1 | 0 | 1;
}

export interface WheatScene {
  width: number;
  height: number;
  phone: boolean;
  /** The canvases' box: from the band's left edge to past its right end, from above the tallest ear to the layer's bottom. */
  band: Rect;
  /** Where the roots are (just below the layer's bottom edge, so no stalk shows its foot). */
  groundY: number;
  /** The band's right end (stalks stand from 0 to here). */
  right: number;
  /** Ear length in px (the head, without its awns). */
  ear: number;
  stalks: StalkSpot[];
  /** The title's text rows and buttons (and the logo) to stay dim behind. */
  boxes: Rect[];
  /** How much of a stalk shows behind those boxes. */
  dim: number;
}

/** The awns (beard) reach this many ear lengths above the ear's base. */
export const AWN_REACH = 2.05;

/**
 * Where a phone's field is rooted, in layer space (the layer's top is the
 * picture's top on a phone): the foot of the 16:9 picture, raised to the
 * logo's upper part when the logo starts higher, so the roots hide behind it
 * and no stalk stands down by the buttons.
 */
export function phoneArtBottom(width: number, logo: Rect | null): number {
  const art = Math.round((width * 9) / 16) - 14;
  return logo ? Math.min(art, Math.round(logo.top + logo.height * 0.35)) : art;
}

/** Pure: the field for a hero of this size. `logo` keeps the tallest ears just under it. */
export function wheatScene(
  width: number,
  height: number,
  phone: boolean,
  params: WheatParams,
  boxes: Rect[],
  logo: Rect | null,
  seed: number
): WheatScene {
  const rng = createRng(seed);
  // A phone (owner, Dec 10 2026: "the wheat runs across the Watch pill row"):
  // the layer reaches up over the 16:9 picture (wheat.module.css), and the
  // field stands IN the picture's own wheat, rooted at the picture's foot
  // behind the logo's top, never down at the buttons. Desktop: rooted just
  // under the layer's bottom edge.
  const art = phone ? phoneArtBottom(width, logo) : 0;
  const groundY = phone ? art : height + 4;
  const right = phone ? width : Math.max(120, width * params.reach);
  // Short and dense (owner, v2): the ears stay ear-sized while the stems are short.
  const typical = phone ? clamp(art * 0.26, 40, 60) : clamp(height * params.height, 44, 230);
  const ear = phone ? clamp(typical * 0.32, 13, 18) : clamp(typical * 0.3, 18, 30);
  const n = phone ? Math.max(10, Math.round(params.stalks / 2)) : params.stalks;
  // The heads reach up to just under the logo, never into it (desktop). On a
  // phone the logo is below the field: nothing above caps it but the picture.
  const ceiling = !phone && logo ? logo.top + logo.height + 10 : -Infinity;
  const spacing = right / n;
  // A field grows in clumps: most stalks gather round a few centres.
  const clumps = Array.from({ length: Math.max(3, Math.round(n / 5)) }, () => between(rng, 0, right));
  const stalks: StalkSpot[] = [];
  for (let i = 0; i < n; i++) {
    const even = (i + 0.5 + between(rng, -0.45, 0.45)) * spacing;
    const clump = clumps[Math.floor(rng() * clumps.length)] + (rng() + rng() + rng() - 1.5) * spacing * 1.6;
    const x = clamp(rng() < 0.45 ? clump : even, 2, right - 2);
    const depth: 0 | 1 = rng() < 0.42 ? 0 : 1;
    // Mostly an even top with a few heads standing proud and some short ones.
    const u = rng();
    const spread = u < 0.12 ? between(rng, 1.2, 1.38) : u > 0.85 ? between(rng, 0.62, 0.78) : between(rng, 0.82, 1.16);
    let length = typical * (depth ? spread : spread * between(rng, 0.78, 0.92));
    const underLogo = !phone && logo && x > logo.left - 30 && x < logo.left + logo.width + 30;
    if (underLogo) length = Math.min(length, groundY - ceiling - ear * AWN_REACH);
    length = Math.max(typical * 0.45, length);
    // Sharp in the middle, out of focus at the two ends.
    const e = Math.abs(x - right / 2) / (right / 2);
    const blur: 0 | 1 | 2 = phone ? (e > 0.9 ? 1 : 0) : e > 0.8 ? 2 : e > 0.56 ? 1 : 0;
    const lit = rng() < (depth ? (phone ? 0.75 : 0.62) : 0.3);
    const variant = ((lit ? 0 : 2) + (rng() < 0.5 ? 0 : 1)) as 0 | 1 | 2 | 3;
    // Fade into the picture's own field at the right end (desktop).
    const fade = phone ? 1 : 1 - 0.75 * smoothstep(0.82, 1, x / right);
    stalks.push({
      x,
      length,
      lean: between(rng, -0.08, 0.11),
      depth,
      blur,
      variant,
      alpha: (depth ? between(rng, 0.85, 1) : between(rng, 0.5, 0.66)) * fade,
      // Tall stalks sway slower; damping ~0.35 gives one clear overshoot.
      w0: 2 * Math.PI * between(rng, 0.72, 0.98) * Math.sqrt(typical / length),
      zeta: between(rng, 0.3, 0.4),
      gain: between(rng, 0.75, 1.25),
      leaf: depth && rng() < 0.35 ? (rng() < 0.5 ? -1 : 1) : 0,
    });
  }
  // Back row first, so the front row paints over it.
  stalks.sort((a, b) => a.depth - b.depth);
  const tallest = stalks.reduce((m, s) => Math.max(m, s.length), 0);
  const top = Math.max(-40, groundY - tallest - ear * (AWN_REACH + 0.4) - 8);
  const lean = tallest * 0.75;
  const band: Rect = {
    left: 0,
    top: Math.round(top),
    width: Math.round(Math.min(width, right + lean * (phone ? 0 : 1))),
    // A phone's field ends at its roots (the canvas need not cover the text block).
    height: Math.round((phone ? Math.min(height, groundY + 6) : height) - top),
  };
  return { width, height, phone, band, groundY, right, ear, stalks, boxes, dim: params.dim };
}

/**
 * The text rows of the title (badges, ratings, the Watch row...) and the logo,
 * in layer space: the children of the hero's text column (the element that
 * holds both the logo and this layer), one level down so each row is its own box.
 */
export function textRowBoxes(layer: HTMLElement, section: HTMLElement, origin: DOMRect): Rect[] {
  const logo = section.querySelector("[data-testid='hero-logo']");
  let column: Element | null = logo?.parentElement ?? null;
  while (column && !column.contains(layer)) column = column.parentElement;
  if (!column) return [];
  const out: Rect[] = [];
  const take = (el: Element) => {
    if (el.closest("[aria-hidden='true'], [data-title-fx], [data-title-stage]")) return;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    out.push(relRect(r, origin));
  };
  for (const child of Array.from(column.children)) {
    if (child.contains(layer)) continue;
    if (logo && child.contains(logo)) {
      take(logo);
      continue;
    }
    const rows = Array.from(child.children);
    if (rows.length) rows.forEach(take);
    else take(child);
  }
  return out;
}

/** Measures the hero. Reads layout: call on resize and while content streams in, never per frame. */
export function measureWheatScene(layer: HTMLElement, section: HTMLElement, params: WheatParams, seed: number): WheatScene {
  const origin = layer.getBoundingClientRect();
  const width = Math.max(1, origin.width);
  const height = Math.max(1, origin.height);
  const phone = window.innerWidth < PHONE_WIDTH;
  return wheatScene(width, height, phone, params, textRowBoxes(layer, section, origin), measureLogo(section, origin), seed);
}

/** A key that changes when the field must be rebuilt (not when only the text rows moved). */
export function sceneKey(s: WheatScene): string {
  return `${Math.round(s.width)}x${Math.round(s.height)}:${s.phone ? "p" : "d"}:${s.stalks.length}:${s.band.top}:${Math.round(s.ear)}`;
}
