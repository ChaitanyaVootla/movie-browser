"use client";

import { createContext, useContext, useSyncExternalStore } from "react";

/**
 * "Has the page finished its first load?" for things that should not compete
 * with the LCP image for the connection: the home hero's other slides, and the
 * art of every home section below it.
 *
 * Measured on production, slow 4G + 4x CPU (Dec 3 2026): the hero backdrop was
 * requested at 0.75 s but took 13 s to arrive, because about 2.7 MB of other art
 * downloaded at the same time (lazy images are fetched well ahead of the screen
 * on slow connections). Holding that art until `load` lets the hero finish first.
 *
 * - One listener for the whole page, shared by every caller.
 * - `false` on the server and during hydration (the server snapshot), so the
 *   first client render matches the HTML; then the real value.
 * - True at `load`, or after LOAD_CAP_MS at most, in case one request stalls the
 *   `load` event.
 */
export const LOAD_CAP_MS = 15_000;

let loaded = false;
let armed = false;
let capTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function markLoaded() {
  if (loaded) return;
  loaded = true;
  if (capTimer !== null) clearTimeout(capTimer);
  capTimer = null;
  for (const listener of listeners) listener();
}

/** Attach the one `load` listener and the cap, on first use (not at import). */
function arm() {
  if (armed || loaded || typeof window === "undefined") return;
  armed = true;
  if (document.readyState === "complete") {
    loaded = true;
    return;
  }
  window.addEventListener("load", markLoaded, { once: true });
  capTimer = setTimeout(markLoaded, LOAD_CAP_MS);
}

function subscribe(listener: () => void) {
  arm();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useAfterPageLoad(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => loaded,
    () => false
  );
}

/**
 * Set by a page around art that should wait for `load` (the home page wraps
 * everything below its hero). Off by default, so a component used elsewhere
 * (the diary, title pages) loads its art as soon as the browser wants it.
 */
export const DeferArtContext = createContext(false);

/** True while art inside a `DeferArtContext` should still wait. */
export function useArtDeferred(): boolean {
  const deferInThisTree = useContext(DeferArtContext);
  const pageLoaded = useAfterPageLoad();
  return deferInThisTree && !pageLoaded;
}

/** A 1x1 transparent GIF: an <img> that keeps its alt text and costs no request. */
export const BLANK_IMG =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

/** Test hook: reset the module state between tests. */
export function __resetPageLoadForTests(value: boolean) {
  if (typeof window !== "undefined") window.removeEventListener("load", markLoaded);
  if (capTimer !== null) clearTimeout(capTimer);
  capTimer = null;
  loaded = value;
  armed = false;
}
