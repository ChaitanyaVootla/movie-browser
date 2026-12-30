"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the The Walking Dead prop lives in its own chunk. The server renders nothing. */
export const LazyChainedDoors = dynamic(() => import("./chained-doors-layer"), {
  ssr: false,
  loading: () => null,
});
