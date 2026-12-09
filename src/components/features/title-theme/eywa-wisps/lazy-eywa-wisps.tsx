"use client";

import dynamic from "next/dynamic";

/**
 * Client-only, lazily loaded: the woodsprites' simulation and drawing live in
 * their own chunk, never in a route's entry JS. The server renders nothing.
 */
export const LazyEywaWisps = dynamic(() => import("./eywa-wisps-canvas"), {
  ssr: false,
  loading: () => null,
});
