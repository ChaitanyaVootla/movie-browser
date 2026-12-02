"use client";

import Link from "next/link";
import { m } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { InlinePendingSpinner } from "@/components/features/layout/nav-pending";
import { heroItemVariants } from "@/components/features/media/hero-content";
import { TMDB_IMAGE_BASE } from "@/lib/constants";
import type { FeatureCardData } from "@/lib/features/registry";
import { cn } from "@/lib/utils";

/**
 * A feature page as a slide in the home hero carousel (DESIGN.md → Feature
 * pages → Hero slide). Two pieces, matching the carousel's two layers: the
 * backdrop and the content block. The data is the slim `FeatureCardData`
 * (type-only import: the registry itself stays on the server).
 */

/**
 * Same box, image placement and gradients as `MediaBackdrop` with
 * `overlay="light"`, for an exact TMDB backdrop path instead of a title id.
 * A plain <img>: the TMDB fallback script reroutes it on networks that block
 * image.tmdb.org, so no error state is kept here.
 */
export function FeatureHeroBackdrop({
  feature,
  className,
}: {
  feature: Pick<FeatureCardData, "backdropPath" | "artFrom">;
  className?: string;
}) {
  const src = feature.backdropPath ? `${TMDB_IMAGE_BASE}/w1280${feature.backdropPath}` : null;
  const alt = `Still from ${feature.artFrom}`;

  return (
    <div
      data-hero-root
      className={cn(
        "relative flex w-full flex-col overflow-hidden bg-hero-base md:block md:h-full",
        className
      )}
    >
      {src ? (
        <>
          {/* Mobile: 16:9 image, content sits below it */}
          <div className="relative aspect-video w-full flex-shrink-0 md:hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={alt} className="h-full w-full object-cover object-[center_20%]" />
            <div className="hero-top-scrim" />
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-28"
              style={{
                background: `linear-gradient(to top,
                  rgb(var(--hero-base-rgb)) 0%,
                  rgb(var(--hero-base-rgb) / 0.95) 20%,
                  rgb(var(--hero-base-rgb) / 0.7) 45%,
                  rgb(var(--hero-base-rgb) / 0.3) 70%,
                  transparent 100%)`,
              }}
            />
          </div>

          {/* Desktop: image fills the height, aligned right, left edge fades into the base */}
          <div className="absolute inset-0 hidden justify-end md:flex">
            <div className="relative h-full">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={alt} className="h-full w-auto max-w-none" />
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background: `linear-gradient(to right,
                    rgb(var(--hero-base-rgb)) 0%,
                    rgb(var(--hero-base-rgb) / 0.9) 3%,
                    rgb(var(--hero-base-rgb) / 0.7) 8%,
                    rgb(var(--hero-base-rgb) / 0.4) 15%,
                    rgb(var(--hero-base-rgb) / 0.15) 25%,
                    transparent 35%)`,
                }}
              />
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="relative aspect-video w-full flex-shrink-0 bg-linear-to-b from-muted to-background md:hidden" />
          <div className="absolute inset-0 hidden bg-linear-to-b from-muted to-background md:block" />
        </>
      )}

      {/* Desktop: navbar and bottom-edge readability, as on title slides */}
      <div className="absolute inset-x-0 top-0 hidden h-16 bg-linear-to-b from-hero-base/25 to-transparent md:block" />
      <div className="absolute inset-x-0 bottom-0 hidden h-[8%] bg-linear-to-t from-background/70 via-background/5 to-transparent md:block" />
    </div>
  );
}

/**
 * The content block: kind, title, blurb and one link. Colors are white on
 * purpose: the hero base is dark in every theme (content over imagery).
 * The parent slide wrapper drives the hidden/visible variants.
 */
export function FeatureHeroContent({
  feature,
  active,
}: {
  feature: FeatureCardData;
  /** False while another slide is showing: the link leaves the tab order. */
  active: boolean;
}) {
  return (
    <div className="w-full md:hero-content-width">
      <div className="flex flex-col items-center gap-2 text-center md:items-start md:gap-3 md:text-left">
        <m.p
          variants={heroItemVariants}
          className="text-xs font-semibold uppercase tracking-wider text-white/70"
        >
          {feature.kind}
        </m.p>
        <m.h2
          variants={heroItemVariants}
          className="line-clamp-2 text-3xl font-bold tracking-tight text-white drop-shadow-lg sm:text-4xl lg:text-5xl"
        >
          {feature.title}
        </m.h2>
        <m.p
          variants={heroItemVariants}
          className="line-clamp-2 max-w-xl text-sm leading-relaxed text-white/90"
        >
          {feature.blurb}
        </m.p>
        <m.div variants={heroItemVariants} className="mt-1 md:mt-2">
          <Link
            href={feature.href}
            prefetch={false}
            tabIndex={active ? undefined : -1}
            className="inline-flex h-10 items-center gap-2 rounded-md bg-white/15 px-4 text-sm font-medium text-white backdrop-blur-sm transition-colors hover:bg-white/25"
          >
            {feature.cta}
            <InlinePendingSpinner />
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </m.div>
      </div>
    </div>
  );
}
