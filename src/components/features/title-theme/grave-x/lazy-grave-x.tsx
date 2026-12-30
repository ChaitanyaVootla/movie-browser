"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Logan prop lives in its own chunk. The server renders nothing. */
export const LazyGraveX = dynamic(() => import("./grave-x-layer"), {
  ssr: false,
  loading: () => null,
});
