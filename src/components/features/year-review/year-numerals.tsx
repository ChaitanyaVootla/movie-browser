import Image from "next/image";
import { tmdbImage } from "@/lib/universes/format";
import styles from "./year.module.css";

/**
 * The year's numerals, cut out of a wall of stills (the knockout marquee of
 * year.module.css). Shared by the year hub and the country and language pages;
 * each wraps it in its own h1. The stills are `priority`: they are the hero.
 */
export function YearNumerals({ year, stills }: { year: number; stills: readonly string[] }) {
  return (
    <span className={styles.marquee}>
      <span className={styles.wall} aria-hidden="true">
        {stills.map((path) => (
          <span key={path} className={styles.wallPoster}>
            <Image
              src={`${tmdbImage(path, "w780")}`}
              alt=""
              fill
              priority
              sizes="24vw"
              unoptimized
              className="object-cover"
            />
          </span>
        ))}
      </span>
      <span className={styles.numerals}>{year}</span>
      {/* Outline twin, drawn from an attribute so the h1 text is not doubled. */}
      <span className={styles.numeralsEdge} aria-hidden="true" data-text={year} />
    </span>
  );
}
