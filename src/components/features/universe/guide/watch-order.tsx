"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { cn } from "@/lib/utils";
import { SeenCount, SeenTag, TitleArtMark } from "../../spotlight/viewer-state";
import styles from "./guide.module.css";

export interface OrderEntry {
  key: string;
  href: string;
  title: string;
  kind: string;
  releaseYear: number;
  storyDate: string;
  storyOrder: number;
  essential: boolean;
  continuity: string;
  runtimeLabel: string;
  score: number | null;
  posterUrl: string | null;
  note: string;
}

type OrderKey = "release" | "story" | "essentials";

const ORDERS: { key: OrderKey; label: string; hint: string }[] = [
  { key: "release", label: "Release order", hint: "The order they came out." },
  { key: "story", label: "Story order", hint: "The order events happen in the story." },
  { key: "essentials", label: "Essentials only", hint: "The main story and nothing else." },
];

function arrange(entries: OrderEntry[], order: OrderKey): OrderEntry[] {
  const byRelease = (a: OrderEntry, b: OrderEntry) =>
    a.releaseYear - b.releaseYear || a.storyOrder - b.storyOrder;
  if (order === "story") return [...entries].sort((a, b) => a.storyOrder - b.storyOrder);
  if (order === "essentials") return entries.filter((e) => e.essential).sort(byRelease);
  return [...entries].sort(byRelease);
}

export function WatchOrder({ entries }: { entries: OrderEntry[] }) {
  const [order, setOrder] = useState<OrderKey>("release");
  const rows = useMemo(() => arrange(entries, order), [entries, order]);
  const active = ORDERS.find((o) => o.key === order) ?? ORDERS[0];
  const hrefs = useMemo(() => rows.map((row) => row.href), [rows]);

  function choose(next: OrderKey) {
    if (next === order) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Each row carries its own view-transition-name, so the browser morphs every
    // row from its old slot to its new one. No support → a plain state change.
    if (!reduced && "startViewTransition" in document) {
      document.startViewTransition(() => {
        flushSync(() => setOrder(next));
      });
    } else {
      setOrder(next);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="radiogroup"
          aria-label="Watch order"
          className="inline-flex w-full rounded-full bg-muted p-1 sm:w-auto"
        >
          {ORDERS.map((option) => (
            <button
              key={option.key}
              type="button"
              role="radio"
              aria-checked={order === option.key}
              onClick={() => choose(option.key)}
              className={cn(
                "min-h-10 flex-1 rounded-full px-3 text-xs font-semibold transition-colors sm:flex-none sm:px-4 sm:text-sm",
                "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                order === option.key
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
        <p className="text-xs font-medium text-muted-foreground" aria-live="polite">
          {active.hint} {rows.length} {rows.length === 1 ? "title" : "titles"}.{" "}
          <SeenCount hrefs={hrefs} />
        </p>
      </div>

      <ol className={styles.orderList}>
        {rows.map((entry, index) => (
          <li
            key={entry.key}
            className={styles.orderRow}
            style={{ viewTransitionName: `order-${entry.key}` }}
          >
            <span className={styles.orderIndex} aria-hidden="true">
              {index + 1}
            </span>
            <Link
              href={entry.href}
              prefetch={false}
              tabIndex={-1}
              aria-hidden="true"
              className={cn(styles.poster, "block rounded-lg")}
            >
              {entry.posterUrl && (
                <Image
                  src={entry.posterUrl}
                  alt=""
                  fill
                  sizes="72px"
                  unoptimized
                  className="object-cover"
                />
              )}
              <TitleArtMark href={entry.href} variant="thumb" />
            </Link>
            <div className="min-w-0 space-y-1">
              <h3 className="text-base font-semibold leading-snug md:text-lg">
                <Link
                  href={entry.href}
                  prefetch={false}
                  className="rounded-sm underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {entry.title}
                </Link>{" "}
                <span className="font-normal text-muted-foreground">({entry.releaseYear})</span>
              </h3>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-muted-foreground">
                <span>{entry.kind}</span>
                <span>{entry.storyDate}</span>
                <span>{entry.continuity}</span>
                {entry.essential && (
                  <span className={cn(styles.essential, "rounded-full px-2 py-0.5")}>
                    Essential
                  </span>
                )}
                <SeenTag href={entry.href} />
              </p>
              <p className="max-w-prose text-sm leading-relaxed text-foreground/80">{entry.note}</p>
              <p className="flex gap-4 pt-1 text-xs font-medium text-muted-foreground md:hidden">
                <span className="tabular-nums">{entry.runtimeLabel}</span>
                {entry.score !== null && (
                  <span className="tabular-nums">TMDB {entry.score.toFixed(1)}</span>
                )}
              </p>
            </div>
            <div className="hidden text-right md:block">
              <p className="text-sm font-semibold tabular-nums">{entry.runtimeLabel}</p>
              <p className="text-xs font-medium text-muted-foreground tabular-nums">
                {entry.score !== null ? `TMDB ${entry.score.toFixed(1)}` : "Not rated yet"}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
