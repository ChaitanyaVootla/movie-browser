"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the The Simpsons prop lives in its own chunk. The server renders nothing. */
export const LazyChalkboard = dynamic(() => import("./chalkboard-layer"), {
  ssr: false,
  loading: () => null,
});
