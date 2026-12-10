"use client";

import dynamic from "next/dynamic";

/**
 * Client-only, lazily loaded: the web's physics and drawing live in their own
 * chunk, never in a route's entry JS. The server renders nothing.
 */
export const LazyWeb = dynamic(() => import("./web-layer"), {
  ssr: false,
  loading: () => null,
});
