"use client";

import dynamic from "next/dynamic";

/**
 * Client-only, lazily loaded: Mjolnir's painting, motion and light live in
 * their own chunk, never in a route's entry JS. The server renders nothing.
 */
export const LazyMjolnir = dynamic(() => import("./mjolnir-layer"), {
  ssr: false,
  loading: () => null,
});
