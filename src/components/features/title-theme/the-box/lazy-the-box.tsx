"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Se7en prop lives in its own chunk. The server renders nothing. */
export const LazyTheBox = dynamic(() => import("./the-box-layer"), {
  ssr: false,
  loading: () => null,
});
