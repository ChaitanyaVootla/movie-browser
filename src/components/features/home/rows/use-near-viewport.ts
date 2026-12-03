"use client";

import { useEffect, useState, type RefObject } from "react";

/*
 * "Is this element close to the screen yet?" with ONE IntersectionObserver for
 * every caller (a home page has a few dozen action rows). Once true it stays
 * true: the caller mounts something heavy and keeps it.
 */

const ROOT_MARGIN = "600px 800px";
const callbacks = new WeakMap<Element, () => void>();
let shared: IntersectionObserver | null = null;

function observer(): IntersectionObserver | null {
  if (typeof IntersectionObserver === "undefined") return null;
  shared ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        callbacks.get(entry.target)?.();
      }
    },
    { rootMargin: ROOT_MARGIN }
  );
  return shared;
}

export function useNearViewport(ref: RefObject<Element | null>): [boolean, () => void] {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || near) return;
    const io = observer();
    if (!io) {
      // No observer (old browser, tests): behave as if it were near.
      const id = window.setTimeout(() => setNear(true), 0);
      return () => window.clearTimeout(id);
    }
    callbacks.set(el, () => setNear(true));
    io.observe(el);
    return () => {
      io.unobserve(el);
      callbacks.delete(el);
    };
  }, [ref, near]);
  return [near, () => setNear(true)];
}
