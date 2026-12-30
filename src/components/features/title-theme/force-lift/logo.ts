/** The page's logo taken apart: its letters, the small words and rules above them, and one texture with all of them. */
import { MAX_SLABS } from "./shaders";
import { labelShapes, packAtlas, sortPieces, type Atlas, type Piece } from "./pieces";

export interface Logo {
  w: number;
  h: number;
  /** The big letters first, then what rests on them. */
  pieces: Piece[];
  letters: number;
  atlas: Atlas;
}

export function readLogoShape(copy: HTMLImageElement): Logo | null {
  const w = Math.min(1000, copy.naturalWidth);
  const h = Math.round((copy.naturalHeight * w) / copy.naturalWidth);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(copy, 0, 0, w, h);
  const px = ctx.getImageData(0, 0, w, h).data;
  const alpha = new Uint8ClampedArray(w * h);
  for (let i = 0; i < alpha.length; i++) alpha[i] = px[i * 4 + 3];
  const { labels, boxes } = labelShapes(alpha, w, h);
  const pieces = sortPieces(boxes, w, h).slice(0, MAX_SLABS);
  const letters = pieces.filter((p) => p.letter).length;
  return letters < 4 ? null : { w, h, pieces, letters, atlas: packAtlas(px, w, labels, pieces) };
}
