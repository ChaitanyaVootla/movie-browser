/** Reads the hero: the still, the title, the lines of text. Reads layout: only from `place`. */
import { relRect, type Rect } from "../kit";
import { LOGO_NAME, moveOf, PICTURE_NAME, stageOf, type Stage } from "./stage";

export const heroContent = (section: HTMLElement): HTMLElement | null => section.querySelector("[data-testid='hero-logo']")?.closest<HTMLElement>("[data-hero-content]") ?? null;
export const heroLogo = (section: HTMLElement): HTMLImageElement | null => section.querySelector<HTMLImageElement>("[data-testid='hero-logo'] img");

/** The rows under the title: badges and buttons as wide as what is in them, running text line by line. */
function rowsOf(section: HTMLElement, origin: DOMRect): Rect[] {
  const logo = section.querySelector("[data-testid='hero-logo']");
  const out: Rect[] = [];
  const add = (r: DOMRect) => {
    if (r.width > 2 && r.height > 2) out.push(relRect(r, origin));
  };
  for (const child of Array.from(heroContent(section)?.firstElementChild?.children ?? [])) {
    if (logo && child.contains(logo)) continue;
    for (const row of child.children.length ? Array.from(child.children) : [child]) {
      if (row.closest("[aria-hidden='true']")) continue;
      const quote = row.matches("blockquote") ? row : row.querySelector("blockquote");
      const range = document.createRange();
      if (quote) range.selectNodeContents(quote);
      const parts = quote ? Array.from(range.getClientRects()) : row.children.length ? Array.from(row.children, (c) => c.getBoundingClientRect()) : [row.getBoundingClientRect()];
      parts.forEach(add);
    }
  }
  return out;
}

export interface Seen {
  img: HTMLImageElement;
  stage: Stage;
  rows: Rect[];
  /** What the still must be moved by. */
  move: string;
}
export function measureStage(section: HTMLElement, origin: DOMRect, phone: boolean): Seen | null {
  const logo = heroLogo(section);
  const img = Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]")).find((i) => i.offsetWidth > 0);
  if (!logo?.naturalWidth || !(logo.currentSrc || logo.src).includes(LOGO_NAME) || !img || !(img.currentSrc || img.src).includes(PICTURE_NAME)) return null;
  const had = img.style.transform;
  img.style.transform = "";
  const box = relRect(img.getBoundingClientRect(), origin);
  img.style.transform = had;
  const l = relRect(logo.getBoundingClientRect(), origin);
  if (box.width < 100 || l.width < 100) return null;
  const rows = rowsOf(section, origin);
  const stage = stageOf({ width: origin.width, height: origin.height, phone, box, logo: l, rows });
  return { img, stage, rows, move: moveOf(stage, box) };
}
