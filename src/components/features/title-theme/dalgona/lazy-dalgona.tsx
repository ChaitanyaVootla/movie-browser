"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Squid Game prop lives in its own chunk. The server renders nothing. */
export const LazyDalgona = dynamic(() => import("./dalgona-layer"), {
  ssr: false,
  loading: () => null,
});
