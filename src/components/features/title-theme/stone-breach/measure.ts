/** Reads the hero for the wall: the still, the logo and the text. Reads layout: only from `place`. */
import { relRect, viewPicture, type LogoLedge, type Rect } from "../kit";
import { PICTURE, PICTURE_NAME, type Hero } from "./layout";

/** The text column of the hero: the canvas lies in it, under the words. */
export const textLayer = (section: HTMLElement): HTMLElement | null => section.querySelector<HTMLElement>("[data-testid='hero-logo']")?.closest<HTMLElement>("[data-hero-content]") ?? null;

function rowsOf(section: HTMLElement, origin: DOMRect): Rect[] {
  const logo = section.querySelector("[data-testid='hero-logo']");
  const column = textLayer(section)?.firstElementChild;
  const out: Rect[] = [];
  const add = (r: DOMRect) => {
    if (r.width > 2 && r.height > 2) out.push(relRect(r, origin));
  };
  for (const child of Array.from(column?.children ?? [])) {
    if (logo && child.contains(logo)) continue;
    for (const row of child.children.length ? Array.from(child.children) : [child]) {
      if (row.closest("[aria-hidden='true'], [data-title-fx], [data-title-stage]")) continue;
      const quote = row.matches("blockquote") ? row : row.querySelector("blockquote");
      const range = document.createRange();
      if (quote) range.selectNodeContents(quote);
      const parts = quote ? Array.from(range.getClientRects()) : row.children.length ? Array.from(row.children, (c) => c.getBoundingClientRect()) : [row.getBoundingClientRect()];
      parts.forEach(add);
    }
  }
  return out;
}

const round = (r: Rect): Rect => ({ left: Math.round(r.left * 4) / 4, top: Math.round(r.top * 4) / 4, width: Math.round(r.width * 4) / 4, height: Math.round(r.height * 4) / 4 });

/** `moved` = how far we have moved the still already. */
export function measureHero(section: HTMLElement, origin: DOMRect, ledge: LogoLedge, moved: number): { title: HTMLImageElement; still: HTMLImageElement; hero: Hero } | null {
  const shown = viewPicture(section, origin, PICTURE_NAME, PICTURE);
  const title = section.querySelector<HTMLImageElement>("[data-testid='hero-logo'] img");
  if (!shown || !title?.naturalWidth) return null;
  const { width, height, phone } = ledge;
  const { x, y, scale } = shown.view;
  const hero: Hero = {
    width, height, phone,
    logo: round(relRect(title.getBoundingClientRect(), origin)),
    rows: rowsOf(section, origin).filter((r) => r.top < height).map(round),
    photo: round({ left: x - moved, top: y, width: PICTURE.width * scale, height: PICTURE.height * scale }),
  };
  return { title, still: shown.img, hero };
}
