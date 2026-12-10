"use client";
/* eslint-disable @next/next/no-img-element -- TMDB art, pre-sized by URL */

import { forwardRef, useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { previewSize, shotUrl } from "./img";
import type { Shot, ShotKind } from "./types";
import styles from "./gallery.module.css";

/** A round icon button over imagery (white over a dark scrim is the one allowed hardcoded colour). */
export const ViewerButton = forwardRef<
  HTMLButtonElement,
  {
    label: string;
    shortcut?: string;
    onClick: () => void;
    children: ReactNode;
    active?: boolean;
    className?: string;
  }
>(function ViewerButton({ label, shortcut, onClick, children, active, className }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={shortcut ? `${label} (${shortcut})` : label}
      className={cn(
        "grid size-10 shrink-0 place-items-center rounded-full text-white/85 transition-colors",
        "hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-white",
        active && "bg-white/20 text-white",
        className
      )}
    >
      {children}
    </button>
  );
});

/**
 * A logo sits inside its plate with room around it. Inset, not padding: a
 * percentage padding is measured from the WIDTH, which left a 6:1 logo no height.
 */
const LOGO_INSET = "inset-x-[10%] inset-y-[18%] !h-[64%] !w-[80%]";

/** One image on the stage: the small cached size at once, the original over it once decoded. */
export const StageShot = forwardRef<
  HTMLDivElement,
  {
    shot: Shot;
    box: { w: number; h: number };
    alt: string;
    zoom: { scale: number; ox: number; oy: number } | null;
    plate: "dark" | "light";
  }
>(function StageShot({ shot, box, alt, zoom, plate }, ref) {
  const [hiLoaded, setHiLoaded] = useState(false);
  const isLogo = shot.kind === "logo";
  return (
    <div
      ref={ref}
      className={cn(
        "relative transition-transform duration-300 ease-out will-change-transform",
        !zoom && "overflow-hidden rounded-md",
        isLogo && plate === "light" && cn(styles.checker, "rounded-xl"),
        isLogo && plate === "dark" && "rounded-xl bg-white/5"
      )}
      style={{
        width: box.w,
        height: box.h,
        transform: zoom ? `scale(${zoom.scale})` : undefined,
        transformOrigin: zoom ? `${zoom.ox}% ${zoom.oy}%` : undefined,
        transitionDuration: zoom ? "120ms" : undefined,
      }}
    >
      <img
        data-stage-preview
        src={shotUrl(shot, previewSize(shot))}
        alt=""
        aria-hidden
        draggable={false}
        className={cn("absolute size-full select-none object-contain", isLogo ? LOGO_INSET : "inset-0")}
      />
      <img
        src={shotUrl(shot, "original")}
        alt={alt}
        draggable={false}
        decoding="async"
        onLoad={() => setHiLoaded(true)}
        className={cn(
          "absolute size-full select-none object-contain transition-opacity duration-500",
          isLogo ? LOGO_INSET : "inset-0",
          hiLoaded ? "opacity-100" : "opacity-0"
        )}
      />
    </div>
  );
});

/**
 * The ambilight behind the stage: the current image, blurred. A new one fades in
 * OVER the last one, which stays until the fade ends, so the background never
 * drops to black between images.
 */
export function Ambient({ src }: { src: string | null }) {
  const [layers, setLayers] = useState<{ src: string; id: number }[]>(() => (src ? [{ src, id: 0 }] : []));
  const top = layers[layers.length - 1];
  // Derived during render (not in an effect): a new src joins on top at once.
  if ((src ?? null) !== (top?.src ?? null)) {
    setLayers(src ? [...layers.slice(-1), { src, id: (top?.id ?? 0) + 1 }] : []);
  }
  return (
    <>
      {layers.map((l, i) => (
        <img
          key={l.id}
          src={l.src}
          alt=""
          onAnimationEnd={i === layers.length - 1 ? () => setLayers((all) => all.slice(-1)) : undefined}
          // Every layer keeps the class: the fill holds a finished fade, and the key never replays it.
          className={cn("absolute inset-0 size-full scale-125 object-cover opacity-45 blur-3xl", styles.fadeIn)}
        />
      ))}
    </>
  );
}

const THUMB_H = 56;

/** The row of every image of the open kind; the chosen one is lit, the rest dim. */
export function Filmstrip({
  shots,
  kind,
  index,
  onPick,
}: {
  shots: Shot[];
  kind: ShotKind;
  index: number;
  onPick: (i: number) => void;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = rowRef.current?.children[index] as HTMLElement | undefined;
    el?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }, [index, kind]);

  return (
    <div
      ref={rowRef}
      className={cn("flex items-center gap-1.5 overflow-x-auto px-4 py-3 md:justify-center", styles.noScrollbar)}
    >
      {shots.map((shot, i) => {
        const w = Math.round(Math.min(Math.max(shot.ratio * THUMB_H, 38), 120));
        const current = i === index;
        return (
          <button
            key={shot.path}
            type="button"
            onClick={() => onPick(i)}
            aria-label={`Show ${kind} ${i + 1}`}
            aria-current={current ? "true" : undefined}
            className={cn(
              "relative shrink-0 overflow-hidden rounded-[2px] transition-[opacity,transform] duration-200",
              current ? "opacity-100 ring-2 ring-white" : "opacity-45 hover:opacity-80",
              kind === "logo" && "bg-white/10"
            )}
            style={{ width: w, height: THUMB_H }}
          >
            <img
              src={shotUrl(shot, kind === "poster" ? "w185" : "w300")}
              alt=""
              loading="lazy"
              draggable={false}
              className={cn("size-full", kind === "logo" ? "object-contain p-1.5" : "object-cover")}
            />
          </button>
        );
      })}
    </div>
  );
}
