"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Friends prop lives in its own chunk. The server renders nothing. */
export const LazyPeepholeFrame = dynamic(() => import("./peephole-frame-layer"), {
  ssr: false,
  loading: () => null,
});
