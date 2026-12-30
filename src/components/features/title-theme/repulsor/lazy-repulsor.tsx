"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Captain America: Civil War prop lives in its own chunk. The server renders nothing. */
export const LazyRepulsor = dynamic(() => import("./repulsor-layer"), {
  ssr: false,
  loading: () => null,
});
