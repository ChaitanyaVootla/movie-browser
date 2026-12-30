"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Thor: Ragnarok prop lives in its own chunk. The server renders nothing. */
export const LazyMjolnirShards = dynamic(() => import("./mjolnir-shards-layer"), {
  ssr: false,
  loading: () => null,
});
