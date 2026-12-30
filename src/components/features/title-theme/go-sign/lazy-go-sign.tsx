"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Joker prop lives in its own chunk. The server renders nothing. */
export const LazyGoSign = dynamic(() => import("./go-sign-layer"), {
  ssr: false,
  loading: () => null,
});
