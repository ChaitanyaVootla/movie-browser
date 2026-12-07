"use client";

import { useState } from "react";
import { useMissedImageError } from "@/components/features/media/use-missed-image-error";

interface DiscussionBackdropImgProps {
  /** Pinned title-look backdrop (tried first when present). */
  pinnedSrc?: string | null;
  /** The title's CDN-by-id backdrop. */
  cdnSrc: string;
  /** TMDB backdrop URL, last image resort. */
  tmdbSrc?: string | null;
  focal?: { x: number; y: number } | null;
  className?: string;
}

/**
 * The discussions hero's backdrop image. Same fallback order as the detail
 * hero: pinned -> CDN -> TMDB -> nothing (the hero's base color shows), never a
 * broken image. Handles an error that fired before hydration too.
 */
export function DiscussionBackdropImg({ pinnedSrc, cdnSrc, tmdbSrc, focal, className }: DiscussionBackdropImgProps) {
  const chain = [pinnedSrc, cdnSrc, tmdbSrc].filter((s): s is string => Boolean(s));
  const [index, setIndex] = useState(0);
  const src = chain[index] ?? null;
  // Idempotent per failed src: the React onError, the mount check and the
  // native listener may all report one failure.
  const next = () => setIndex((i) => (chain[i] === src ? i + 1 : i));
  const ref = useMissedImageError(src, next);
  if (!src) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={src}
      alt=""
      aria-hidden
      data-hero-backdrop=""
      className={className}
      style={focal ? { objectPosition: `${Math.round(focal.x * 100)}% ${Math.round(focal.y * 100)}%` } : undefined}
      onError={next}
    />
  );
}
