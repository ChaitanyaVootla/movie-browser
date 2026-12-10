/**
 * The HUD's world, measured from the hero's DOM in layer space (CSS px relative
 * to the HUD's layer): its size, where it scans at rest, the spots of the empty
 * left it glides between, the real controls it can lock onto, and where the
 * suit starts in the picture (the HUD dims over it).
 */

import type { HudParams } from "./params";

export const PHONE_WIDTH = 768;
/** Desktop navbar height (DESIGN.md: exactly 64px). */
const NAVBAR = 64;

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Pt {
  x: number;
  y: number;
}

/** A control the HUD can lock onto, with the short name it reads out. */
export interface HudControl extends Box {
  label: string;
}

export interface HudScene {
  width: number;
  /** The layer's height: the hero section plus the action row under it. */
  height: number;
  /** The hero section's own height (scroll progress is a share of it). */
  sectionHeight: number;
  phone: boolean;
  /** Outer ring radius. */
  R: number;
  /** Where it scans at rest. */
  home: Pt;
  /** Points of the empty left it glides between (home included). */
  spots: Pt[];
  /** Where the reticle's centre may go. */
  bounds: { left: number; top: number; right: number; bottom: number };
  controls: HudControl[];
  /** x where the suit starts (the HUD dims right of it, above pictureBottom). */
  suitLeft: number;
  pictureBottom: number;
  /** Half the side of the HUD's canvas: room for the rings, a ping, the readouts, and a framed control. */
  half: number;
}

export interface HudSceneInput {
  width: number;
  height: number;
  sectionHeight: number;
  phone: boolean;
  params: HudParams;
  /** The logo's box (layer space), when there is one. */
  logo: Box | null;
  /** The title column (logo, meta, watch row) as one box: the HUD never rests on it. */
  column: Box | null;
  controls: HudControl[];
  /** Where the suit starts and the picture ends (layer space), when the picture is measured. */
  suitLeft: number | null;
  pictureBottom: number | null;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** The HUD's footprint around a centre: the altitude ladder left, the readouts and target panel right, the heading tape above, the reactor gauge below. */
function footprint(p: Pt, R: number): Box {
  return { left: p.x - 2.0 * R, top: p.y - 1.95 * R, width: 5.2 * R, height: 3.85 * R };
}

function overlaps(a: Box, b: Box, pad: number): boolean {
  return (
    a.left < b.left + b.width + pad &&
    a.left + a.width + pad > b.left &&
    a.top < b.top + b.height + pad &&
    a.top + a.height + pad > b.top
  );
}

/** Pure: the scene for a hero of this size, given its measured parts. */
export function hudScene(input: HudSceneInput): HudScene {
  const { width, height, sectionHeight, phone, params, logo, column, controls } = input;
  const suitLeft = input.suitLeft ?? width * (phone ? 0.5 : 0.62);
  const pictureBottom = input.pictureBottom ?? sectionHeight;
  let R: number;
  let home: Pt;
  const spots: Pt[] = [];
  if (phone) {
    // 20% of the text block's width across, beside the logo, in the dark left of the picture.
    const textW = logo ? logo.width : width * 0.66;
    R = Math.round(clamp(textW * 0.1, 22, 34) * params.size);
    const lo = 1.5 * R + 8;
    const ceiling = logo ? logo.top - 1.45 * R - 6 : pictureBottom * 0.6;
    const x = clamp(logo ? logo.left + logo.width * 0.12 : width * 0.22, lo, Math.max(lo, suitLeft - 3 * R));
    home = { x, y: clamp(ceiling, lo, Math.max(lo, sectionHeight - lo)) };
    const right = Math.max(lo, Math.min(suitLeft - 2.9 * R, width * 0.45));
    for (const fx of [0, 0.5, 1]) {
      for (const fy of [0.35, 1]) {
        spots.push({ x: lo + (right - lo) * fx, y: lo + (home.y - lo) * fy });
      }
    }
  } else {
    R = Math.round(clamp(sectionHeight * 0.078, 28, 54) * params.size);
    home = { x: width * params.homeX, y: sectionHeight * params.homeY };
    // Never resting on the title: step right of the column if the footprint would touch it.
    if (column && overlaps(footprint(home, R), column, 10)) {
      home = { x: column.left + column.width + 2.0 * R + 16, y: home.y };
    }
    const top = NAVBAR + 1.5 * R + 8;
    const bottom = Math.min(pictureBottom, sectionHeight) - 1.5 * R - 8;
    const left = width * 0.05 + 1.45 * R;
    const right = Math.min(width * 0.56, suitLeft - 2.9 * R);
    const cols = 6;
    const rows = 4;
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const p = { x: left + ((right - left) * i) / (cols - 1), y: top + ((bottom - top) * j) / (rows - 1) };
        if (column && overlaps(footprint(p, R), column, 14)) continue;
        if (logo && overlaps(footprint(p, R), logo, 14)) continue;
        spots.push(p);
      }
    }
  }
  if (!spots.some((s) => Math.hypot(s.x - home.x, s.y - home.y) < 4)) spots.unshift(home);
  const navTop = phone ? 0 : NAVBAR;
  const bounds = {
    left: R * 0.6,
    top: navTop + R * 0.6,
    right: Math.max(R, width - R * 0.6),
    bottom: Math.max(navTop + R, height - R * 0.6),
  };
  const ctrlHalf = controls.reduce((m, c) => Math.max(m, c.width / 2 + 2.9 * R, c.height / 2 + 2 * R), 0);
  const half = Math.ceil(Math.max(3.4 * R, 4.25 * R, ctrlHalf) + 4);
  return { width, height, sectionHeight, phone, R, home, spots, bounds, controls, suitLeft, pictureBottom, half };
}

/** The control under a point (layer space), the smallest when they nest. */
export function hitControl(controls: readonly HudControl[], x: number, y: number): HudControl | null {
  let best: HudControl | null = null;
  for (const c of controls) {
    if (x < c.left || x > c.left + c.width || y < c.top || y > c.top + c.height) continue;
    if (!best || c.width * c.height < best.width * best.height) best = c;
  }
  return best;
}

/** A control's short read-out name: "TRAILER", "WATCH", "YOUTUBE". */
export function controlLabel(raw: string): string {
  const t = raw
    .replace(/^watch on\s+/i, "")
    .replace(/[^\p{L}\p{N} ?+.-]/gu, "")
    .trim()
    .toUpperCase();
  if (t.length <= 12) return t;
  const cut = t.slice(0, 12);
  const sp = cut.lastIndexOf(" ");
  return sp > 3 ? cut.slice(0, sp) : cut;
}

// ---- DOM ---------------------------------------------------------------------------------

function parseFocal(img: HTMLImageElement): Pt {
  const m = img.style.objectPosition.match(/(-?[\d.]+)%\s+(-?[\d.]+)%/);
  return m ? { x: Number(m[1]) / 100, y: Number(m[2]) / 100 } : { x: 0.5, y: 0.5 };
}

/** Where image column u (share of the image's width) lands inside its <img> box (fill / cover / contain). */
export function imageX(box: Box, natural: { w: number; h: number }, fit: string, focalX: number, u: number): number {
  if (fit === "fill" || natural.w <= 0 || natural.h <= 0) return box.left + u * box.width;
  const s =
    fit === "contain"
      ? Math.min(box.width / natural.w, box.height / natural.h)
      : Math.max(box.width / natural.w, box.height / natural.h);
  const w = natural.w * s;
  return box.left + (box.width - w) * focalX + u * w;
}

const CONTROL = "a, button, [role='button'], [data-title-cta]";

/** The action row under the hero (Trailer, Seen it, Watchlist...): its bottom, page-relative to the section. */
function actionRow(article: Element | null, section: HTMLElement): HTMLElement | null {
  const trailer = article?.querySelector<HTMLElement>("[data-title-cta='trailer']");
  if (!trailer || section.contains(trailer)) return null;
  return trailer;
}

/**
 * Measures the hero and sets the layer's height (the section plus the action row
 * under it, so the brackets can frame the Trailer button). Reads layout: call on
 * resize and while content streams in, never per frame.
 */
export function measureHudScene(layer: HTMLElement, section: HTMLElement, params: HudParams): HudScene {
  const sec = section.getBoundingClientRect();
  const phone = window.innerWidth < PHONE_WIDTH;
  const article = section.closest("[data-title-theme]");
  const trailer = actionRow(article, section);
  const sectionHeight = Math.max(1, sec.height);
  let height = sectionHeight;
  if (trailer) {
    const r = trailer.getBoundingClientRect();
    if (r.height > 0 && r.bottom - sec.top < sectionHeight + 220) height = Math.max(height, r.bottom - sec.top + 26);
  }
  const h = `${Math.round(height)}px`;
  if (layer.style.height !== h) layer.style.height = h;
  const width = Math.max(1, sec.width);
  const ox = sec.left;
  const oy = sec.top;
  const toBox = (r: DOMRect): Box => ({ left: r.left - ox, top: r.top - oy, width: r.width, height: r.height });

  const logoEl = section.querySelector("[data-testid='hero-logo'] img") ?? section.querySelector("[data-testid='hero-logo']");
  const logoRect = logoEl?.getBoundingClientRect();
  const logo = logoRect && logoRect.width > 2 ? toBox(logoRect) : null;

  const controls: HudControl[] = [];
  let colL = logo ? logo.left : Infinity;
  let colT = logo ? logo.top : Infinity;
  let colR = logo ? logo.left + logo.width : -Infinity;
  let colB = logo ? logo.top + logo.height : -Infinity;
  const scope = article ?? section;
  for (const el of Array.from(scope.querySelectorAll<HTMLElement>(CONTROL))) {
    if (layer.contains(el) || el.closest("[aria-hidden='true'], nav, header")) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 12 || r.height < 12 || r.width > 320 || r.height > 64) continue;
    const b = toBox(r);
    if (b.top < 0 || b.top + b.height > height || b.left < 0 || b.left + b.width > width) continue;
    const label = controlLabel(el.textContent?.trim() || el.getAttribute("aria-label") || "");
    controls.push({ ...b, label: label || "TARGET" });
    if (section.contains(el) && b.left < width * 0.45) {
      colL = Math.min(colL, b.left);
      colT = Math.min(colT, b.top);
      colR = Math.max(colR, b.left + b.width);
      colB = Math.max(colB, b.top + b.height);
    }
  }
  // Text in the column (meta rows) counts too.
  for (const el of Array.from(section.querySelectorAll("h1, p, [data-testid='hero-logo']"))) {
    if (layer.contains(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || r.left - ox > width * 0.45) continue;
    colL = Math.min(colL, r.left - ox);
    colT = Math.min(colT, r.top - oy);
    colR = Math.max(colR, r.right - ox);
    colB = Math.max(colB, r.bottom - oy);
  }
  const column = Number.isFinite(colL) ? { left: colL, top: colT, width: colR - colL, height: colB - colT } : null;

  let suitLeft: number | null = null;
  let pictureBottom: number | null = null;
  for (const img of Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]"))) {
    const r = img.getBoundingClientRect();
    if (r.width < 1 || r.height < 1 || img.naturalWidth === 0) continue;
    const box = toBox(r);
    suitLeft = imageX(box, { w: img.naturalWidth, h: img.naturalHeight }, getComputedStyle(img).objectFit, parseFocal(img).x, params.suitX);
    pictureBottom = box.top + box.height;
    break;
  }
  return hudScene({ width, height, sectionHeight, phone, params, logo, column: phone ? null : column, controls, suitLeft, pictureBottom });
}
