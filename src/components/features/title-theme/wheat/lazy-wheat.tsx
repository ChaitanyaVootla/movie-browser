"use client";

import dynamic from "next/dynamic";

/**
 * Client-only, lazily loaded: the wheat's physics and drawing live in their
 * own chunk, never in a route's entry JS. The server renders nothing.
 */
export const LazyWheat = dynamic(() => import("./wheat-layer"), {
  ssr: false,
  loading: () => null,
});
