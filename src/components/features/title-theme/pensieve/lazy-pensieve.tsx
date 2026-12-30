"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Half-Blood Prince prop lives in its own chunk. The server renders nothing. */
export const LazyPensieve = dynamic(() => import("./pensieve-layer"), {
  ssr: false,
  loading: () => null,
});
