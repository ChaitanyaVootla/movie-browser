"use client";

import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";
import styles from "./guide.module.css";

const DAY_MS = 86_400_000;

function subscribe(): () => void {
  return () => {};
}

interface CountdownProps {
  /** ISO date, e.g. 2026-12-18. */
  date: string;
  label: string;
  /** Server-rendered sentence; also what crawlers and no-JS readers get. */
  fallback: string;
}

/**
 * Days until a release. The server (and first client) render is the plain
 * date sentence, so the cached HTML never carries a number that goes stale.
 */
export function Countdown({ date, label, fallback }: CountdownProps) {
  const days = useSyncExternalStore(
    subscribe,
    () => Math.ceil((Date.parse(`${date}T00:00:00`) - Date.now()) / DAY_MS),
    () => null
  );

  const base = cn(
    styles.countdown,
    "inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-medium"
  );

  if (days === null || days > 365) return <p className={base}>{fallback}</p>;
  if (days <= 0) return <p className={base}>{label} is out now</p>;

  return (
    <p className={base}>
      <span className={cn(styles.countdownNumber, "text-2xl leading-none tabular-nums")}>{days}</span>
      {days === 1 ? "day" : "days"} until {label}
    </p>
  );
}
