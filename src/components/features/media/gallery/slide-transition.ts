/**
 * The viewer's move from one image to the next (Web Animations, no React state
 * per frame). The incoming layer wipes in from the side it comes from; the
 * outgoing one carries on from where it is (a finger may have dragged it),
 * shrinks, dims and fades out, so nothing of it is left to pop away when its
 * layer unmounts.
 *
 * Both animations are created PAUSED at their first frame, and play only once
 * the incoming image is decoded (or after `DECODE_WAIT_MS`), so the first
 * frames never show an empty incoming layer with the old image behind it.
 */

/** Longest a move waits for the incoming image before it runs anyway. */
export const DECODE_WAIT_MS = 300;

export interface SlideParams {
  incoming: HTMLElement | null;
  outgoing: HTMLElement | null;
  /** +1 next, -1 previous, 0 a jump (tab, far filmstrip pick). */
  dir: number;
  /** Horizontal px the outgoing layer was dragged by a finger before release; 0 for keys and clicks. */
  dragX: number;
  reduce: boolean;
}

export function slideAnimations({ incoming, outgoing, dir, dragX, reduce }: SlideParams): Animation[] {
  const swiped = dragX !== 0 && dir !== 0 && !reduce;
  const opts: KeyframeAnimationOptions = {
    duration: reduce ? 160 : dir === 0 ? 380 : swiped ? 520 : 640,
    // A swipe already has the finger's speed: ease out from it. Keys and clicks start from rest.
    easing: swiped ? "cubic-bezier(0.22, 1, 0.36, 1)" : "cubic-bezier(0.65, 0, 0.35, 1)",
  };
  const fade = reduce || dir === 0;
  const anims: Animation[] = [];
  if (incoming) {
    anims.push(
      incoming.animate(
        fade
          ? [
              { opacity: 0, transform: reduce ? "none" : "scale(0.98)" },
              { opacity: 1, transform: "none" },
            ]
          : [
              { clipPath: dir > 0 ? "inset(0 0 0 100%)" : "inset(0 100% 0 0)", transform: `translateX(${dir * 8}%)` },
              { clipPath: "inset(0 0 0 0)", transform: "translateX(0)" },
            ],
        opts
      )
    );
  }
  if (outgoing) {
    const from = `translateX(${dragX}px)`;
    anims.push(
      outgoing.animate(
        fade
          ? [{ opacity: 1 }, { opacity: 0 }]
          : [
              { transform: `${from} scale(1)`, filter: "brightness(1)", opacity: 1 },
              { transform: `translateX(calc(${dragX}px + ${-dir * 14}%)) scale(0.94)`, filter: "brightness(0.35)", opacity: 0 },
            ],
        // Held at its last frame (invisible) until React unmounts the layer.
        { ...opts, fill: "forwards" }
      )
    );
    // The drag's inline offset is now the animation's first frame.
    outgoing.style.transform = "";
  }
  for (const a of anims) a.pause();
  return anims;
}

/** Resolves once `img` is decoded, failed, or `waitMs` has passed, whichever is first. */
export function whenDecoded(img: HTMLImageElement | null | undefined, waitMs = DECODE_WAIT_MS): Promise<void> {
  if (!img || typeof img.decode !== "function") return Promise.resolve();
  return Promise.race([
    img.decode().catch(() => undefined),
    new Promise<void>((resolve) => window.setTimeout(resolve, waitMs)),
  ]);
}

/** Fetches and decodes an image ahead of time, so a later wipe has pixels at once. */
export function warmImage(url: string): void {
  const img = new Image();
  img.decoding = "async";
  img.src = url;
  if (typeof img.decode === "function") img.decode().catch(() => undefined);
}
