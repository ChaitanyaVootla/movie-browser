/**
 * The feather's world, measured from the hero's DOM in layer space (CSS px
 * relative to the feather's layer): where it may roam, where the ground is,
 * where it lands, and the face in the backdrop to keep clear of.
 */

import { faceKeepOut, measureBackdrop, NAVBAR_PX as NAVBAR, PHONE_WIDTH, titleColumnBox } from "../kit/hero-dom";
import type { Rect } from "../kit/geometry";
import type { Circle, FeatherScene } from "./physics";
import type { FeatherParams } from "./params";

export { PHONE_WIDTH };
/** Re-exported from the kit (the layout tests pin it here). */
export { imagePoint } from "../kit/geometry";

/** Pure: the scene for a hero of this size (and, when known, its picture box and the face in it). */
export function featherScene(
  width: number,
  height: number,
  phone: boolean,
  params: FeatherParams,
  face: Circle | null,
  picture: Rect | null = null
): FeatherScene {
  // A phone's feather is ~90px (owner, Dec 10 2026: the ~60px one did not read on the small picture).
  const length = Math.round(Math.min(phone ? 96 : 112, Math.max(phone ? 72 : 64, height * (phone ? 0.2 : 0.165))) * params.size);
  if (phone) {
    const top = 20 + length * 0.5;
    // The phone's text block is centred and busy: the feather keeps to the
    // picture's sky and lands on the floor of the still, left of the bench.
    const floor = picture && picture.height > 80 ? picture.top + picture.height * 0.84 : height - Math.max(14, length * 0.22);
    const groundY = Math.max(top + 60, Math.min(height - 14, floor));
    const swingMin = 0.24 * width;
    const swingMax = 0.32 * width;
    const inset = swingMax * 0.45;
    return {
      width,
      height,
      roam: { left: 0.06 * width + inset, top, width: Math.max(10, 0.88 * width - 2 * inset), height: groundY - top },
      groundY,
      // The text block is centred on a phone: land to its left.
      landX: Math.min(width * 0.16, width * params.landX),
      face,
      length,
      swingMin,
      swingMax,
      fall: Math.min(22, Math.max(14, (groundY - top) * 0.11)),
    };
  }
  const top = NAVBAR + 18 + length * 0.5;
  // On the pale floor of the still, above the hero's dark bottom fade.
  const groundY = height - Math.max(24, height * 0.075);
  const swingMin = 0.12 * width;
  const swingMax = 0.18 * width;
  const left = 0.05 * width + swingMax * 0.35;
  const right = 0.5 * width;
  return {
    width,
    height,
    roam: { left, top, width: Math.max(10, right - left), height: groundY - top },
    groundY,
    landX: width * params.landX,
    face,
    length,
    swingMin,
    swingMax,
    fall: Math.min(34, Math.max(18, height * 0.045)),
  };
}

/** Measures the hero. Reads layout: call on resize and while content streams in, never per frame. */
export function measureFeatherScene(layer: HTMLElement, section: HTMLElement, params: FeatherParams): FeatherScene {
  const origin = layer.getBoundingClientRect();
  const width = Math.max(1, origin.width);
  const height = Math.max(1, origin.height);
  const phone = window.innerWidth < PHONE_WIDTH;
  const backdrop = measureBackdrop(section, origin);
  const face = backdrop ? faceKeepOut(backdrop, params.faceX, params.faceY, params.faceR, width) : null;
  const column = phone ? null : titleColumnBox(section, layer, origin, width);
  return { ...featherScene(width, height, phone, params, face, backdrop?.rect ?? null), keepOut: column ? [column] : [] };
}
