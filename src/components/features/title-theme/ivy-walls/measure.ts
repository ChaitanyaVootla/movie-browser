/** Reads the hero for the maze: the still, the logo and every line of text. Reads layout: only from `place`. */
import { PHONE_WIDTH, relRect, type LogoLedge, type Rect } from "../kit";
import { asideOf, PICTURE_NAME, type Measured } from "./layout";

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
      if (quote) {
        const range = document.createRange();
        range.selectNodeContents(quote);
        add(range.getBoundingClientRect());
        continue;
      }
      const parts = Array.from(row.children, (c) => c.getBoundingClientRect()).filter((r) => r.width > 2);
      const whole = row.getBoundingClientRect();
      const left = parts.length ? Math.min(...parts.map((r) => r.left)) : whole.left;
      const right = parts.length ? Math.max(...parts.map((r) => r.right)) : whole.right;
      add(new DOMRect(left, whole.top, right - left, whole.height));
    }
  }
  return out;
}

const round = (r: Rect): Rect => ({ left: Math.round(r.left * 4) / 4, top: Math.round(r.top * 4) / 4, width: Math.round(r.width * 4) / 4, height: Math.round(r.height * 4) / 4 });

/** The still that is shown now, not moved by us. */
export function measureMaze(section: HTMLElement, origin: DOMRect, ledge: LogoLedge): { still: HTMLImageElement; logo: HTMLImageElement; seen: Measured } | null {
  const still = Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]")).find((i) => i.offsetWidth > 0);
  const logo = section.querySelector<HTMLImageElement>("[data-testid='hero-logo'] img");
  if (!still || !logo?.naturalWidth || !(still.currentSrc || still.src).includes(PICTURE_NAME)) return null;
  const had = still.style.transform;
  still.style.transform = "";
  let photo = relRect(still.getBoundingClientRect(), origin);
  still.style.transform = had;
  // On a phone the still fills a band and loses its sides.
  const ratio = 16 / 9;
  if (photo.width / photo.height < ratio - 0.01) photo = { ...photo, left: photo.left - 0.482 * (photo.height * ratio - photo.width), width: photo.height * ratio };
  const { width, height } = ledge;
  return {
    still,
    logo,
    seen: {
      width, height, phone: ledge.phone || width < PHONE_WIDTH,
      photo: round(photo),
      logo: round(relRect(logo.getBoundingClientRect(), origin)),
      rows: rowsOf(section, origin).filter((r) => r.top < height).sort((a, b) => a.top - b.top).map(round),
    },
  };
}

/** Moves the still so that he stands clear of the text; everything around the gap is under our walls. */
export function standAside(still: HTMLImageElement, seen: Measured): void {
  const { shift, scale } = asideOf(seen);
  const put = shift || scale < 1 ? `translateX(${shift}px) scale(${scale.toFixed(4)})` : "";
  const fade = scale < 0.995 ? "linear-gradient(to bottom, #000 80%, transparent 99%)" : "";
  if (still.style.transform !== put) Object.assign(still.style, { transformOrigin: put ? "0 0" : "", transform: put });
  if (still.style.maskImage !== fade) still.style.maskImage = fade;
}
export function standBack(still: HTMLImageElement | null): void {
  if (still) Object.assign(still.style, { transformOrigin: "", transform: "", maskImage: "" });
}
