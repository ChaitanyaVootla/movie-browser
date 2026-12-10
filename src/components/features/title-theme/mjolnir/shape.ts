/**
 * The hammer's proportions, in its own frame: origin at the head's centre
 * (its centre of mass, the point it turns about in flight), x right, y down,
 * standing upright (head down, handle up). Pure.
 *
 * Seen a little from above and from the right, so the block shows its top
 * and its right end as thin bevelled faces: a flat front alone read as a
 * sticker, not a forged block.
 */

export interface HammerDims {
  /** Head: front face width and height (the "20% h wide, 14% h tall" block). */
  headW: number;
  headH: number;
  /** The top face seen above the front (depth foreshortened) and the right end beside it. */
  topD: number;
  endD: number;
  /** Handle: from the head's top to the pommel's top, and its thickness. */
  handleLen: number;
  handleW: number;
  /** The metal collar where the handle enters the head, and the pommel cap. */
  collarW: number;
  collarH: number;
  pommelW: number;
  pommelH: number;
  /** The strap loop hanging from the pommel. */
  strapLen: number;
  strapW: number;
}

export function hammerDims(headW: number): HammerDims {
  const W = Math.max(24, headW);
  const H = W * 0.7;
  return {
    headW: W,
    headH: H,
    topD: W * 0.1,
    endD: W * 0.12,
    handleLen: W * 0.7,
    handleW: W * 0.15,
    collarW: W * 0.22,
    collarH: W * 0.07,
    pommelW: W * 0.22,
    pommelH: W * 0.11,
    strapLen: W * 0.36,
    strapW: W * 0.055,
  };
}

/** The local box the sprite must hold (with room for the bevels, wear and a margin). */
export function spriteBounds(d: HammerDims): { left: number; top: number; width: number; height: number } {
  const m = Math.ceil(d.headW * 0.08);
  const left = Math.floor(-d.headW / 2 - m);
  const right = Math.ceil(d.headW / 2 + d.endD + m);
  const top = Math.floor(-d.headH / 2 - d.topD - d.handleLen - m);
  const bottom = Math.ceil(d.headH / 2 + m);
  return { left, top, width: right - left, height: bottom - top };
}

/** Local y of the head's bottom (what stands on the letter). */
export function footY(d: HammerDims): number {
  return d.headH / 2;
}

/** The handle's axis x: it rises from the middle of the top face, which sits back and to the right. */
export function handleX(d: HammerDims): number {
  return d.endD * 0.5;
}

/** Local point the strap hangs from: the pommel's side, just under its cap. */
export function strapAnchor(d: HammerDims): { x: number; y: number } {
  return { x: handleX(d) + d.pommelW * 0.36, y: -d.headH / 2 - d.topD - d.handleLen + d.pommelH * 0.75 };
}

/** The handle's axis top (pommel top) in local space. */
export function pommelTop(d: HammerDims): { x: number; y: number } {
  return { x: handleX(d), y: -d.headH / 2 - d.topD - d.handleLen };
}

/** A point is on the hammer (head or handle), padded by `pad` px; local space. */
export function onHammer(d: HammerDims, x: number, y: number, pad = 0): boolean {
  const inHead = Math.abs(x - d.endD / 2) <= (d.headW + d.endD) / 2 + pad && y >= -d.headH / 2 - d.topD - pad && y <= d.headH / 2 + pad;
  const top = pommelTop(d).y;
  const inHandle = Math.abs(x - handleX(d)) <= Math.max(d.pommelW, d.handleW) / 2 + pad && y >= top - pad && y <= -d.headH / 2;
  return inHead || inHandle;
}
