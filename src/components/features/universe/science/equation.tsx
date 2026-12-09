import type { ReactNode } from "react";
import styles from "./science.module.css";

/**
 * An equation as text: `x_y` becomes an italic x with subscript y, and a lone
 * letter is set italic as a variable. Everything else (digits, operators,
 * symbols) stays upright. Set in STIX Two Text.
 */

const TOKEN = /([A-Za-z]+_[A-Za-z]+|\b[A-Za-z]\b)/g;
/** In running prose a lone letter is a word ("a"), so only x_y is converted. */
const SUBSCRIPT_ONLY = /([A-Za-z]+_[A-Za-z]+)/g;

function parts(text: string, pattern: RegExp): ReactNode[] {
  return text.split(pattern).map((part, index) => {
    if (index % 2 === 0) return part;
    const [base, sub] = part.split("_");
    if (sub !== undefined) {
      return (
        <span key={index}>
          <i>{base}</i>
          <sub>{sub}</sub>
        </span>
      );
    }
    return <i key={index}>{part}</i>;
  });
}

export function Equation({ text, caption }: { text: string; caption: string }) {
  return (
    <figure className={styles.equation}>
      <p className={styles.equationText}>{parts(text, TOKEN)}</p>
      {/* The symbols' meaning sits behind a disclosure: it keeps the step's card short
          enough on a phone for the hole to stay in view above it. In the HTML either way. */}
      <figcaption className="text-xs leading-relaxed text-muted-foreground">
        <details className={styles.equationNote}>
          <summary>What the symbols mean</summary>
          <span className="mt-1 block">{parts(caption, SUBSCRIPT_ONLY)}</span>
        </details>
      </figcaption>
    </figure>
  );
}
