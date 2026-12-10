"use client";

import dynamic from "next/dynamic";

/**
 * Client-only, lazily loaded: the compass's painting and motion live in their
 * own chunk, never in a route's entry JS. The server renders nothing.
 */
export const LazyCompass = dynamic(() => import("./compass-layer"), {
  ssr: false,
  loading: () => null,
});
