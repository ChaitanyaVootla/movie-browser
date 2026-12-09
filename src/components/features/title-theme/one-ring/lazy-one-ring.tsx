"use client";

import dynamic from "next/dynamic";

/**
 * Client-only, lazily loaded: the Ring's mesh, shaders, script and motion live
 * in their own chunk, never in a route's entry JS. The server renders nothing.
 */
export const LazyOneRing = dynamic(() => import("./one-ring-canvas"), {
  ssr: false,
  loading: () => null,
});
