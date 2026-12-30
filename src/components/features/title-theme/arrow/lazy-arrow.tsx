"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the The Hunger Games prop lives in its own chunk. The server renders nothing. */
export const LazyArrow = dynamic(() => import("./arrow-layer"), {
  ssr: false,
  loading: () => null,
});
