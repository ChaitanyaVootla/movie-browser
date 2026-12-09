"use client";

import dynamic from "next/dynamic";

/**
 * Client-only, lazily loaded: the Snitch's flight, sprites and drawing live in
 * their own chunk, never in a route's entry JS. The server renders nothing.
 */
export const LazyGoldenSnitch = dynamic(() => import("./golden-snitch-canvas"), {
  ssr: false,
  loading: () => null,
});
