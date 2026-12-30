/** Reads the hero: the still under its fades, the title, the lines under it. Reads layout: only from `place`. */
import { backdropPoint, heroLogoElement, measureBackdrop, relRect, type LogoLedge, type Rect } from "../kit";
import { PICTURE_NAME, sceneOf, type Scene } from "./layout";

/** The text column: a stacking context of its own, so what lies behind its texts still lies over the page's picture. */
export const columnOf = (section: HTMLElement): HTMLElement | null => section.querySelector("[data-testid='hero-logo']")?.closest<HTMLElement>("[data-hero-content]") ?? null;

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
  scene: Scene;
  still: HTMLImageElement;
}

export function measureHero(section: HTMLElement, origin: DOMRect, ledge: LogoLedge, size: number): Found | null {
  const b = measureBackdrop(section, origin);
  const home = columnOf(section)?.getBoundingClientRect();
  if (!b || !home || !(b.img.currentSrc || b.img.src).includes(PICTURE_NAME)) return null;
  const { width, height, phone, ink } = ledge;
  const [a, z] = [backdropPoint(b, 0, 0), backdropPoint(b, 1, 1)];
  const photo = { left: a.x, top: a.y, width: z.x - a.x, height: z.y - a.y };
  const seen = (selector: string) => Array.from(section.querySelectorAll<HTMLElement>(selector)).find((el) => el.getClientRects().length > 0);
  const bottom = seen(phone ? ".hero-bottom-fade" : ".hero-bottom-fade-desktop")?.getBoundingClientRect().height ?? 112;
  const scene = sceneOf({ width, height, phone, ink, photo, shown: b.rect, rows: rowsOf(section, origin).filter((r) => r.top < height), fade: bottom, corner: { x: Math.round(origin.left - home.left), y: Math.round(origin.top - home.top) } }, size);
  return scene && { scene, still: b.img };
}
