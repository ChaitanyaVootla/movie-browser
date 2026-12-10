"use client";

import dynamic from "next/dynamic";

/**
 * Client-only, lazily loaded: the sling-ring's sparks and drawing live in their
 * own chunk, never in a route's entry JS. The server renders nothing.
 */
export const LazySlingRing = dynamic(() => import("./sling-ring-layer"), {
  ssr: false,
  loading: () => null,
});
