"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Wonder Woman prop lives in its own chunk. The server renders nothing. */
export const LazyLasso = dynamic(() => import("./lasso-layer"), {
  ssr: false,
  loading: () => null,
});
