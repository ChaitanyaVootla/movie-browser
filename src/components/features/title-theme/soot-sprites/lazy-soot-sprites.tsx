"use client";

import dynamic from "next/dynamic";

/**
 * Client-only, lazily loaded: the soot sprites' minds and drawing live in
 * their own chunk, never in a route's entry JS. The server renders nothing.
 */
export const LazySootSprites = dynamic(() => import("./soot-sprites-layer"), {
  ssr: false,
  loading: () => null,
});
