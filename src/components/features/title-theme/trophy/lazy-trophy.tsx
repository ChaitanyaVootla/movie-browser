"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Elite prop lives in its own chunk. The server renders nothing. */
export const LazyTrophy = dynamic(() => import("./trophy-layer"), {
  ssr: false,
  loading: () => null,
});
