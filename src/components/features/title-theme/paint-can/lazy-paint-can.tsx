"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Home Alone prop lives in its own chunk. The server renders nothing. */
export const LazyPaintCan = dynamic(() => import("./paint-can-layer"), {
  ssr: false,
  loading: () => null,
});
