"use client";

import { useSyncExternalStore } from "react";

const DAY_MS = 86_400_000;

function subscribe(): () => void {
  return () => {};
}

interface InlineCountdownProps {
  /** ISO date, e.g. 2026-12-18. */
  date: string;
  label: string;
  /** Server-rendered sentence; also what crawlers and no-JS readers get. */
  fallback: string;
  /** Class for the number, so it matches the figures beside it. */
  valueClassName?: string;
}

/**
 * Days until a release, as one phrase in the panel's line of figures. The server
 * (and first client) render is the plain date sentence, so the cached home page
 * never carries a number that goes stale. Same rule as the pages' own Countdown;
 * a separate component so the home page does not load a guide page's stylesheet.
 */
export function InlineCountdown({ date, label, fallback, valueClassName }: InlineCountdownProps) {
  const days = useSyncExternalStore(
    subscribe,
    () => Math.ceil((Date.parse(`${date}T00:00:00`) - Date.now()) / DAY_MS),
    () => null
  );

  if (days === null || days > 365) return <span>{fallback}</span>;
  if (days <= 0) return <span>{label} is out now</span>;
  return (
    <span>
      <span className={valueClassName}>{days}</span> {days === 1 ? "day" : "days"} until {label}
    </span>
  );
}
