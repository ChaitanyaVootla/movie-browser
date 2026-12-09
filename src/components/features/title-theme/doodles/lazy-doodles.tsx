"use client";

import dynamic from "next/dynamic";

/**
 * Client-only, lazily loaded: the doodles' drawing and timing live in their own
 * chunk, never in a route's entry JS. The server renders nothing.
 */
export const LazyDoodles = dynamic(() => import("./doodles-layer"), {
  ssr: false,
  loading: () => null,
});
