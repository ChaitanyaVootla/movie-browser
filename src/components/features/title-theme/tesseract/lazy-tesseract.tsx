"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: its shaders and motion live in their own chunk, never in a route's entry JS. */
export const LazyTesseract = dynamic(() => import("./tesseract-layer"), { ssr: false, loading: () => null });
