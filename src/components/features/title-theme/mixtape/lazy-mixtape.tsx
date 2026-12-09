"use client";

import dynamic from "next/dynamic";

/**
 * Client-only, lazily loaded: the cassette's drawing, reels and 3D box live in
 * their own chunk, never in a route's entry JS. The server renders nothing.
 */
export const LazyMixtape = dynamic(() => import("./mixtape-layer"), {
  ssr: false,
  loading: () => null,
});
