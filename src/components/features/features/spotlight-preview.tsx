import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { DeferredImg } from "@/components/features/layout/deferred-img";
import { InlinePendingSpinner } from "@/components/features/layout/nav-pending";
import { DuneSky } from "@/components/features/universe/guide/dune-sky";
import { HoleDrawing } from "@/components/features/universe/science/hole-drawing";
import { LEXEND_EXA_200 } from "@/components/features/universe/science/science-type";
import { FEATURE_PREVIEWS, type FeaturePreviewData } from "@/lib/features/links.generated";
import { SPOTLIGHT_ART } from "@/lib/features/spotlight-art.generated";
import { SPOTLIGHT_PATH } from "@/lib/features/paths";
import type { FeaturePage } from "@/lib/features/registry";
import {
  getUniverse,
  type GuideUniverse,
  type LoreUniverse,
  type PrepUniverse,
  type ScienceUniverse,
} from "@/lib/universes";
import { cn } from "@/lib/utils";
import { artPath, prepKnockout, yearKnockout, type KnockoutSpec } from "./spotlight-art";
import { InlineCountdown } from "./spotlight-countdown";
import { SpotlightItems, spotlightTheme } from "./spotlight-items";
import styles from "./spotlight-preview.module.css";
import {
  CINZEL_DECORATIVE_400,
  GRUPPO_400,
  UNITS_PER_EM,
  layoutWord,
  textWidthEm,
} from "./spotlight-type";

/**
 * Home Spotlight section: at most two panels, each a miniature of a feature
 * page's own hero in that page's visual language, with what is actually on the
 * page (DESIGN.md → Feature pages → Home Spotlight section).
 *
 * A panel is two blocks. The ART is a word cut out of a wall of images (or the
 * page's drawn hero), left-aligned, at ONE height shared by every panel and
 * capped, so a four-digit year and an eight-letter wordmark look like a pair. It
 * is as wide as its own shape makes it, and only scales down when it would be
 * wider than the panel. The BODY follows it: the headline with the action beside
 * it, one line of the page's figures, and a row of the page's top films, series
 * and people that fills the panel's width at every size (spotlight-items.tsx).
 *
 * Server components with NO data fetching. Every image path and figure comes
 * from the generated snapshot (`FEATURE_PREVIEWS`, written by
 * scripts/snapshot-feature-links.ts); the rest is curated text. The wall behind a
 * knockout word is ONE pre-composed same-origin image (`SPOTLIGHT_ART`, see
 * spotlight-art.ts), not a wall of TMDB images. The only client
 * piece is the shared Countdown, which fills in the day count after hydration.
 * No canvas, no WebGL, no scroll effects.
 */

const EMPTY_PREVIEW: FeaturePreviewData = { images: [], figures: [], items: [] };

/**
 * The most cards a panel can show: a full-width panel on /spotlight fits six
 * (13rem cards), two panels side by side three each, a phone two. The row clips the
 * rest, but a clipped `loading="lazy"` image still downloads (measured 3 Dec 2026:
 * all 24 card images of the two home panels loaded, 18 of them hidden, 265 KB), so
 * the panel does not render cards it can never show. The banner keeps all twelve.
 */
export const PANEL_MAX_CARDS = 6;

function longDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00Z`));
}

/* ───────────── Shared parts ───────────── */

interface PanelShellProps {
  feature: FeaturePage;
  /** Extra classes for the link, from the page that places the panel (e.g. `flex-1`). */
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

/** The panel is one link: everything inside it is the target. */
function PanelShell({ feature, className, style, children }: PanelShellProps) {
  return (
    <Link
      href={feature.href}
      prefetch={false}
      data-spotlight-panel={feature.id}
      style={style}
      className={cn(
        styles.panel,
        // Always dark, like the page it previews.
        "dark group rounded-xl text-foreground",
        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none",
        // The page's palette and its display-font variable.
        spotlightTheme(feature),
        className
      )}
    >
      {children}
    </Link>
  );
}

/**
 * The panel's one real heading. The art says what the page is, so the words are
 * for screen readers; the art inside is decorative.
 */
function PanelHeading({ feature, children }: { feature: FeaturePage; children: ReactNode }) {
  return (
    <h3>
      <span className="sr-only">
        {feature.kind}: {feature.title}
      </span>
      {children}
    </h3>
  );
}

/** The line of figures: the number in the page's display face, its label after it. */
function Meta({
  countdown,
  figures,
}: {
  countdown?: { date: string; label: string };
  figures: FeaturePreviewData["figures"];
}) {
  if (!countdown && figures.length === 0) return null;
  return (
    <p className={cn(styles.meta, "text-sm text-white/70")}>
      {countdown && (
        <InlineCountdown
          date={countdown.date}
          label={countdown.label}
          fallback={`${countdown.label} opens ${longDate(countdown.date)}`}
          valueClassName={styles.metaValue}
        />
      )}
      {figures.map((figure) => (
        <span key={figure.label} data-figure="">
          <span className={cn(styles.metaValue, "tabular-nums")}>{figure.value}</span>{" "}
          {figure.label}
        </span>
      ))}
    </p>
  );
}

/** Looks like a button, is part of the panel's link. */
function Action({ children }: { children: ReactNode }) {
  return (
    <span
      className={cn(
        styles.action,
        "inline-flex h-10 shrink-0 items-center gap-2 rounded-md bg-white/15 px-4 text-sm font-medium whitespace-nowrap text-white backdrop-blur-sm transition-colors group-hover:bg-white/25 motion-reduce:transition-none"
      )}
    >
      {children}
      <InlinePendingSpinner />
      <ArrowRight className="h-4 w-4" aria-hidden="true" />
    </span>
  );
}

/**
 * Everything under the art: the headline with the action beside it (under the
 * tiles on a narrow panel), the line of figures, then the page's top items.
 */
function Body({
  headline,
  headlineClass,
  countdown,
  preview,
  action,
}: {
  headline: string;
  headlineClass?: string;
  countdown?: { date: string; label: string };
  preview: FeaturePreviewData;
  action: string;
}) {
  return (
    <div className={styles.body}>
      <p
        className={cn(
          styles.headline,
          "text-base font-semibold tracking-tight md:text-lg",
          headlineClass
        )}
      >
        {headline}
      </p>
      <Meta countdown={countdown} figures={preview.figures} />
      <SpotlightItems items={preview.items.slice(0, PANEL_MAX_CARDS)} variant="panel" />
      <Action>{action}</Action>
    </div>
  );
}

interface KnockoutProps {
  featureId: string;
  /** The word, its plate height and baseline (spotlight-art.ts, shared with the composer). */
  spec: KnockoutSpec;
  /** The wall's colour, which shows until (and if never) the image loads. */
  wallClass: string;
  edgeClass: string;
}

/** The art's own shape (width / height), for the shared art height in the CSS module. */
function artShape(ratio: number): CSSProperties {
  return { "--ratio": ratio.toFixed(4) } as CSSProperties;
}

/**
 * A word cut out of a wall of images. Both SVGs share one viewBox (the word's
 * own width) and one list of glyph positions, so the outline twin sits on the
 * plate at every size. The box is the word's shape at the shared art height, so
 * the wall behind it is exactly as large as the word.
 *
 * The wall is ONE pre-composed image of that same shape (1x and 2x WebP under
 * /images/spotlight/, written by the snapshot script). With no composed image
 * the wall is its solid colour, which the plate still cuts the word out of.
 */
function Knockout({ featureId, spec, wallClass, edgeClass }: KnockoutProps) {
  const { word, height, baseline } = spec;
  const art = SPOTLIGHT_ART[featureId];
  const viewBox = `0 0 ${word.width} ${height}`;
  const text = (
    <text
      x={word.xs.join(" ")}
      y={baseline}
      fontSize={UNITS_PER_EM}
      className={styles.condensedWord}
    >
      {word.chars.join("")}
    </text>
  );
  return (
    <span
      className={cn(styles.art, styles.marquee)}
      style={artShape(word.width / height)}
      aria-hidden="true"
    >
      <span className={cn(styles.wall, wallClass)}>
        {art && (
          // A same-origin static file at its final size: nothing for next/image to do.
          // Deferred on the home page so it does not compete with the hero image.
          <DeferredImg
            src={artPath(featureId, art.key, 1)}
            srcSet={`${artPath(featureId, art.key, 1)} 1x, ${artPath(featureId, art.key, 2)} 2x`}
            width={art.width}
            height={art.height}
            alt=""
            loading="lazy"
            decoding="async"
            className={styles.wallImage}
          />
        )}
      </span>
      {/* Black plate, white word, multiplied onto the wall: white shows the images.
          Stretched to the box (no letterboxing), so the plate reaches every edge. */}
      <svg className={styles.plate} viewBox={viewBox} preserveAspectRatio="none" focusable="false">
        <rect width={word.width} height={height} fill="#000" />
        <g fill="#fff">{text}</g>
      </svg>
      <svg
        className={cn(styles.edge, edgeClass)}
        viewBox={viewBox}
        preserveAspectRatio="none"
        focusable="false"
      >
        {text}
      </svg>
    </span>
  );
}

/* ───────────── Year in review ───────────── */

function YearPanel({
  feature,
  year,
  preview,
  className,
}: {
  feature: FeaturePage;
  className?: string;
  year: number;
  preview: FeaturePreviewData;
}) {
  return (
    <PanelShell feature={feature} className={className}>
      <PanelHeading feature={feature}>
        {/* The numerals, cut out of stills from the year's most popular films. */}
        <Knockout
          featureId={feature.id}
          spec={yearKnockout(year)}
          wallClass={styles.yearWall}
          edgeClass={styles.yearEdge}
        />
      </PanelHeading>
      <Body
        headline="The year in film and TV"
        preview={preview}
        action={`Open the ${year} review`}
      />
    </PanelShell>
  );
}

/* ───────────── Prep page (Avengers: Doomsday) ───────────── */

function PrepPanel({
  feature,
  universe,
  preview,
  className,
}: {
  feature: FeaturePage;
  className?: string;
  universe: PrepUniverse;
  preview: FeaturePreviewData;
}) {
  return (
    <PanelShell feature={feature} className={className}>
      <PanelHeading feature={feature}>
        {/* The wordmark, cut out of the cast's faces under the page's green wash. */}
        <Knockout
          featureId={feature.id}
          spec={prepKnockout(universe.wordmark)}
          wallClass={styles.prepWall}
          edgeClass={styles.prepEdge}
        />
      </PanelHeading>
      <Body
        headline={universe.headline}
        countdown={universe.target}
        preview={preview}
        action="Build your catch-up list"
      />
    </PanelShell>
  );
}

/* ───────────── Guide page (Dune) ───────────── */

function GuidePanel({
  feature,
  universe,
  preview,
  className,
}: {
  feature: FeaturePage;
  className?: string;
  universe: GuideUniverse;
  preview: FeaturePreviewData;
}) {
  const upcoming = universe.upcoming;
  // Wide-set capitals, as on the page (letter-spacing 0.2em).
  const word = layoutWord(universe.name.toUpperCase(), GRUPPO_400, 0.2);
  const capHeight = Math.round(GRUPPO_400.capHeight * UNITS_PER_EM);
  return (
    <PanelShell feature={feature} className={className}>
      <PanelHeading feature={feature}>
        {/* The page's night sky in two layers, with the title buried between them:
            a 2.3:1 strip, the widest that still shows both moons. */}
        <span className={cn(styles.art, styles.duneScene)} style={artShape(2.3)} aria-hidden="true">
          <DuneSky layer="back" />
          <svg
            className={styles.duneWord}
            viewBox={`0 0 ${word.width} ${capHeight}`}
            focusable="false"
          >
            <text x={word.xs.join(" ")} y={capHeight} fontSize={UNITS_PER_EM}>
              {word.chars.join("")}
            </text>
          </svg>
          <DuneSky layer="front" />
        </span>
      </PanelHeading>
      <Body
        headline={universe.headline}
        countdown={upcoming}
        preview={preview}
        action="See the watch order"
      />
    </PanelShell>
  );
}

/* ───────────── Lore page (Middle-earth) ───────────── */

/** The Middle-earth lockup's tracking, in em: the same as the page's title. */
const LORE_TRACKING = 0.1;

function LorePanel({
  feature,
  universe,
  preview,
  className,
}: {
  feature: FeaturePage;
  className?: string;
  universe: LoreUniverse;
  preview: FeaturePreviewData;
}) {
  // "THE ONE RING" on one line, with a ring standing in for the first O.
  const subject = universe.subject.toUpperCase();
  const ringAt = subject.indexOf("O");
  const before = ringAt >= 0 ? subject.slice(0, ringAt) : subject;
  const after = ringAt >= 0 ? subject.slice(ringAt + 1) : "";
  // The line's width in em: its letters at the page's 0.1em tracking, plus the
  // ring (0.76em + 0.05em, and its own tracking).
  const lockupEm =
    textWidthEm(before + after, CINZEL_DECORATIVE_400, LORE_TRACKING) +
    (ringAt >= 0 ? 0.76 + 0.05 + LORE_TRACKING : 0);
  return (
    <PanelShell feature={feature} className={className}>
      <PanelHeading feature={feature}>
        {/* The lockup on the page's glow: a box of the shared art height, as wide as
            the line (set at 0.6 of that height) plus a margin. */}
        <span
          className={cn(styles.art, styles.loreArt)}
          style={
            {
              ...artShape(lockupEm * 0.6 + 0.5),
              "--lockup-em": lockupEm.toFixed(3),
            } as CSSProperties
          }
          aria-hidden="true"
        >
          <span className={styles.loreLockup}>
            {before}
            {ringAt >= 0 && (
              <span className={styles.loreO}>
                {/* The flat CSS band. The WebGL ring stays on the page itself. */}
                <span className={styles.loreBand} />
              </span>
            )}
            {after}
          </span>
        </span>
      </PanelHeading>
      <Body
        headline={universe.tagline}
        headlineClass={styles.loreTagline}
        preview={preview}
        action="Follow the Ring"
      />
    </PanelShell>
  );
}

/* ───────────── Science page (Interstellar) ───────────── */

/** The wordmark's tracking (em), as on the page, and its size as a share of the art height. */
const SCIENCE_TRACKING = 0.32;
const SCIENCE_WORD = 0.2;

function SciencePanel({
  feature,
  universe,
  preview,
  className,
}: {
  feature: FeaturePage;
  className?: string;
  universe: ScienceUniverse;
  preview: FeaturePreviewData;
}) {
  // The still drawing of the hole (no WebGL on a panel), the wordmark across the
  // disk. The strip is as wide as the word at SCIENCE_WORD of its height, plus a margin.
  const word = layoutWord(universe.wordmark, LEXEND_EXA_200, SCIENCE_TRACKING);
  const capHeight = Math.round(LEXEND_EXA_200.capHeight * UNITS_PER_EM);
  // The capitals are SCIENCE_WORD of the art height, so the word is this many heights wide.
  const ratio = (word.width / UNITS_PER_EM) * (SCIENCE_WORD / LEXEND_EXA_200.capHeight) + 0.6;
  return (
    <PanelShell feature={feature} className={className}>
      <PanelHeading feature={feature}>
        <span className={cn(styles.art, styles.scienceScene)} style={artShape(ratio)} aria-hidden="true">
          <HoleDrawing id={`panel-${universe.slug}`} fit="slice" className={styles.scienceDrawing} />
          <svg
            className={styles.scienceWord}
            viewBox={`0 0 ${word.width} ${capHeight}`}
            focusable="false"
          >
            <text x={word.xs.join(" ")} y={capHeight} fontSize={UNITS_PER_EM}>
              {word.chars.join("")}
            </text>
          </svg>
        </span>
      </PanelHeading>
      <Body headline={universe.headline} preview={preview} action="Explore the black hole" />
    </PanelShell>
  );
}

/* ───────────── The section ───────────── */

/** The right miniature for a registry entry, or nothing if it has no preview. */
export function SpotlightPanel({
  feature,
  className,
}: {
  feature: FeaturePage;
  /** Extra classes for the panel's link (the /spotlight grid passes `flex-1`). */
  className?: string;
}) {
  const preview = FEATURE_PREVIEWS[feature.id] ?? EMPTY_PREVIEW;
  if (feature.source.type === "year") {
    return (
      <YearPanel
        feature={feature}
        year={feature.source.year}
        preview={preview}
        className={className}
      />
    );
  }
  const universe = getUniverse(feature.source.slug);
  if (!universe) return null;
  if (universe.template === "prep") {
    return (
      <PrepPanel feature={feature} universe={universe} preview={preview} className={className} />
    );
  }
  if (universe.template === "guide") {
    return (
      <GuidePanel feature={feature} universe={universe} preview={preview} className={className} />
    );
  }
  if (universe.template === "science") {
    return (
      <SciencePanel feature={feature} universe={universe} preview={preview} className={className} />
    );
  }
  return (
    <LorePanel feature={feature} universe={universe} preview={preview} className={className} />
  );
}

/**
 * One full-width section under the home hero. Two panels side by side from `md`
 * (equal heights: the grid stretches them), stacked on phones, and one quiet
 * link to the index. Never more than two.
 */
export function SpotlightSection({ features }: { features: FeaturePage[] }) {
  const shown = features.slice(0, 2);
  if (shown.length === 0) return null;
  return (
    <section aria-labelledby="home-spotlight-heading" data-testid="home-spotlight">
      <h2 id="home-spotlight-heading" className="sr-only">
        Spotlight
      </h2>
      <div className={cn("grid gap-4", shown.length > 1 && "md:grid-cols-2")}>
        {shown.map((feature) => (
          <SpotlightPanel key={feature.id} feature={feature} />
        ))}
      </div>
      <p className="mt-3">
        <Link
          href={SPOTLIGHT_PATH}
          prefetch={false}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-sm text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          More in Spotlight
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </p>
    </section>
  );
}
