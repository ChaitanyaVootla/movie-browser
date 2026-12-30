"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Euphoria prop lives in its own chunk. The server renders nothing. */
export const LazyGlitterTears = dynamic(() => import("./glitter-tears-layer"), {
  ssr: false,
  loading: () => null,
});
