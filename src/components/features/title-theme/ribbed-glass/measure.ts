/** Reads the hero: the still, the title and the lines under it. Reads layout: only from `place`. */
import { heroLogoElement, relRect, type LogoLedge, type Rect } from "../kit";
import { PICTURE_NAME, sceneOf, type Scene } from "./layout";

function rowsOf(section: HTMLElement, origin: DOMRect): Rect[] {
  const logo = section.querySelector("[data-testid='hero-logo']") ?? heroLogoElement(section);
  const column = logo?.closest(".flex.flex-col");
  const out: Rect[] = [];
  for (const child of Array.from(column?.children ?? [])) {
    if (!logo || child.contains(logo) || child.closest("[aria-hidden='true'], [data-title-fx], [data-title-stage]")) continue;
    for (const row of child.children.length ? Array.from(child.children) : [child]) {
      if (row.closest("[aria-hidden='true']")) continue;
      const quote = row.matches("blockquote") ? row : row.querySelector("blockquote");
      const range = document.createRange();
      if (quote) range.selectNodeContents(quote);
      const parts = quote ? Array.from(range.getClientRects()) : Array.from(row.children.length ? row.children : [row], (c) => c.getBoundingClientRect());
      for (const r of parts) if (r.width > 2 && r.height > 2) out.push(relRect(r, origin));
    }
  }
  return out;
}

export interface Found {
  img: HTMLElement;
  /** Left edge of the still once it is moved. */
  edge: number;
  scene: Scene;
}

export function measureHero(section: HTMLElement, origin: DOMRect, ledge: LogoLedge, rest: number): Found | null {
  const img = Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]")).find((i) => i.offsetWidth > 0);
  if (!img || !ledge.ink || !(img.currentSrc || img.src).includes(PICTURE_NAME)) return null;
  const had = img.style.transform;
  img.style.transform = "";
  const photo = relRect(img.getBoundingClientRect(), origin);
  img.style.transform = had;
  const rows = rowsOf(section, origin).filter((r) => r.top < ledge.height);
  const scene = sceneOf({ width: ledge.width, height: ledge.height, phone: ledge.phone, ink: ledge.ink, rows, photo }, rest);
  return scene && { img, edge: photo.left + scene.still.x, scene };
}
