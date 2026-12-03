"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * A trailer through YouTube's own embed. Muted (no controls, looping) it is the
 * moving preview on the trailer stage; with `sound` it is the player itself.
 *
 * Each one loads YouTube's player (about 1MB of script), so mount ONE at a
 * time and only once the visitor has shown intent. Give it a `key` that
 * changes with the video so its state resets.
 */
export function YoutubePreview({
  videoKey,
  sound = false,
  onShown,
}: {
  videoKey: string;
  sound?: boolean;
  /** Called once the video is visible (after the reveal delay), e.g. to say "Now playing". */
  onShown?: () => void;
}) {
  const [shown, setShown] = useState(false);
  const timer = useRef<number | null>(null);
  const onShownRef = useRef(onShown);
  useEffect(() => {
    onShownRef.current = onShown;
  }, [onShown]);

  useEffect(
    () => () => {
      if (timer.current != null) window.clearTimeout(timer.current);
    },
    []
  );

  const base = `https://www.youtube-nocookie.com/embed/${videoKey}`;
  const src = sound
    ? `${base}?autoplay=1&rel=0&playsinline=1`
    : `${base}?autoplay=1&mute=1&controls=0&loop=1&playlist=${videoKey}&start=6&playsinline=1&rel=0&modestbranding=1&iv_load_policy=3&disablekb=1&fs=0`;

  return (
    <iframe
      src={src}
      title={sound ? "Trailer" : ""}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      tabIndex={sound ? 0 : -1}
      aria-hidden={!sound}
      // The muted preview is decoration: the stage underneath stays the control.
      // The delay hides YouTube's own title bar and centre controls, which stay
      // on screen for the first two seconds or so of a muted autoplay.
      onLoad={() => {
        timer.current = window.setTimeout(
          () => {
            setShown(true);
            onShownRef.current?.();
          },
          sound ? 0 : 2800
        );
      }}
      className={cn(
        "absolute inset-0 h-full w-full border-0 transition-opacity duration-500",
        !sound && "pointer-events-none scale-[1.2]",
        shown ? "opacity-100" : "opacity-0"
      )}
    />
  );
}

/** True when the visitor asked the system for less motion. Read after mount. */
export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
