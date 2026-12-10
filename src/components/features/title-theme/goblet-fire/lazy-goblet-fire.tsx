"use client";

import dynamic from "next/dynamic";

/**
 * Client-only, lazily loaded: the Goblet's shader, cup maps and burning scrap
 * live in their own chunk, never in a route's entry JS. The server renders
 * nothing.
 */
export const LazyGobletFire = dynamic(() => import("./goblet-fire-layer"), {
  ssr: false,
  loading: () => null,
});
