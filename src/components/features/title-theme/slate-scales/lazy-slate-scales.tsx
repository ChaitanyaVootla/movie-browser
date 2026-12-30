"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: this prop lives in its own chunk. The server renders nothing. */
export const LazySlateScales = dynamic(() => import("./slate-scales-layer"), {
  ssr: false,
  loading: () => null,
});
