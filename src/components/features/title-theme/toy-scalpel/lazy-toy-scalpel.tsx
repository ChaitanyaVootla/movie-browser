"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the The Good Doctor prop lives in its own chunk. The server renders nothing. */
export const LazyToyScalpel = dynamic(() => import("./toy-scalpel-layer"), {
  ssr: false,
  loading: () => null,
});
