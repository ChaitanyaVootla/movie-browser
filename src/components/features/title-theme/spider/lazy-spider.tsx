"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Spider-Man (2002) prop lives in its own chunk. The server renders nothing. */
export const LazySpider = dynamic(() => import("./spider-layer"), {
  ssr: false,
  loading: () => null,
});
