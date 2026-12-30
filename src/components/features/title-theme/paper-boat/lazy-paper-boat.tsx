"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the It prop lives in its own chunk. The server renders nothing. */
export const LazyPaperBoat = dynamic(() => import("./paper-boat-layer"), {
  ssr: false,
  loading: () => null,
});
