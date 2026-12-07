import type { CSSProperties } from "react";

/** The host fills the effects box. */
export const WATER_HOST_STYLE: CSSProperties = {
  position: "absolute",
  inset: 0,
  pointerEvents: "none",
};

/**
 * Each run gets a FRESH canvas: the engines lose their WebGL context on stop
 * (to free it now, not at GC), and a lost context cannot be revived on the
 * same element. Reusing one canvas broke the effect under StrictMode's
 * mount / unmount / mount. The canvas fades in once its first frame is drawn.
 */
export function mountWaterCanvas(host: HTMLElement, blend?: CSSProperties["mixBlendMode"]): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.setAttribute("aria-hidden", "true");
  const s = cv.style;
  s.position = "absolute";
  s.inset = "0";
  s.width = "100%";
  s.height = "100%";
  s.opacity = "0";
  s.transition = "opacity 1.2s ease-out";
  s.pointerEvents = "none";
  if (blend) s.mixBlendMode = blend;
  host.appendChild(cv);
  return cv;
}

/** A stable seed from a string (FNV-1a), so a title's water is the same each visit. */
export function seedFrom(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
