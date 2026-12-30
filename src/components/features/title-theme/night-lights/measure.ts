/** Reads the hero for the lake: the photograph and the page's fades over it, and every line of text. Reads layout: only from `place`. */
import { relRect, viewPicture, type LogoLedge, type Rect } from "../kit";
import { MOST_ROWS } from "./common.glsl";
import { lakeOf, PICTURE, PICTURE_NAME, type Lake } from "./lake";

/** Text rows below the logo, one box a line for running text. */
function rowsOf(layer: HTMLElement, section: HTMLElement, origin: DOMRect): Rect[] {
  const logo = section.querySelector("[data-testid='hero-logo']");
  let column: Element | null = logo?.parentElement ?? null;
  while (column && !column.contains(layer)) column = column.parentElement;
  if (!column) return [];
  const out: Rect[] = [];
  const add = (r: DOMRect) => {
    if (r.width > 2 && r.height > 2) out.push(relRect(r, origin));
  };
  for (const child of Array.from(column.children)) {
    if (child.contains(layer) || (logo && child.contains(logo))) continue;
    for (const row of child.children.length ? Array.from(child.children) : [child]) {
      if (row.closest("[aria-hidden='true'], [data-title-fx], [data-title-stage]")) continue;
      const quote = row.matches("blockquote") ? row : row.querySelector("blockquote");
      if (!quote) add(row.getBoundingClientRect());
      else {
        const range = document.createRange();
        range.selectNodeContents(quote);
        const lines = new Map<number, DOMRect>();
        for (const r of Array.from(range.getClientRects())) {
          const key = Math.round(r.top / 8);
          const had = lines.get(key);
          const [a, b] = [Math.min(r.left, had?.left ?? r.left), Math.max(r.right, had?.right ?? r.right)];
          lines.set(key, new DOMRect(a, r.top, b - a, r.height));
        }
        lines.forEach(add);
      }
    }
  }
  return out;
}

export function measureLake(layer: HTMLElement, section: HTMLElement, origin: DOMRect, ledge: LogoLedge, size: number): { img: HTMLImageElement; lake: Lake } | null {
  const shown = viewPicture(section, origin, PICTURE_NAME, PICTURE);
  if (!shown) return null;
  const { width, height, phone, ink } = ledge;
  const { x, y, scale } = shown.view;
  const photo = { left: x, top: y, width: PICTURE.width * scale, height: PICTURE.height * scale };
  const rows = rowsOf(layer, section, origin).filter((r) => r.top < height).sort((a, b) => a.top - b.top);
  const beside = x > 40;
  const under = photo.top + photo.height;
  const lake = lakeOf(
    {
      width, height, phone, photo, ink,
      // Kept in step with the hero's own gradients: from the left beside the picture or over it, and from below.
      fade: phone ? [-2, 1, 0] : beside ? [x, photo.width * 0.35, 1] : [0, width * 0.92, 0.82],
      dusk: phone ? [under - 32, 80] : [height, height * 0.22],
      rows: rows.slice(-MOST_ROWS),
    },
    size,
  );
  return lake.foot - lake.horizon > 70 ? { img: shown.img, lake } : null;
}
