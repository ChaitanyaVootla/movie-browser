"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the WALL·E prop lives in its own chunk. The server renders nothing. */
export const LazySeedling = dynamic(() => import("./seedling-layer"), {
  ssr: false,
  loading: () => null,
});
