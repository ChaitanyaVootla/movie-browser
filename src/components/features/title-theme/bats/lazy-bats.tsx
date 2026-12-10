"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Batman Begins prop lives in its own chunk. The server renders nothing. */
export const LazyBats = dynamic(() => import("./bats-layer"), {
  ssr: false,
  loading: () => null,
});
