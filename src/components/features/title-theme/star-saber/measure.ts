/** Reads the hero: the painting, the title and every row of words under it. Reads layout: only from `place`. */
import { heroLogoElement, relRect, viewPicture, type LogoLedge, type Rect } from "../kit";
import { PICTURE, PICTURE_NAME, sceneOf, type StarScene } from "./layout";

function rowsOf(section: HTMLElement, origin: DOMRect): Rect[] {
  const logo = section.querySelector("[data-testid='hero-logo']") ?? heroLogoElement(section);
  const column = logo?.closest(".flex.flex-col");
  if (!column || !logo) return [];
  const out: Rect[] = [];
  for (const child of Array.from(column.children)) {
    if (child.contains(logo) || child.closest("[aria-hidden='true'], [data-title-fx], [data-title-stage]")) continue;
    for (const row of child.children.length ? Array.from(child.children) : [child]) {
      const quote = row.matches("blockquote") ? row : row.querySelector("blockquote");
      const range = document.createRange();
      range.selectNodeContents(quote ?? row);
      // A quote's own lines; else what stands in the row.
      const boxes = quote ? Array.from(range.getClientRects()) : Array.from(row.children.length ? row.children : [row]).map((e) => e.getBoundingClientRect());
      for (const r of boxes) if (r.width > 2 && r.height > 2) out.push(relRect(r, origin));
    }
  }
  return out;
}

export function measureStars(section: HTMLElement, origin: DOMRect, ledge: LogoLedge, size: number): StarScene | null {
  const shown = viewPicture(section, origin, PICTURE_NAME, PICTURE);
  if (!shown || !ledge.ink) return null;
  const { x, y, scale } = shown.view;
  const { width, height, phone, ink } = ledge;
  const rows = rowsOf(section, origin).filter((r) => r.top < height && r.width < width * 0.98).sort((a, b) => a.top - b.top).slice(0, 14);
  return sceneOf({ width, height, phone, ink, rows, photo: { left: x, top: y, width: PICTURE.width * scale, height: PICTURE.height * scale } }, size);
}
