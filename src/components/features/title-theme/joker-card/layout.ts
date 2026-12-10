/**
 * The card's world, measured from the hero's DOM in layer space (CSS px
 * relative to the prop's layer): the card's size, the band it falls through,
 * the floor, and where it may land without covering the controls.
 */

import { CAM, type CardScene } from "./card";
import { ASPECT } from "./art";
import type { JokerCardParams } from "./params";

export const PHONE_WIDTH = 768;

interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * Pure: the scene for a hero of this size, given its picture's bottom, the controls
 * near the floor and (phone) the logo's top.
 *
 * Phone (Dec 10 2026): the title block is stacked under the picture across the whole
 * width, so a card falling to the hero's bottom crossed the logo and the tagline every
 * time (the owner saw it cover the "K"). On a phone the card's world is the picture
 * above the logo: it falls through the dark left, left of the face, and lands on the
 * logo's top line against the left edge (or the right edge), never on the letters.
 */
export function cardScene(
  width: number,
  height: number,
  phone: boolean,
  params: JokerCardParams,
  pictureBottom: number | null,
  controls: readonly Rect[],
  logoTop: number | null = null
): CardScene {
  // The hero ends at the section's bottom; on a desktop the picture may end sooner (never on a phone,
  // where the picture is only the top of the hero and the title block sits under it).
  const heroH = !phone && pictureBottom && pictureBottom > 120 ? Math.min(height, pictureBottom) : height;
  const L = Math.round((phone ? Math.min(70, Math.max(54, heroH * 0.14)) : Math.min(96, Math.max(64, heroH * 0.135))) * params.size);
  const W = Math.round(L * ASPECT);
  const groundY = heroH - (phone ? 6 : 8);
  // Controls whose box reaches the floor zone, left half: the card lands clear of them.
  const nearFloor = controls.filter((c) => c.bottom > groundY - L * 1.3 && c.top < groundY && c.left < width * 0.55);
  if (phone) {
    // The floor: the logo's top line (else the picture's bottom, else the old hero floor).
    const floor = logoTop !== null && logoTop > L * 1.6 ? logoTop - 4 : pictureBottom && pictureBottom > L * 1.6 ? pictureBottom - 4 : groundY;
    const lands = [{ l: W * 0.55 + 4, r: Math.max(W * 0.55 + 4, width * 0.2) }];
    const rightR = width - W * 0.5 - 2;
    const rightL = Math.min(rightR, width * 0.82);
    lands.push({ l: rightL, r: rightR });
    return {
      width,
      height,
      L,
      W,
      spawnY: -L * 0.8,
      groundY: floor,
      band: { l: width * 0.06 + W / 2, r: width * 0.36 },
      lands,
      cam: CAM,
      phone,
    };
  }
  const lastRight = nearFloor.reduce((m, c) => Math.max(m, c.right), 0);
  const landL = Math.max(width * 0.27, lastRight + W * 1.4);
  const landR = Math.max(landL + width * 0.03, width * 0.45);
  return {
    width,
    height,
    L,
    W,
    spawnY: -L * 0.8,
    groundY,
    band: { l: width * params.bandLeft + W / 2, r: width * params.bandRight },
    lands: [{ l: landL, r: landR }],
    cam: CAM,
    phone,
  };
}

/** Measures the hero. Reads layout: call on resize and while content streams in, never per frame. */
export function measureCardScene(layer: HTMLElement, section: HTMLElement, params: JokerCardParams): CardScene {
  const origin = layer.getBoundingClientRect();
  const width = Math.max(1, origin.width);
  const height = Math.max(1, origin.height);
  const phone = window.innerWidth < PHONE_WIDTH;
  let pictureBottom: number | null = null;
  for (const img of Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]"))) {
    const r = img.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    pictureBottom = r.bottom - origin.top;
    break;
  }
  const controls: Rect[] = [];
  for (const el of Array.from(section.querySelectorAll("a, button, [role='button']"))) {
    if (layer.contains(el) || el.closest("[aria-hidden='true']")) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    controls.push({ left: r.left - origin.left, top: r.top - origin.top, right: r.right - origin.left, bottom: r.bottom - origin.top });
  }
  let logoTop: number | null = null;
  if (phone) {
    const logo = section.querySelector("[data-testid='hero-logo'] img") ?? section.querySelector("[data-testid='hero-logo']");
    const r = logo?.getBoundingClientRect();
    if (r && r.width > 4 && r.height > 4) logoTop = r.top - origin.top;
  }
  return cardScene(width, height, phone, params, pictureBottom, controls, logoTop);
}
