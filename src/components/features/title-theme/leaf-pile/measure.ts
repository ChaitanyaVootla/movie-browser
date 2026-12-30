/** Reads the hero: the still, the title and every line of text under it. Reads layout: only from `place`. */
import { heroLogoElement, relRect, type LogoLedge, type Rect } from "../kit";
import { PICTURE_NAME, sceneOf, type Scene } from "./layout";

function rowsOf(section: HTMLElement, origin: DOMRect): Rect[] {
  const logo = section.querySelector("[data-testid='hero-logo']") ?? heroLogoElement(section);
  const column = logo?.closest(".flex.flex-col");
  const out: Rect[] = [];
  const add = (r: DOMRect) => {
    if (r.width > 2 && r.height > 2) out.push(relRect(r, origin));
  };
  for (const child of Array.from(column?.children ?? [])) {
    if (!logo || child.contains(logo) || child.closest("[aria-hidden='true'], [data-title-fx], [data-title-stage]")) continue;
    for (const row of child.children.length ? Array.from(child.children) : [child]) {
      if (row.closest("[aria-hidden='true']")) continue;
      const quote = row.matches("blockquote") ? row : row.querySelector("blockquote");
      const range = document.createRange();
      if (quote) range.selectNodeContents(quote);
      // Running text line by line, badges and buttons one by one.
      const parts = quote ? Array.from(range.getClientRects()) : row.children.length ? Array.from(row.children, (c) => c.getBoundingClientRect()) : [row.getBoundingClientRect()];
      parts.forEach(add);
    }
  }
  return out;
}

/** The rects of one line as one, so that nothing lies between two words or two badges. */
function lines(rects: readonly Rect[]): Rect[] {
  const out: Rect[] = [];
  for (const r of [...rects].sort((a, b) => a.top - b.top)) {
    const o = out.find((q) => r.top < q.top + q.height - 2 && q.top < r.top + r.height - 2);
    if (!o) {
      out.push({ ...r });
      continue;
    }
    const [right, bottom] = [Math.max(o.left + o.width, r.left + r.width), Math.max(o.top + o.height, r.top + r.height)];
    o.left = Math.min(o.left, r.left);
    o.top = Math.min(o.top, r.top);
    o.width = right - o.left;
    o.height = bottom - o.top;
  }
  return out;
}

export interface Found {
  /** The still: what we move on narrow screens; its fades stay where they are. */
  still: HTMLElement | null;
  /** Where its left edge is then. */
  edge: number;
  scene: Scene;
}

export function measureLeaves(section: HTMLElement, origin: DOMRect, ledge: LogoLedge): Found | null {
  const img = Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]")).find((i) => i.offsetWidth > 0);
  if (!img || !ledge.ink || !(img.currentSrc || img.src).includes(PICTURE_NAME)) return null;
  const still = ledge.phone ? null : img;
  const had = still?.style.transform ?? "";
  if (still) still.style.transform = "";
  const photo = relRect(img.getBoundingClientRect(), origin);
  if (still) still.style.transform = had;
  const rows = lines(rowsOf(section, origin).filter((r) => r.top < ledge.height));
  const scene = sceneOf({ width: ledge.width, height: ledge.height, phone: ledge.phone, ink: ledge.ink, rows, photo });
  return scene && { still, edge: photo.left + scene.shift, scene };
}
