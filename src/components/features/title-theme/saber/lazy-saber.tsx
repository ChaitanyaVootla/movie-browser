"use client";

import dynamic from "next/dynamic";

/**
 * Client-only, lazily loaded: the saber's drawing and motion live in their own
 * chunk, never in a route's entry JS. The server renders nothing.
 */
export const LazySaber = dynamic(() => import("./saber-layer"), {
  ssr: false,
  loading: () => null,
});
