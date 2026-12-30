/**
 * For a still that is bright (the painted sky, the marigold bridge): in narrow windows it runs on behind the title,
 * where the page's own fade does not reach. There it goes dark round the words. Lies on the photograph, under the page's text.
 */
import type { Backdrop } from "../kit";

const evening = (k: number) => {
  const at = (a: number) => `rgb(var(--hero-base-rgb) / ${(a * k).toFixed(2)})`;
  return `radial-gradient(ellipse 88% 74% at 16% 84%, ${at(0.84)} 0%, ${at(0.76)} 38%, ${at(0.42)} 66%, ${at(0)} 100%)`;
};

export interface Dusk {
  /** `width` = the hero's; `words` = how far right the title and tagline reach. */
  place: (picture: Backdrop | null, width: number, words: number) => void;
  remove: () => void;
}
/** The page's own left fade ends here, as a share of the picture's width. */
const FADE_END = 0.2;
/** Words that reach this much further into the picture get all of it. */
const FULL_AT = 0.18;
/** Upright tablets: the hero's own fade already starts at the window's edge there (globals.css, .hero-left-fade). */
const UPRIGHT = "(min-width: 768px) and (max-aspect-ratio: 1/1)";

export function createDusk(strength = 1): Dusk {
  const el = document.createElement("div");
  el.setAttribute("aria-hidden", "true");
  el.style.cssText = `position:absolute;top:0;bottom:0;pointer-events:none;background:${evening(strength)}`;
  return {
    place: (picture, width, words) => {
      const over = picture ? (words - picture.rect.left) / picture.rect.width - FADE_END : 0;
      if (!picture || over < 0.02 || window.matchMedia(UPRIGHT).matches) return el.remove();
      el.style.opacity = Math.min(1, over / FULL_AT).toFixed(2);
      el.style.left = `${-picture.rect.left}px`;
      el.style.width = `${width}px`;
      if (picture.img.nextElementSibling !== el) picture.img.after(el);
    },
    remove: () => el.remove(),
  };
}
