"use client";

import dynamic from "next/dynamic";

/**
 * Client-only, lazily loaded: the feather's physics and drawing live in their
 * own chunk, never in a route's entry JS. The server renders nothing.
 */
export const LazyFeather = dynamic(() => import("./feather-layer"), {
  ssr: false,
  loading: () => null,
});
