/**
 * The title catching the picture's light for a moment: a lit copy of the letters (brighter, warm on
 * the edges that face the fire) in three soft slices, painted once and then only faded by the
 * compositor, so the light crosses the word without a frame of ours.
 */
import { PAINTED_ONCE } from "../kit/link";
import type { Rect } from "../kit";

const SLICES = 3;
const LENGTH_MS = 1050;
const STEP_MS = 70;

export interface Letters {
  /** Where the letters are, in the layer; `from` = the side the light comes from. */
  place: (ink: Rect, copy: HTMLImageElement, dpr: number, from: "right" | "above") => void;
  /** Light of this strength (0..1) crosses them. */
  light: (power: number) => void;
  dispose: () => void;
}

export function createLetters(host: HTMLElement): Letters {
  const slices = Array.from({ length: SLICES }, () => {
    const c = document.createElement("canvas");
    c.setAttribute("aria-hidden", "true");
    c.style.cssText = "position:absolute;left:0;top:0;opacity:0;pointer-events:none";
    host.append(c);
    return c;
  });
  let painted = "";
  let timer = 0;

  function paint(w: number, h: number, copy: HTMLImageElement, from: "right" | "above"): void {
    const ctx = slices[0].getContext("2d", PAINTED_ONCE);
    if (!ctx) return;
    // A new canvas is 300 x 150: it takes its size before anything is drawn (this clears it too).
    slices[0].width = w;
    slices[0].height = h;
    ctx.drawImage(copy, 0, 0, w, h);
    const source = ctx.getImageData(0, 0, w, h);
    const src = source.data;
    const reach = Math.max(1, Math.round(h / 90));
    const lit = new Uint8ClampedArray(src.length);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const a = src[i + 3];
        if (!a) continue;
        // An edge that faces the light: ink here, none a little further towards it.
        const j = from === "right" ? (x + reach < w ? i + reach * 4 : -1) : y >= reach ? i - reach * w * 4 : -1;
        const rim = Math.max(0, a - (j < 0 ? 0 : src[j + 3])) / 255;
        const near = from === "right" ? 0.45 + 0.55 * (x / w) : 1 - 0.45 * (y / h);
        const l = (src[i] * 0.3 + src[i + 1] * 0.59 + src[i + 2] * 0.11) / 255;
        lit[i] = src[i] * (1 + 0.3 * near) + near * (46 * l + 150 * rim);
        lit[i + 1] = src[i + 1] * (1 + 0.34 * near) + near * (40 * l + 118 * rim);
        lit[i + 2] = src[i + 2] * (1 + 0.2 * near) + near * (34 * l + 82 * rim);
        lit[i + 3] = a;
      }
    }
    // Three overlapping windows along the word; together they are whole.
    slices.forEach((c, k) => {
      c.width = w;
      c.height = h;
      const part = new ImageData(new Uint8ClampedArray(lit), w, h);
      for (let x = 0; x < w; x++) {
        const share = Math.max(0, 1 - Math.abs((x / w) * (SLICES - 1) - k));
        const soft = share * share * (3 - 2 * share);
        for (let y = 0; y < h; y++) part.data[(y * w + x) * 4 + 3] *= soft;
      }
      c.getContext("2d", PAINTED_ONCE)?.putImageData(part, 0, 0);
    });
  }

  return {
    place(ink, copy, dpr, from) {
      const k = Math.min(dpr, 900 / Math.max(1, ink.width));
      const [w, h] = [Math.max(1, Math.round(ink.width * k)), Math.max(1, Math.round(ink.height * k))];
      for (const c of slices) {
        c.style.transform = `translate3d(${ink.left}px, ${ink.top}px, 0)`;
        c.style.width = `${ink.width}px`;
        c.style.height = `${ink.height}px`;
      }
      const key = `${w}x${h}${from}${copy.src}`;
      if (key === painted) return;
      painted = key;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => paint(w, h, copy, from), 0);
    },
    light(power) {
      const top = 0.25 + 0.7 * Math.min(1, power);
      slices.forEach((c, k) => {
        c.animate?.(
          [{ opacity: 0 }, { opacity: top, offset: 0.11, easing: "ease-out" }, { opacity: top * 0.4, offset: 0.4, easing: "ease-out" }, { opacity: 0 }],
          { duration: LENGTH_MS, delay: (SLICES - 1 - k) * STEP_MS, easing: "ease-out" },
        );
      });
    },
    dispose() {
      window.clearTimeout(timer);
      slices.forEach((c) => c.remove());
    },
  };
}
