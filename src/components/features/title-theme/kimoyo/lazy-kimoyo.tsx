"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Black Panther prop lives in its own chunk. The server renders nothing. */
export const LazyKimoyo = dynamic(() => import("./kimoyo-layer"), {
  ssr: false,
  loading: () => null,
});
