"use client";

import type { ImgHTMLAttributes } from "react";
import { BLANK_IMG, useArtDeferred } from "@/hooks/use-after-page-load";

/**
 * A plain `<img>` that waits for the page's `load` event when it sits inside a
 * `DeferArtUntilLoad` (the home page wraps everything below its hero), so it does
 * not share the connection with the LCP image. Anywhere else it is an ordinary
 * `<img>`. Lets a SERVER component (the Spotlight panels) defer its art without
 * becoming a client component itself.
 *
 * While deferred, `src` is a blank GIF and `srcSet` is dropped, so the browser
 * makes no request. The element is re-keyed on the real source so a fresh `<img>`
 * mounts and the TMDB fallback script sees it like any other image.
 */
export function DeferredImg({ src, srcSet, alt, ...rest }: ImgHTMLAttributes<HTMLImageElement>) {
  const deferred = useArtDeferred();
  const shown = deferred ? BLANK_IMG : src;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={typeof shown === "string" ? shown : undefined}
      src={shown}
      srcSet={deferred ? undefined : srcSet}
      alt={alt ?? ""}
      {...rest}
    />
  );
}
