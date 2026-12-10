"use client";

import dynamic from "next/dynamic";

/**
 * Client-only, lazily loaded: the balloons' physics and drawing live in their
 * own chunk, never in a route's entry JS. The server renders nothing.
 */
export const LazyBalloons = dynamic(() => import("./balloons-layer"), {
  ssr: false,
  loading: () => null,
});
