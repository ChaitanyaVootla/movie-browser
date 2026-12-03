"use client";
/* eslint-disable @next/next/no-img-element */

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import Link from "next/link";
import { Volume2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/features/layout/section-heading";
import { CARD_ONE_LINER } from "@/lib/design";
import { cn } from "@/lib/utils";
import { BLANK_IMG, useArtDeferred } from "@/hooks/use-after-page-load";
import type { HomeTrailer } from "./types";
import { tmdbImg } from "./shared";
import { Actions, Availability, CastLine, Ratings, metaLine } from "./rich-cards";
import { YoutubePreview, prefersReducedMotion } from "./trailer-bits";
import { ViewerMarks } from "@/components/features/media/viewer-marks";
import { TitleLogo } from "./cards";
import { TrailerQueue, type StageStatus } from "./trailer-queue";
import { initialTheater, theaterReducer } from "./trailer-state";

/** The muted preview starts after this long on screen (the stage at 60% visible). */
const PREVIEW_DWELL_MS = 800;

/** Fades for a switch the viewer made (tw-animate-css); none for reduced motion. */
const SWITCH_STILL = "animate-in fade-in duration-300 motion-reduce:animate-none";
const SWITCH_DETAILS =
  "animate-in fade-in slide-in-from-bottom-1 duration-200 motion-reduce:animate-none";

function stillSrc(t: HomeTrailer): string {
  return tmdbImg(t.backdropPath, "w1280") || `https://i.ytimg.com/vi/${t.youtubeKey}/hqdefault.jpg`;
}

/**
 * Trailers as a small theater (DESIGN.md -> Home page -> Trailers): a stage that
 * plays the chosen trailer, the chosen film's details beside it, and the other
 * trailers as a queue. Exactly one YouTube player exists at any time, and none
 * until the stage is on screen.
 *
 * Selection is by click, tap or keyboard only (`trailer-state.ts`); hover never
 * changes what plays. A switch lands visibly: the new still cross-fades in over
 * the old one, the details fade up, and the chosen queue item says "Now playing".
 *
 * Layout: phones and tablets stack stage, queue strip, details. From 1024px the
 * stage (640px at most) sits beside the details and the queue runs under both as
 * a strip of rows. From 1600px the stage reaches 800×450 and the queue becomes an
 * "up next" column on the right, exactly the stage's height.
 */
export function TrailerTheater({
  trailers,
  ssrDay,
  pad = "",
}: {
  trailers: HomeTrailer[];
  /** The server's render day, for release wording (see `useToday`). */
  ssrDay: string;
  pad?: string;
}) {
  const stageDeferred = useArtDeferred();
  const reducer = useMemo(() => theaterReducer(trailers.length), [trailers.length]);
  const [state, dispatch] = useReducer(reducer, undefined, initialTheater);
  const [inView, setInView] = useState(false);
  /** The trailer whose muted preview may play (set after a short dwell). */
  const [previewKey, setPreviewKey] = useState<string | null>(null);
  /** The trailer whose muted preview is visible (after the reveal delay). */
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  /** The still being cross-faded away after a switch. */
  const [leaving, setLeaving] = useState<string | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const current = trailers[state.selected] ?? trailers[0];
  const { sound } = state;
  const switched = state.switches > 0;

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
      threshold: 0.6,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!inView || !current || sound || prefersReducedMotion()) return;
    const id = window.setTimeout(() => setPreviewKey(current.youtubeKey), PREVIEW_DWELL_MS);
    return () => window.clearTimeout(id);
  }, [inView, current, sound]);

  const onPreviewShown = useCallback(() => {
    if (current) setRevealedKey(current.youtubeKey);
  }, [current]);

  if (!current) return null;

  /** After a switch, bring the stage into view if it is partly off screen (phones). */
  const bringStageIntoView = () => {
    const el = stageRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const top = window.matchMedia("(min-width: 768px)").matches ? 64 : 0;
    if (r.top >= top && r.bottom <= window.innerHeight) return;
    el.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "nearest" });
  };

  const select = (i: number) => {
    if (i === state.selected) {
      dispatch({ type: "focus", index: i });
      return;
    }
    setLeaving(stillSrc(current));
    setPreviewKey(null);
    setRevealedKey(null);
    dispatch({ type: "select", index: i });
    bringStageIntoView();
  };

  const setSound = (on: boolean) => {
    setRevealedKey(null);
    dispatch({ type: "sound", on });
  };

  const showPreview = !sound && inView && previewKey === current.youtubeKey;
  const status: StageStatus = sound
    ? "sound"
    : showPreview && revealedKey === current.youtubeKey
      ? "preview"
      : "still";

  return (
    <section className={cn("space-y-4", pad)}>
      <SectionHeading>Trailers</SectionHeading>

      <div
        className={cn(
          "grid grid-cols-[minmax(0,1fr)] gap-4 [grid-template-areas:'stage'_'queue'_'details']",
          "lg:grid-cols-[minmax(0,640px)_minmax(320px,1fr)] lg:gap-x-8 lg:gap-y-4 lg:[grid-template-areas:'stage_details'_'queue_queue']",
          "min-[100rem]:grid-cols-[minmax(0,800px)_minmax(320px,1fr)_340px] min-[100rem]:[grid-template-areas:'stage_details_queue']",
          "min-[112.5rem]:grid-cols-[minmax(0,800px)_minmax(320px,1fr)_440px]"
        )}
      >
        <div
          ref={stageRef}
          className="relative aspect-video scroll-mb-20 scroll-mt-4 self-start overflow-hidden rounded-xl bg-muted [grid-area:stage] md:scroll-mb-4 md:scroll-mt-20"
        >
          {/* The chosen film's state on the still; hidden while the player has sound. */}
          {leaving && (
            <img
              loading="lazy"
              decoding="async"
              src={leaving}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}
          <img
            key={current.youtubeKey}
            loading="lazy"
            decoding="async"
            // Held until the page has loaded on the home page (DeferArtUntilLoad).
            src={stageDeferred ? BLANK_IMG : stillSrc(current)}
            alt=""
            onAnimationEnd={() => setLeaving(null)}
            className={cn("absolute inset-0 h-full w-full object-cover", switched && SWITCH_STILL)}
          />
          <ViewerMarks
            id={current.id}
            mediaType="movie"
            mark={sound ? "none" : "chip"}
            dim={false}
          />
          {sound ? (
            <YoutubePreview
              key={`${current.youtubeKey}-sound`}
              videoKey={current.youtubeKey}
              sound
            />
          ) : (
            showPreview && (
              <YoutubePreview
                key={current.youtubeKey}
                videoKey={current.youtubeKey}
                onShown={onPreviewShown}
              />
            )
          )}

          {/* Says what a switch changed, for screen readers (only after one). */}
          <p className="sr-only" aria-live="polite">
            {switched ? `${current.title}, ${current.trailerType || "trailer"}` : ""}
          </p>

          {sound ? (
            <Button
              variant="secondary"
              size="icon"
              className="absolute right-3 top-3 z-30 size-10 rounded-full"
              onClick={() => setSound(false)}
              aria-label="Close the player"
            >
              <X className="h-4 w-4" />
            </Button>
          ) : (
            <div className="absolute inset-x-0 bottom-0 z-30 flex items-end bg-gradient-to-t from-black/80 to-transparent p-4 pt-16 md:p-5 md:pt-20">
              <Button className="h-10" onClick={() => setSound(true)}>
                <Volume2 className="h-4 w-4" />
                Play with sound
              </Button>
            </div>
          )}
        </div>

        {/* The chosen film. Re-keyed on a switch so it fades up with the new title. */}
        <div
          key={current.youtubeKey}
          className={cn(
            "flex min-w-0 flex-col gap-3 [grid-area:details] lg:self-stretch",
            switched && SWITCH_DETAILS
          )}
        >
          <h3>
            <Link
              href={current.href}
              prefetch={false}
              className="inline-block transition-opacity hover:opacity-80"
            >
              <TitleLogo
                title={current.title}
                logoPath={current.logoPath}
                size="w500"
                className="max-h-16 max-w-[min(100%,22rem)] md:max-h-20"
                textClassName="line-clamp-2 text-2xl font-bold tracking-tight text-foreground md:text-3xl"
              />
            </Link>
          </h3>
          {current.oneLiner && <p className={cn(CARD_ONE_LINER, "max-w-xl")}>{current.oneLiner}</p>}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Ratings item={current} />
            <p className="text-xs font-medium text-muted-foreground">{metaLine(current)}</p>
            <Availability item={current} ssrDay={ssrDay} />
          </div>
          <div className="max-md:hidden">
            <CastLine item={current} />
          </div>
          {/* Pinned to the bottom beside the stage, so it lines up with the stage's foot. */}
          <Actions item={current} className="lg:mt-auto" />
        </div>

        {/* The trailers to choose from. */}
        {/* From 1600px a boxed "up next" panel the stage's height, like a playlist beside a player. */}
        <div className="relative min-w-0 [grid-area:queue] min-[100rem]:overflow-hidden min-[100rem]:rounded-xl min-[100rem]:border min-[100rem]:bg-card">
          <TrailerQueue
            trailers={trailers}
            selected={state.selected}
            focused={state.focused}
            status={status}
            ssrDay={ssrDay}
            onSelect={select}
            onFocusIndex={(i) => dispatch({ type: "focus", index: i })}
            onMove={(to) => dispatch({ type: "move", to })}
          />
        </div>
      </div>
    </section>
  );
}
