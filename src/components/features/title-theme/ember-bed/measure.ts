/** Reads the hero for the fire: the photograph, the title and every row of text under it. Reads layout: only from `place`. */
import { heroLogoElement, relRect, viewPicture, type LogoLedge, type PictureView, type Rect } from "../kit";
import { PICTURE, PICTURE_NAME, sceneOf, type EmberScene } from "./layout";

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
      // A quote's own lines, else the row's box.
      for (const r of quote ? Array.from(range.getClientRects()) : [row.getBoundingClientRect()]) if (r.width > 2 && r.height > 2) out.push(relRect(r, origin));
    }
  }
  return out;
}

export interface Found {
  img: HTMLImageElement;
  view: PictureView;
  scene: EmberScene;
}

export function measureEmber(section: HTMLElement, origin: DOMRect, ledge: LogoLedge, size: number): Found | null {
  const shown = viewPicture(section, origin, PICTURE_NAME, PICTURE);
  if (!shown) return null;
  const { x, y, scale } = shown.view;
  const { width, height, phone, ink } = ledge;
  const rows = rowsOf(section, origin).filter((r) => r.top < height).sort((a, b) => a.top - b.top).slice(0, 8);
  const scene = sceneOf({ width, height, phone, ink, rows, photo: { left: x, top: y, width: PICTURE.width * scale, height: PICTURE.height * scale } }, size);
  return scene && { ...shown, scene };
}
