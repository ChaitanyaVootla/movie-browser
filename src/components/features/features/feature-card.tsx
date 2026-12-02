import Link from "next/link";
import { CardPendingOverlay } from "@/components/features/layout/nav-pending";
import { TMDB_IMAGE_BASE } from "@/lib/constants";
import type { FeatureCardData } from "@/lib/features/registry";
import { cn } from "@/lib/utils";

/**
 * Cards for the feature pages on /spotlight (DESIGN.md → Feature pages → Cards).
 * Server components: the only client piece is the navigation-pending overlay.
 *
 * Artwork is a plain <img> on purpose. TMDB images are blocked on some
 * networks, and the site's fallback script (src/lib/tmdb-img) can only reroute
 * an <img> src, never a CSS background.
 */

type ArtSize = "w300" | "w1280";

export function featureArtUrl(backdropPath: string, size: ArtSize): string {
  return `${TMDB_IMAGE_BASE}/${size}${backdropPath}`;
}

interface FeatureArtProps {
  feature: Pick<FeatureCardData, "backdropPath" | "artFrom" | "kind">;
  size: ArtSize;
  /** Show the kind as a chip over the art. */
  kindChip?: boolean;
  className?: string;
}

/** 16:9 artwork with the pending overlay. Must sit inside the card's <Link>. */
export function FeatureArt({ feature, size, kindChip = true, className }: FeatureArtProps) {
  return (
    <div className={cn("relative aspect-video overflow-hidden bg-muted", className)}>
      {feature.backdropPath && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={featureArtUrl(feature.backdropPath, size)}
          alt={`Still from ${feature.artFrom}`}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
      )}
      {kindChip && (
        // Over imagery: hardcoded black/white is the documented exception.
        <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white">
          {feature.kind}
        </span>
      )}
      <CardPendingOverlay />
      {/* Keyboard focus ring, inset on the art so nothing around the card can clip it. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-30 rounded-[inherit] ring-inset ring-ring group-focus-visible:ring-2"
      />
    </div>
  );
}

interface FeatureCardProps {
  feature: FeatureCardData;
  /** Deeper pages listed as chips under the blurb (the year lenses). */
  subpages?: { href: string; title: string }[];
  className?: string;
}

/** The large card on /spotlight: art, kind, title, blurb, optional subpage chips. */
export function FeatureCard({ feature, subpages = [], className }: FeatureCardProps) {
  return (
    <article className={cn("overflow-hidden rounded-xl border bg-card", className)}>
      <Link href={feature.href} prefetch={false} className="group block focus-visible:outline-none">
        <FeatureArt feature={feature} size="w1280" />
        <div className="space-y-1.5 p-4">
          <h3 className="text-lg font-semibold group-hover:underline group-hover:underline-offset-4">
            {feature.title}
          </h3>
          <p className="line-clamp-2 text-sm text-muted-foreground">{feature.blurb}</p>
        </div>
      </Link>
      {subpages.length > 0 && (
        <ul className="flex flex-wrap gap-2 px-4 pb-4">
          {subpages.map((page) => (
            <li key={page.href}>
              <Link
                href={page.href}
                prefetch={false}
                className="inline-flex min-h-10 items-center rounded-full bg-muted px-3 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground md:min-h-8"
              >
                {page.title}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
