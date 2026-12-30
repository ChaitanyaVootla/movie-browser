"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the The Truman Show prop lives in its own chunk. The server renders nothing. */
export const LazyStudioLight = dynamic(() => import("./studio-light-layer"), {
  ssr: false,
  loading: () => null,
});
