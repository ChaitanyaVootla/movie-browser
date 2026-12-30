"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Grey's Anatomy prop lives in its own chunk. The server renders nothing. */
export const LazyPostIt = dynamic(() => import("./post-it-layer"), {
  ssr: false,
  loading: () => null,
});
