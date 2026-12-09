"use client";

import dynamic from "next/dynamic";

/**
 * Client-only, lazily loaded: the cube's shaders, noise and motion live in
 * their own chunk, never in a route's entry JS. The server renders nothing.
 */
export const LazyTesseract = dynamic(() => import("./tesseract-canvas"), {
  ssr: false,
  loading: () => null,
});
