"use client";

import dynamic from "next/dynamic";

/**
 * Client-only, lazily loaded: the frost's growth and drawing live in their own
 * chunk, never in a route's entry JS. The server renders nothing.
 */
export const LazyFrost = dynamic(() => import("./frost-layer"), {
  ssr: false,
  loading: () => null,
});
