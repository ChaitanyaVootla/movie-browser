"use client";

import dynamic from "next/dynamic";

/**
 * Client-only, lazily loaded: the tumbleweed model, physics and canvas live in
 * their own chunk, never in a route's entry JS. Nothing is in the server HTML.
 */
export const LazyTumbleweed = dynamic(() => import("./tumbleweed-layer"), {
  ssr: false,
  loading: () => null,
});
