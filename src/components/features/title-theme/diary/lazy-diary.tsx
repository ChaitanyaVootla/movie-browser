"use client";

import dynamic from "next/dynamic";

/**
 * Client-only, lazily loaded: the diary's drawing and ink live in their own
 * chunk, never in a route's entry JS. The server renders nothing.
 */
export const LazyDiary = dynamic(() => import("./diary-layer"), {
  ssr: false,
  loading: () => null,
});
