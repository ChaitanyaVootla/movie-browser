"use client";

import dynamic from "next/dynamic";

/**
 * Client-only, lazily loaded: the orbs' motion and painting live in their own
 * chunk, never in a route's entry JS. The server renders nothing.
 */
export const LazyMemoryOrbs = dynamic(() => import("./memory-orbs-layer"), {
  ssr: false,
  loading: () => null,
});
