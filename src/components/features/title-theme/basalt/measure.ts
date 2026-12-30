/** Reads the hero for the coast: the still, the logo and every line of text. Reads layout: only from `place`. */
import { relRect, viewPicture, type LogoLedge, type Rect } from "../kit";
import { PICTURE, PICTURE_NAME, type Measured } from "./layout";

/** The text column of the hero: the canvas lies in it, under the words. */
export const textLayer = (section: HTMLElement): HTMLElement | null => section.querySelector<HTMLElement>("[data-testid='hero-logo']")?.closest<HTMLElement>("[data-hero-content]") ?? null;

/** Text rows below the logo, one box a line for running text. */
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
      if (!quote) {
        const parts = Array.from(row.children).map((c) => c.getBoundingClientRect()).filter((r) => r.width > 2);
        const whole = row.getBoundingClientRect();
        const left = parts.length ? Math.min(...parts.map((r) => r.left)) : whole.left;
        const right = parts.length ? Math.max(...parts.map((r) => r.right)) : whole.right;
        add(new DOMRect(left, whole.top, right - left, whole.height));
        continue;
      }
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
  return out;
}

const DESK = (section: HTMLElement) => Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]")).filter((i) => i.classList.contains("w-auto"));

/**
 * On an upright tablet he would stand behind the title: the still is made smaller, up in its corner, and
 * its foot runs out into the dark. Everywhere else it stays as the page has it.
 */
export function standAside(section: HTMLElement, origin: DOMRect): void {
  const logo = section.querySelector("[data-testid='hero-logo'] img")?.getBoundingClientRect();
  const imgs = DESK(section);
  if (!logo?.width || !imgs.length) return;
  const [w, h] = [origin.width, origin.height];
  const [top, right] = [logo.top - origin.top, logo.right - origin.left];
  const full = (h * PICTURE.width) / PICTURE.height;
  // The hammer begins at 0.57 of the still and hangs down to 0.7 of it.
  const meets = w - full * 0.43 < right + 24 && h * 0.7 > top - 10;
  const scale = meets ? Math.max(w * 0.98, (Math.max(160, top - 8) / 0.72 / h) * full) / full : 1;
  const small = scale < 0.995;
  const put = small ? `scale(${Math.min(1, scale).toFixed(4)})` : "";
  const fade = small ? "linear-gradient(to bottom, #000 66%, transparent 97%)" : "";
  for (const i of imgs) {
    if (i.style.transform === put) continue;
    Object.assign(i.style, { transformOrigin: small ? "100% 0" : "", transform: put, maskImage: fade, webkitMaskImage: fade });
  }
}
export function standBack(section: HTMLElement): void {
  for (const i of DESK(section)) Object.assign(i.style, { transformOrigin: "", transform: "", maskImage: "", webkitMaskImage: "" });
}

export function measureShore(section: HTMLElement, origin: DOMRect, ledge: LogoLedge): { img: HTMLImageElement; seen: Measured } | null {
  if (!ledge.phone) standAside(section, origin);
  const shown = viewPicture(section, origin, PICTURE_NAME, PICTURE);
  const img = section.querySelector<HTMLImageElement>("[data-testid='hero-logo'] img");
  if (!shown || !img || !img.naturalWidth) return null;
  const { width, height, phone } = ledge;
  const { x, y, scale } = shown.view;
  const round = (r: Rect): Rect => ({ left: Math.round(r.left * 4) / 4, top: Math.round(r.top * 4) / 4, width: Math.round(r.width * 4) / 4, height: Math.round(r.height * 4) / 4 });
  const seen: Measured = {
    width, height, phone,
    photo: round({ left: x, top: y, width: PICTURE.width * scale, height: PICTURE.height * scale }),
    logo: round(relRect(img.getBoundingClientRect(), origin)),
    rows: rowsOf(section, origin).filter((r) => r.top < height).sort((a, b) => a.top - b.top).map(round),
  };
  return seen.logo.width > 100 ? { img, seen } : null;
}
