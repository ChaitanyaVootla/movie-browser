/** Reads the hero: the picture as the page shows it and every line of text the light has to leave alone. Reads layout: only from `place`. */
import { relRect, viewPicture, type LogoLedge, type Rect } from "../kit";
import { PICTURE, PICTURE_NAME, placeScene, type Scene } from "./layout";

const MOST = 8;

/** One box a line for the tagline, one for each row of badges and ratings. */
function rowsUnder(section: HTMLElement, origin: DOMRect): Rect[] {
  const out: Rect[] = [];
  const add = (r: DOMRect) => {
    if (r.width > 2 && r.height > 2) out.push(relRect(r, origin));
  };
  const quote = section.querySelector("blockquote");
  if (quote) {
    const range = document.createRange();
    range.selectNodeContents(quote);
    const lines = new Map<number, DOMRect>();
    for (const r of Array.from(range.getClientRects())) {
      const key = Math.round(r.top / 8);
      const had = lines.get(key);
      const left = Math.min(r.left, had?.left ?? r.left);
      lines.set(key, new DOMRect(left, r.top, Math.max(r.right, had?.right ?? r.right) - left, r.height));
    }
    lines.forEach(add);
    for (const child of Array.from(quote.parentElement?.children ?? [])) if (child !== quote) add(child.getBoundingClientRect());
  }
  const bar = section.querySelector("[data-testid='ratings-bar']");
  if (bar) add(bar.getBoundingClientRect());
  return out.slice(0, MOST);
}

export function measureScene(section: HTMLElement, origin: DOMRect, ledge: LogoLedge, sway: number): { img: HTMLImageElement; scene: Scene } | null {
  const found = viewPicture(section, origin, PICTURE_NAME, PICTURE);
  if (!found || !ledge.ink) return null;
  const { x, y, scale } = found.view;
  const { width, height, phone, ink } = ledge;
  const scene = placeScene({ width, height, phone, ink, rows: rowsUnder(section, origin), shown: { left: x, top: y, width: PICTURE.width * scale, height: PICTURE.height * scale } }, sway);
  return scene && { img: found.img, scene };
}
