"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Spider-Man: No Way Home prop lives in its own chunk. The server renders nothing. */
export const LazyRunicBox = dynamic(() => import("./runic-box-layer"), {
  ssr: false,
  loading: () => null,
});
