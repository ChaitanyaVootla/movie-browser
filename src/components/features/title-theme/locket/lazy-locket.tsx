"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Deathly Hallows: Part 1 prop lives in its own chunk. The server renders nothing. */
export const LazyLocket = dynamic(() => import("./locket-layer"), {
  ssr: false,
  loading: () => null,
});
