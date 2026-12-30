"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Parasite prop lives in its own chunk. The server renders nothing. */
export const LazyScholarRock = dynamic(() => import("./scholar-rock-layer"), {
  ssr: false,
  loading: () => null,
});
