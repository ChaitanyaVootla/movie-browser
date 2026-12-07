"use client";

import dynamic from "next/dynamic";

/**
 * Client-only, lazily loaded: the sand, the worm sprites and the physics live
 * in their own chunk, never in a route's entry JS. Until it loads (and with
 * reduced motion) the hero's own logo image shows, untouched.
 */
export const LazyDuneSand = dynamic(() => import("./dune-sand-canvas"), {
  ssr: false,
  loading: () => null,
});
