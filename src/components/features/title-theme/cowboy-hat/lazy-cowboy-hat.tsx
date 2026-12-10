"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Toy Story prop lives in its own chunk. The server renders nothing. */
export const LazyCowboyHat = dynamic(() => import("./cowboy-hat-layer"), {
  ssr: false,
  loading: () => null,
});
