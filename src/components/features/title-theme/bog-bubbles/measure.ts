/** Reads the hero for the bog: the photograph, the logo and every line of text. Reads layout: only from `place`. */
import { relRect, viewPicture, type LogoLedge, type Rect } from "../kit";
import { bogOf, PICTURE, PICTURE_NAME, type Bog } from "./layout";

const content = (section: HTMLElement): HTMLElement | null => section.querySelector<HTMLElement>("[data-testid='hero-logo']")?.closest<HTMLElement>("[data-hero-content]") ?? null;
export { content as heroContent };

/** Text rows below the logo, one box a line for running text. */
function rowsOf(section: HTMLElement, origin: DOMRect): Rect[] {
  const logo = section.querySelector("[data-testid='hero-logo']");
  const column = content(section)?.firstElementChild;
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
        // A wrapping row of badges is as wide as the column: its children say where they are.
        const parts = Array.from(row.children).map((c) => c.getBoundingClientRect()).filter((r) => r.width > 2);
        const whole = row.getBoundingClientRect();
        const right = parts.length ? Math.max(...parts.map((r) => r.right)) : whole.right;
        const left = parts.length ? Math.min(...parts.map((r) => r.left)) : whole.left;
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

/** On a tablet he would stand behind the title: the photo moves right, its left edge fading out. */
export function shiftPhoto(section: HTMLElement): () => void {
  const imgs = Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]")).filter((i) => i.classList.contains("w-auto"));
  // Percentages are of the picture: his sleeve begins at 37 % and his hand ends at 63 %. He goes as far right as
  // keeps the sleeve off the title (which ends near 550) and the hand on the page; from 1180 up he stands free as it is.
  const soft = "linear-gradient(to right, transparent, #000 clamp(0px, calc((1180px - 100vw) * 99), 35%))";
  imgs.forEach((i) => {
    i.style.translate = "clamp(0px, calc(63% + 575px - 100vw), 37% - 20px) 0";
    i.style.maskImage = soft;
  });
  return () =>
    imgs.forEach((i) => {
      i.style.translate = "";
      i.style.maskImage = "";
    });
}

export function measureBog(section: HTMLElement, origin: DOMRect, ledge: LogoLedge): { img: HTMLImageElement; bog: Bog } | null {
  const shown = viewPicture(section, origin, PICTURE_NAME, PICTURE);
  const img = section.querySelector<HTMLImageElement>("[data-testid='hero-logo'] img");
  if (!shown || !img || !img.naturalWidth) return null;
  const { width, height, phone } = ledge;
  const { x, y, scale } = shown.view;
  const photo = { left: x, top: y, width: PICTURE.width * scale, height: PICTURE.height * scale };
  const rows = rowsOf(section, origin).filter((r) => r.top < height).sort((a, b) => a.top - b.top);
  const bog = bogOf({
    width, height, phone, photo, rows,
    logo: relRect(img.getBoundingClientRect(), origin),
  });
  return bog.unit > 0.2 ? { img: shown.img, bog } : null;
}
