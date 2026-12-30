"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the The Boys prop lives in its own chunk. The server renders nothing. */
export const LazyCompoundV = dynamic(() => import("./compound-v-layer"), {
  ssr: false,
  loading: () => null,
});
