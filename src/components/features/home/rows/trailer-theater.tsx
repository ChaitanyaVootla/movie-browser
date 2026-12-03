"use client";
/* eslint-disable @next/next/no-img-element */

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import Link from "next/link";
import { Volume2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/features/layout/section-heading";
import { TheaterLayout } from "@/components/features/media/theater/theater-layout";
import { THEATER_CAPTION_COPY } from "@/components/features/media/theater/theater-classes";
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
 * Trailers as a small theater (DESIGN.md -> Home page -> Trailers), on the
 * shared `TheaterLayout` (the title page's Videos use the same one): a stage
 * that plays the chosen trailer, the chosen film's details (under the stage on
 * narrower screens, over its lower left from 1280px) and every trailer as a
 * queue beside it. Exactly one YouTube player exists at any time, and none
 * until the stage is on screen.
 *
 * Selection is by click, tap or keyboard only (`trailer-state.ts`); hover never
 * changes what plays. A switch lands visibly: the new still cross-fades in over
 * the old one, the details fade up, and the chosen queue item says "Now playing".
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

  const stage = (
    <>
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
      {/* The chosen film's state on the still; hidden while the player has sound. */}
      <ViewerMarks id={current.id} mediaType="movie" mark={sound ? "none" : "chip"} dim={false} />
      {sound ? (
        <YoutubePreview key={`${current.youtubeKey}-sound`} videoKey={current.youtubeKey} sound />
      ) : (
        showPreview && (
          <YoutubePreview key={current.youtubeKey} videoKey={current.youtubeKey} onShown={onPreviewShown} />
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
          className="absolute right-3 top-3 z-40 size-10 rounded-full"
          onClick={() => setSound(false)}
          aria-label="Close the player"
        >
          <X className="h-4 w-4" />
        </Button>
      ) : (
        // Bottom left on its own scrim under 1280px; from 1280px bottom right,
        // on the caption's scrim and level with the action row.
        <div className="absolute inset-x-0 bottom-0 z-40 flex items-end bg-gradient-to-t from-black/80 to-transparent p-4 pt-16 md:p-5 md:pt-20 xl:left-auto xl:bg-none xl:px-6 xl:pt-0">
          <Button className="h-10" onClick={() => setSound(true)}>
            <Volume2 className="h-4 w-4" />
            Play with sound
          </Button>
        </div>
      )}
    </>
  );

  // The chosen film. Theme colours under the stage; white over it (`xl:`).
  const caption = (
    <div className={THEATER_CAPTION_COPY}>
      <h3>
        <Link
          href={current.href}
          prefetch={false}
          className="pointer-events-auto inline-block transition-opacity hover:opacity-80"
        >
          <TitleLogo
            title={current.title}
            logoPath={current.logoPath}
            size="w500"
            className="max-h-16 max-w-[min(100%,22rem)] md:max-h-20"
            textClassName="line-clamp-2 text-2xl font-bold tracking-tight text-foreground md:text-3xl xl:text-white"
          />
        </Link>
      </h3>
      {current.oneLiner && (
        // The one-liner recipe; over the stage it takes CARD_ONE_LINER_ON_IMAGE's white.
        <p className={cn(CARD_ONE_LINER, "max-w-xl xl:text-white/75")}>{current.oneLiner}</p>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Ratings item={current} />
        <p className="text-xs font-medium text-muted-foreground xl:text-white/70">{metaLine(current)}</p>
        {/* Stateless, so one per surface: theme colours under the stage, white over it. */}
        <span className="xl:hidden">
          <Availability item={current} ssrDay={ssrDay} />
        </span>
        <span className="max-xl:hidden">
          <Availability item={current} ssrDay={ssrDay} onImage />
        </span>
      </div>
      {/* Cast: under the stage on tablets and 1024 to 1279px; over it once the stage is 1120 wide. */}
      <div className="max-md:hidden xl:hidden">
        <CastLine item={current} />
      </div>
      <div className="hidden 2xl:block">
        <CastLine item={current} onImage />
      </div>
      <Actions item={current} />
    </div>
  );

  return (
    <TheaterLayout
      className={pad}
      heading={<SectionHeading>Trailers</SectionHeading>}
      stage={stage}
      stageRef={stageRef}
      caption={caption}
      captionKey={current.youtubeKey}
      captionClassName={cn(switched && SWITCH_DETAILS)}
      // With sound the player's own controls need the whole frame.
      hideOverlayCaption={sound}
      phoneOrder="queue-first"
      queueCount={trailers.length}
      queue={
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
      }
    />
  );
}
