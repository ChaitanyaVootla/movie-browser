import type { CSSProperties } from "react";
import type { BuilderContinuity } from "./prep-builder";
import styles from "./prep.module.css";

/** The film universes as filter pills: one pressed dims everything outside it. */
export function ContinuityPills({
  continuities,
  filter,
  onFilter,
}: {
  continuities: BuilderContinuity[];
  filter: string | null;
  onFilter: (key: string | null) => void;
}) {
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Film universes. Choose one to dim the rest.">
      {continuities.map((continuity) => (
        <li key={continuity.key}>
          <button
            type="button"
            className={styles.legendPill}
            style={{ "--c": continuity.color } as CSSProperties}
            aria-pressed={filter === continuity.key}
            title={continuity.label}
            onClick={() => onFilter(filter === continuity.key ? null : continuity.key)}
          >
            <span className={styles.chipDot} aria-hidden="true" />
            {continuity.short}
          </button>
        </li>
      ))}
    </ul>
  );
}

/**
 * How to read the timeline. "Seen" and "Watching" are added only once the viewer
 * has one of either on the chart (never in the server HTML).
 */
export function LanesKey({
  wordmark,
  seen,
  watching,
}: {
  wordmark: string;
  seen: boolean;
  watching: boolean;
}) {
  return (
    <ul className={styles.legendKey}>
      <li>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <circle className={styles.keyFilm} cx="8" cy="8" r="4.5" />
        </svg>
        Film
      </li>
      <li>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <circle className={styles.keySeries} cx="8" cy="8" r="4" />
        </svg>
        Series
      </li>
      <li>
        <svg viewBox="0 0 28 16" aria-hidden="true">
          <path className={styles.keyArrives} d="M1 8H27" />
        </svg>
        In {wordmark}
      </li>
      <li>
        <svg viewBox="0 0 28 16" aria-hidden="true">
          <path className={styles.keyEnds} d="M1 8H22M22 3V13" />
        </svg>
        Earlier actor
      </li>
      <li>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path className={styles.keyGlyph} d="M8 3L13 8L8 13L3 8Z" />
        </svg>
        Same actor, other role
      </li>
      {seen && (
        <li data-viewer-key="seen">
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <circle className={styles.keySeen} cx="8" cy="8" r="4.5" />
          </svg>
          Seen
        </li>
      )}
      {watching && (
        <li data-viewer-key="watching">
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <circle className={styles.keySeries} cx="8" cy="8" r="3.5" />
            <path className={styles.keyWatching} d="M8 1.5A6.5 6.5 0 0 1 14.5 8" />
          </svg>
          Watching
        </li>
      )}
    </ul>
  );
}
