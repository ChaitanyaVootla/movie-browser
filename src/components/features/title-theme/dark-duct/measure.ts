/** Reads the hero: the still, the logo and every line of text. Reads layout: only from `place`. */
import { relRect, viewPicture, type LogoLedge, type Rect } from "../kit";
import { layScene, PICTURE, PICTURE_NAME, type Scene } from "./layout";
import { MAX_ROWS } from "./light.glsl";

const quarter = (r: Rect): Rect => ({ left: Math.round(r.left * 4) / 4, top: Math.round(r.top * 4) / 4, width: Math.round(r.width * 4) / 4, height: Math.round(r.height * 4) / 4 });

function rowsOf(section: HTMLElement, origin: DOMRect): Rect[] {
  const logo = section.querySelector("[data-testid='hero-logo']");
  const column = logo?.closest<HTMLElement>("[data-hero-content]")?.firstElementChild;
  const out: Rect[] = [];
  for (const child of Array.from(column?.children ?? [])) {
    if (logo && child.contains(logo)) continue;
    for (const row of child.children.length ? Array.from(child.children) : [child]) {
      if (row.closest("[aria-hidden='true'], [data-title-fx], [data-title-stage]")) continue;
      const parts = Array.from(row.children).map((c) => c.getBoundingClientRect()).filter((r) => r.width > 2);
      const whole = row.getBoundingClientRect();
      if (whole.width < 3 || whole.height < 3) continue;
      const left = parts.length ? Math.min(...parts.map((r) => r.left)) : whole.left;
      const right = parts.length ? Math.max(...parts.map((r) => r.right)) : whole.right;
      out.push(quarter(relRect(new DOMRect(left, whole.top, right - left, whole.height), origin)));
    }
  }
  return out;
}

export function measureScene(section: HTMLElement, origin: DOMRect, ledge: LogoLedge): { img: HTMLImageElement; sign: HTMLImageElement | null; scene: Scene } | null {
  const shown = viewPicture(section, origin, PICTURE_NAME, PICTURE);
  if (!shown) return null;
  const sign = section.querySelector<HTMLImageElement>("[data-testid='hero-logo'] img");
  const { width, height, phone } = ledge;
  const scene = layScene({
    view: shown.view, width, height, phone,
    logo: ledge.ink && quarter(ledge.ink),
    rows: rowsOf(section, origin).filter((r) => r.top < height).slice(0, MAX_ROWS),
  });
  return { img: shown.img, sign, scene };
}
