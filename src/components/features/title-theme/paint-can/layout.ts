/**
 * Where the paint can hangs: on a rope from above the hero's top edge, in the
 * open gap between the logo and the face in the picture on desktop, and in the
 * picture's top-left on a phone. Also how wide it may swing without resting on
 * the logo or reaching the face. Positions are CSS px in the layer's space.
 */

import { faceKeepOut, measureBackdrop, measureLogo, PHONE_WIDTH } from "../kit/hero-dom";
import { clamp, type Circle, type Rect } from "../kit/geometry";
import type { PaintCanParams } from "./params";

/** The can's proportions, in can widths (one-gallon tin: a little taller than wide). */
export const CAN = {
  /** Body height. */
  body: 1.12,
  /** The wire bail's rise above the body's top rim (where the rope is tied). */
  bail: 0.52,
} as const;

export interface PaintCanScene {
  width: number;
  height: number;
  phone: boolean;
  /** Can width in px. */
  W: number;
  /** The rope's fixed end (above the hero's top edge). */
  pivotX: number;
  pivotY: number;
  /** Rope length: pivot to the knot on the bail. */
  rope: number;
  /** Pivot to the middle of the can's body. */
  reach: number;
  /** The widest the big swing may go, in radians. */
  maxSwing: number;
}

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Pure: the hanging can for a hero of this size, its logo, its picture box and a face to stay off. */
export function paintCanScene(
  width: number,
  height: number,
  phone: boolean,
  params: PaintCanParams,
  logo: Rect | null,
  picture: Rect | null,
  face: Circle | null
): PaintCanScene {
  let W: number;
  let pivotX: number;
  let pivotY: number;
  let knotY: number;
  let leftLimit: number;
  if (phone) {
    const picTop = picture && picture.height > 60 ? picture.top : 0;
    const picH = picture && picture.height > 60 ? picture.height : width * 0.5625;
    const floor = Math.min(picTop + picH, logo ? logo.top : Infinity) - 6;
    W = Math.round(clamp(picH * 0.3, 52, 70) * params.size);
    pivotY = picTop - 14;
    knotY = picTop + picH * 0.16;
    // The whole can stays in the picture, above the logo.
    while (W > 44 && knotY + (CAN.bail + CAN.body) * W > floor) W -= 2;
    pivotX = Math.max(W * 0.5 + 34, width * 0.2);
    leftLimit = 4; // the screen's edge
  } else {
    W = Math.round(clamp(height * 0.2, 84, 124) * params.size);
    pivotY = -28;
    knotY = height * 0.33;
    const logoRight = logo ? logo.left + logo.width : width * 0.38;
    const faceLeft = face ? face.x - face.r : width * 0.72;
    // In the middle of the open gap, never past the middle of the hero's right half.
    pivotX = clamp((logoRight + faceLeft) / 2, logoRight + W * 0.5 + 24, width * 0.6);
    // A big swing may brush the logo's last letter for a moment, no more.
    leftLimit = logoRight - W * 0.12;
  }
  const rope = knotY - pivotY;
  const reach = rope + (CAN.bail + CAN.body * 0.5) * W;
  const rightLimit = face ? face.x - face.r : width - 4;
  const room = Math.min(pivotX - W * 0.5 - leftLimit, rightLimit - W * 0.5 - pivotX);
  const fit = Math.asin(clamp(room / reach, 0, 0.95));
  const maxSwing = clamp(fit, rad(9), rad(params.swing));
  return { width, height, phone, W, pivotX, pivotY, rope, reach, maxSwing };
}

/** Where the middle of the can's body is at rope angle `theta` (0 = plumb, positive = to the right). */
export function canCentre(scene: PaintCanScene, theta: number): { x: number; y: number } {
  return { x: scene.pivotX + Math.sin(theta) * scene.reach, y: scene.pivotY + Math.cos(theta) * scene.reach };
}

/** Measures the hero. Reads layout: call on resize and while content streams in, never per frame. */
export function measurePaintCanScene(layer: HTMLElement, section: HTMLElement, params: PaintCanParams): PaintCanScene {
  const origin = layer.getBoundingClientRect();
  const width = Math.max(1, origin.width);
  const height = Math.max(1, origin.height);
  const phone = window.innerWidth < PHONE_WIDTH;
  const logo = measureLogo(section, origin);
  const backdrop = measureBackdrop(section, origin);
  const face = backdrop && params.faceR > 0 ? faceKeepOut(backdrop, params.faceX, params.faceY, params.faceR, width) : null;
  return paintCanScene(width, height, phone, params, logo, backdrop?.rect ?? null, face);
}
