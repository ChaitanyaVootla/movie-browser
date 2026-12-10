"use client";

import dynamic from "next/dynamic";

/**
 * Client-only, lazily loaded: the flux capacitor's drawing and chase live in
 * their own chunk, never in a route's entry JS. The server renders nothing.
 */
export const LazyFlux = dynamic(() => import("./flux-layer"), {
  ssr: false,
  loading: () => null,
});
