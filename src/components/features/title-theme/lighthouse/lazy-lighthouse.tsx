"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Shutter Island prop lives in its own chunk. The server renders nothing. */
export const LazyLighthouse = dynamic(() => import("./lighthouse-layer"), {
  ssr: false,
  loading: () => null,
});
