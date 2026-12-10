"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Jurassic Park prop lives in its own chunk. The server renders nothing. */
export const LazyAmber = dynamic(() => import("./amber-layer"), {
  ssr: false,
  loading: () => null,
});
