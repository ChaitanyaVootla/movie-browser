"use client";

import { useEffect, useEffectEvent, useRef } from "react";

/**
 * Catches an `<img>` error that happened BEFORE React hydrated.
 *
 * A server-rendered image starts loading as soon as the HTML is parsed (the
 * detail pages even `<link rel=preload>` it). If it fails before hydration, the
 * `error` event fires while no React listener exists, React never replays it,
 * and the `onError` fallback chain never runs: the browser keeps its
 * broken-image icon and alt text forever. (next/image works around the same
 * gap by re-assigning `img.src` on mount; a plain `<img>` needs this.)
 *
 * On mount, and whenever `src` changes, an image that is `complete` with a
 * `naturalWidth` of 0 has already failed, so `onError` is called. A later error
 * still arrives through the element's own `onError` prop; calling the handler
 * twice for one failure must be harmless (set state to the same next value).
 *
 * Server and first client render are unaffected (the check runs in an effect),
 * so there is no hydration mismatch.
 */
export function useMissedImageError(src: string | null, onError: () => void) {
  const ref = useRef<HTMLImageElement>(null);
  const fire = useEffectEvent(onError);

  useEffect(() => {
    const img = ref.current;
    if (!img || !src) return;
    if (img.complete && img.naturalWidth === 0) {
      fire();
      return;
    }
    // Still loading: an error can land in the gap where React's own onError
    // is not wired yet (hydration), and is then lost (seen flaky on the
    // discussions hero). A native listener closes that gap.
    img.addEventListener("error", fire);
    return () => img.removeEventListener("error", fire);
  }, [src]);

  return ref;
}
