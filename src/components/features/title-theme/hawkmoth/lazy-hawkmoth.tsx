"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the The Silence of the Lambs prop lives in its own chunk. The server renders nothing. */
export const LazyHawkmoth = dynamic(() => import("./hawkmoth-layer"), {
  ssr: false,
  loading: () => null,
});
