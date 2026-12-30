/** Where everything is on this page: the picture, how far our field goes past it, and how its light dies away. */
import { relRect, viewPicture, type PictureView, type Rect } from "../kit";
import { PICTURE, ridge, SIZE } from "./outline";
import { MAX_BOXES } from "./shaders";

export interface WheatScene {
  view: PictureView;
  hero: { width: number; height: number };
  phone: boolean;
  /** The field in picture pixels: its ends, its foot, how much lower its left part lies. */
  x0: number;
  x1: number;
  yBot: number;
  drop: number;
  /** Shader uniforms, CSS pixels: see `light` and `page` in shaders.ts. */
  light: [number, number, number, number];
  fade: [number, number, number, number];
  foot: [number, number, number, number];
  boxes: Rect[];
  /** The logo in picture pixels, centre and half size: the sunlight stays low behind it, gold on gold is not readable. */
  logo: readonly [number, number, number, number] | null;
}

export interface Hero {
  width: number;
  height: number;
  phone: boolean;
  /** The logo's box and the title's text rows. */
  logo: Rect | null;
  rows: readonly Rect[];
  tagline: Rect | null;
}

export function wheatScene(view: PictureView, hero: Hero): WheatScene {
  const { width, height, phone } = hero;
  const k = view.scale;
  const pictureW = SIZE.width * k;
  const pictureFoot = view.y + SIZE.height * k;
  const x0 = Math.min(0, -view.x / k) - 12;
  // On a phone the field goes on below the picture, behind the logo, and is gone before the ratings.
  const night = phone ? Math.min(height, Math.max(pictureFoot + 30, (hero.rows[1]?.top ?? pictureFoot + 90) - 6)) : height;
  const yBot = Math.max(SIZE.height, (night - view.y) / k);
  const past = view.x > 40;
  // It stays under the tagline where the picture leaves room for that.
  let drop = 0;
  if (past && !phone && hero.tagline) {
    const x = (hero.tagline.left + hero.tagline.width * 0.62 - view.x) / k;
    const want = (hero.tagline.top + hero.tagline.height + 4 - view.y) / k;
    if (x < -60) drop = Math.min(76, Math.max(0, want - ridge(x)));
  }
  return {
    view, phone, x0, x1: SIZE.width, yBot, drop,
    hero: { width, height },
    light: phone ? [-2, -1, pictureFoot - 34, night] : [past ? -width * 0.02 : -2, past ? view.x + pictureW * 0.34 : -1, height * 0.78, height],
    fade: phone ? [-2, 1, 0, 1] : past ? [view.x, pictureW * 0.35, 1, 85] : [0, pictureW * 0.92, 0.82, 1],
    foot: phone ? [pictureFoot - 32, 80, 0, 0] : [height, height * 0.22, past ? 0 : 1, 0],
    boxes: hero.rows.slice(0, MAX_BOXES),
    logo: hero.logo && [(hero.logo.left + hero.logo.width / 2 - view.x) / k, (hero.logo.top + hero.logo.height / 2 - view.y) / k, hero.logo.width / 2 / k, hero.logo.height / 2 / k],
  };
}

/**
 * The text rows of the title (badges, ratings, the Watch row...) and the logo,
 * in layer space: the children of the hero's text column (the element that
 * holds both the logo and this layer), one level down so each row is its own box.
 */
export function textRowBoxes(layer: HTMLElement, section: HTMLElement, origin: DOMRect): Rect[] {
  const logo = section.querySelector("[data-testid='hero-logo']");
  let column: Element | null = logo?.parentElement ?? null;
  while (column && !column.contains(layer)) column = column.parentElement;
  if (!column) return [];
  const out: Rect[] = [];
  const take = (el: Element) => {
    if (el.closest("[aria-hidden='true'], [data-title-fx], [data-title-stage]")) return;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    out.push(relRect(r, origin));
  };
  for (const child of Array.from(column.children)) {
    if (child.contains(layer)) continue;
    if (logo && child.contains(logo)) {
      take(logo);
      continue;
    }
    const rows = Array.from(child.children);
    if (rows.length) rows.forEach(take);
    else take(child);
  }
  return out;
}

export function measureWheat(layer: HTMLElement, section: HTMLElement, origin: DOMRect, hero: { width: number; height: number; phone: boolean; logo: Rect | null }): { img: HTMLImageElement; scene: WheatScene } | null {
  const shown = viewPicture(section, origin, PICTURE, SIZE);
  if (!shown) return null;
  const quote = section.querySelector("blockquote")?.getBoundingClientRect();
  const under = hero.logo ? hero.logo.top + hero.logo.height * 0.6 : 0;
  const rows = textRowBoxes(layer, section, origin).filter((r) => r.top > under).sort((p, q) => p.top - q.top);
  return { img: shown.img, scene: wheatScene(shown.view, { ...hero, rows, tagline: quote && quote.width > 4 ? relRect(quote, origin) : null }) };
}
