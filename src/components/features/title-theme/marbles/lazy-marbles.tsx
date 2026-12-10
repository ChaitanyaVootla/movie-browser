"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Oppenheimer prop lives in its own chunk. The server renders nothing. */
export const LazyMarbles = dynamic(() => import("./marbles-layer"), {
  ssr: false,
  loading: () => null,
});
