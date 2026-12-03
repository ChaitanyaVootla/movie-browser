import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import type { GuideUniverse } from "@/lib/universes";
import { formatRuntime, tmdbImage } from "@/lib/universes/format";
import { cn } from "@/lib/utils";
import { matchRoles, type HydratedEntry } from "@/server/services/universes/hydrate";
import styles from "./guide.module.css";

const focusRing =
  "rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

const compactMoney = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
});

type Tellings = NonNullable<GuideUniverse["tellings"]>;

/** The same character in each telling: who played them. */
export function RoleFaces({
  entries,
  tellings,
  roles,
}: {
  entries: HydratedEntry[];
  tellings: Tellings;
  roles: NonNullable<GuideUniverse["roles"]>;
}) {
  const rows = matchRoles(entries, tellings, roles).filter(
    (row) => row.faces.filter(Boolean).length >= 2
  );
  if (rows.length === 0) return null;
  const columns = { gridTemplateColumns: `repeat(${tellings.length}, minmax(0, 1fr))` };

  return (
    <section aria-labelledby="faces-of-heading" className="space-y-6">
      <div className="space-y-2">
        <h2 id="faces-of-heading" className={styles.sectionTitle}>
          One role, {tellings.length === 3 ? "three" : tellings.length} faces
        </h2>
        <p className="max-w-2xl text-sm text-white/75 md:text-base">
          The first novel has been filmed {tellings.length === 3 ? "three" : tellings.length} times.
          Here is who played each part.
        </p>
      </div>
      <p className="text-xs font-semibold text-white/70">
        Left to right: {tellings.map((telling) => telling.label).join(", ")}.
      </p>
      {/* One card per role, as many cards a row as fit: three faces of about 6rem
          each. The portraits are TMDB w342, so none is drawn larger than its source
          (they were 680px wide at 2174, one role per full-width row). */}
      <ul className={styles.faceCards}>
        {rows.map((row) => (
          <li key={row.name} className={styles.faceRow}>
            <h3 className={styles.faceName}>{row.name}</h3>
            <ul className="grid gap-2" style={columns}>
              {row.faces.map((face, index) => {
                const portrait = tmdbImage(face?.profilePath ?? null, "w342");
                const telling = tellings[index]?.label ?? "";
                const year = telling.slice(0, 4);
                return (
                  <li key={telling || index}>
                    {face ? (
                      <Link href={face.href} prefetch={false} className={cn(focusRing, "group block")}>
                        <span className={styles.facePortrait}>
                          {portrait && (
                            <Image
                              src={portrait}
                              alt=""
                              fill
                              sizes="8rem"
                              unoptimized
                              className="object-cover"
                            />
                          )}
                          <span className={styles.faceYear}>
                            <span className="sr-only">{telling}: </span>
                            <span aria-hidden="true">{year}</span>
                          </span>
                        </span>
                        <span className="mt-1.5 block text-center text-xs font-semibold leading-tight underline-offset-4 group-hover:underline line-clamp-2">
                          {face.name}
                        </span>
                      </Link>
                    ) : (
                      <span className={cn(styles.facePortrait, styles.faceEmpty)}>
                        <span className="px-1 text-center text-[11px] font-medium leading-tight text-white/45">
                          Not in {year}
                        </span>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** How long each telling takes to cover the same book. */
export function TellingLengths({
  entries,
  tellings,
}: {
  entries: HydratedEntry[];
  tellings: Tellings;
}) {
  const byKey = new Map(entries.map((entry) => [entry.key, entry]));
  const rows = tellings
    .map((telling) => ({
      label: telling.label,
      minutes: telling.entryKeys.reduce((sum, key) => sum + (byKey.get(key)?.runtime ?? 0), 0),
      approx: telling.entryKeys.some((key) => byKey.get(key)?.runtimeIsApprox),
    }))
    .filter((row) => row.minutes > 0);
  if (rows.length < 2) return null;
  const longest = Math.max(...rows.map((row) => row.minutes));
  const shortest = Math.min(...rows.map((row) => row.minutes));

  return (
    <section aria-labelledby="lengths-heading" className="space-y-6">
      <div className="space-y-2">
        <h2 id="lengths-heading" className={styles.sectionTitle}>
          One book, {(longest / shortest).toFixed(1)} times the length
        </h2>
        <p className="max-w-2xl text-sm text-white/75 md:text-base">
          The same novel, told in {formatRuntime(shortest)} and in {formatRuntime(longest)}.
        </p>
      </div>
      <ul className="max-w-4xl space-y-5">
        {rows.map((row) => (
          <li key={row.label} className="space-y-2">
            <p className="flex items-baseline justify-between gap-4">
              <span className="text-sm font-semibold md:text-base">{row.label}</span>
              <span className={cn(styles.meterValue, "tabular-nums")}>
                {row.approx ? "about " : ""}
                {formatRuntime(row.minutes)}
              </span>
            </p>
            <div className={styles.meter}>
              <span
                className={styles.meterFill}
                style={{ "--share": row.minutes / longest } as CSSProperties}
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Which source books have been filmed, and by what. */
export function BooksCovered({
  entries,
  books,
}: {
  entries: HydratedEntry[];
  books: NonNullable<GuideUniverse["books"]>;
}) {
  const byKey = new Map(entries.map((entry) => [entry.key, entry]));
  const filmed = books.filter((book) => book.entryKeys.length > 0).length;

  return (
    <section aria-labelledby="books-heading" className="space-y-6">
      <div className="space-y-2">
        <h2 id="books-heading" className={styles.sectionTitle}>
          {books.length} books, {filmed} filmed
        </h2>
        <p className="max-w-2xl text-sm text-white/75 md:text-base">
          Frank Herbert wrote {books.length} Dune novels. The screen has only reached the first{" "}
          {filmed}.
        </p>
      </div>
      <ol className={styles.books}>
        {books.map((book, index) => (
          <li key={book.title} className={styles.book} data-filmed={book.entryKeys.length > 0}>
            <span className={styles.bookIndex} aria-hidden="true">
              {index + 1}
            </span>
            <div className="min-w-0 space-y-2">
              <h3 className="text-base font-semibold md:text-lg">
                {book.title} <span className="font-normal text-white/55">({book.year})</span>
              </h3>
              {book.entryKeys.length > 0 ? (
                <ul className="flex flex-wrap gap-2">
                  {book.entryKeys.map((key) => {
                    const entry = byKey.get(key);
                    if (!entry) return null;
                    return (
                      <li key={key}>
                        <Link
                          href={entry.href}
                          prefetch={false}
                          className={cn(
                            styles.roadLink,
                            "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                          )}
                        >
                          {entry.displayTitle} ({entry.releaseYear})
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-sm text-white/50">Never filmed</p>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Budget against worldwide gross, for the films that report both. */
export function Money({ entries }: { entries: HydratedEntry[] }) {
  const rows = entries
    .filter(
      (entry): entry is HydratedEntry & { budget: number; revenue: number } =>
        entry.budget !== null && entry.revenue !== null
    )
    .sort((a, b) => a.releaseYear - b.releaseYear);
  if (rows.length < 2) return null;
  const top = Math.max(...rows.flatMap((row) => [row.budget, row.revenue]));

  return (
    <section aria-labelledby="money-heading" className="space-y-6">
      <div className="space-y-2">
        <h2 id="money-heading" className={styles.sectionTitle}>
          What it cost, what it made
        </h2>
        <p className="max-w-2xl text-sm text-white/75 md:text-base">
          Budget against worldwide gross, as reported to TMDB. Not adjusted for inflation.
        </p>
      </div>
      <ul className="max-w-4xl space-y-7">
        {rows.map((row) => (
          <li key={row.key} className="space-y-2">
            <p className="flex items-baseline justify-between gap-4">
              <Link
                href={row.href}
                prefetch={false}
                className={cn(focusRing, "text-sm font-semibold underline-offset-4 hover:underline md:text-base")}
              >
                {row.displayTitle} ({row.releaseYear})
              </Link>
              <span className={cn(styles.meterValue, "tabular-nums")}>
                {(row.revenue / row.budget).toFixed(1)}x
              </span>
            </p>
            <div className={styles.meter}>
              <span
                className={cn(styles.meterFill, styles.meterMuted)}
                style={{ "--share": row.budget / top } as CSSProperties}
              />
            </div>
            <div className={styles.meter}>
              <span
                className={styles.meterFill}
                style={{ "--share": row.revenue / top } as CSSProperties}
              />
            </div>
            <p className="flex justify-between gap-4 text-xs font-medium text-white/60 tabular-nums">
              <span>Budget {compactMoney.format(row.budget)}</span>
              <span>Gross {compactMoney.format(row.revenue)}</span>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
