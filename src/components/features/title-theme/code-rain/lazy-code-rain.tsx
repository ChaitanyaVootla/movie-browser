"use client";

import dynamic from "next/dynamic";

/**
 * Client-only, lazily loaded: the rain's simulation, atlases and drawing live
 * in their own chunk, never in a route's entry JS. The server renders nothing.
 */
export const LazyCodeRain = dynamic(() => import("./code-rain-layer"), {
  ssr: false,
  loading: () => null,
});
