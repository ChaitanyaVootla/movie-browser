"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { flagUrl } from "@/lib/flags";
import { cn } from "@/lib/utils";
import { startGlobe } from "./globe-controller";
import {
  RESUME_AFTER_FLY_MS,
  buildScene,
  clamp,
  createMotion,
  readPalette,
  startFly,
  type Motion,
  type Palette,
  type Scene,
} from "./globe-scene";
import css from "./world-globe.module.css";
import { WORLD_MAP_URL, parseWorldMap, type GlobeCountry, type WorldMap } from "./world-map";
import styles from "./year.module.css";

/*
 * SPIKE: the year-in-review globe: d3-geo's orthographic projection on a 2D
 * canvas (no WebGL). Map data and its India point-of-view outline are described
 * in world-map.ts. d3 does the geography (inverse projection, hit tests,
 * centroids, the fly-to path); the per-frame drawing goes through
 * globe-raster.ts, the same projection as one matrix product per vertex,
 * because geoPath cost 17 to 24 ms a frame on this map.
 *
 * All motion lives in one mutable `Motion` object and one rAF loop
 * (globe-controller.ts), so pointer moves never re-render React. React state is
 * only what the readout shows. Scene and colours: globe-scene.ts.
 */

const focusRing =
  "rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

const number = new Intl.NumberFormat("en-US");

function Readout({ country }: { country: GlobeCountry | null }) {
  if (!country) {
    return (
      <p className="text-xs text-muted-foreground">
        Drag to spin. Pick a country to see its films.
      </p>
    );
  }
  const flag = flagUrl(country.code);
  return (
    <div className="rounded-xl border border-border bg-card/85 px-3 pt-3 pb-1 backdrop-blur-sm">
      <p className="flex items-center gap-2">
        {flag && (
          <Image
            src={flag}
            alt=""
            width={28}
            height={21}
            unoptimized
            className="h-[21px] w-7 flex-none rounded-sm object-cover"
          />
        )}
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">{country.name}</span>
        <span className="flex flex-none items-baseline gap-1">
          <span className={cn(styles.total, "text-2xl leading-none tabular-nums")}>
            {number.format(country.filmCount)}
          </span>
          <span className="text-xs text-muted-foreground">
            {country.filmCount === 1 ? "film" : "films"}
          </span>
        </span>
      </p>
      {country.topTitle && country.topHref ? (
        <p className="flex min-h-10 items-center gap-1 text-xs text-muted-foreground">
          <span className="flex-none">Most voted:</span>
          <Link
            href={country.topHref}
            prefetch={false}
            className={cn(
              focusRing,
              "inline-flex min-h-10 min-w-0 items-center text-foreground/85 underline-offset-4 hover:underline"
            )}
          >
            <span className="truncate">{country.topTitle}</span>
          </Link>
        </p>
      ) : (
        <p className="flex min-h-10 items-center text-xs text-muted-foreground">
          No film listed yet
        </p>
      )}
    </div>
  );
}

export interface WorldGlobeProps {
  /** Sorted by film count, largest first. The globe opens on the first one. */
  countries: GlobeCountry[];
  selectedCode: string | null;
  /** Bumped by the list to ask for a fly-to, even to the country already selected. */
  focus: { code: string; seq: number } | null;
  onSelect: (code: string | null) => void;
  /** The map or the canvas could not be used; the caller falls back to the list alone. */
  onUnavailable: () => void;
}

export function WorldGlobe({
  countries,
  selectedCode,
  focus,
  onSelect,
  onUnavailable,
}: WorldGlobeProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const legendRef = useRef<HTMLSpanElement>(null);
  const sceneRef = useRef<Scene | null>(null);
  const paletteRef = useRef<Palette | null>(null);
  const onSelectRef = useRef(onSelect);
  const onUnavailableRef = useRef(onUnavailable);
  const motionRef = useRef<Motion>(createMotion());

  const [map, setMap] = useState<WorldMap | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);

  useEffect(() => {
    onSelectRef.current = onSelect;
    onUnavailableRef.current = onUnavailable;
  }, [onSelect, onUnavailable]);

  // Canvas, observers, pointer input and the frame loop.
  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      onUnavailableRef.current();
      return;
    }
    const palette = readPalette(canvas);
    paletteRef.current = palette;
    if (legendRef.current) legendRef.current.style.backgroundImage = palette.legend;

    return startGlobe(stage, canvas, ctx, motionRef.current, palette, {
      getScene: () => sceneRef.current,
      onHover: setHovered,
      onSelect: (code) => onSelectRef.current(code),
      onUnavailable: () => onUnavailableRef.current(),
    });
  }, []);

  // Fetch the map at runtime so it is never part of a JS bundle.
  useEffect(() => {
    const controller = new AbortController();
    fetch(WORLD_MAP_URL, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`world map responded ${response.status}`);
        return response.json() as Promise<unknown>;
      })
      .then((raw) => {
        const parsed = parseWorldMap(raw);
        if (parsed) setMap(parsed);
        else onUnavailableRef.current();
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        onUnavailableRef.current();
      });
    return () => controller.abort();
  }, []);

  // Map in (or the counts changed): colour the countries and place the globe.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!map || !canvas) return;
    const motion = motionRef.current;
    const palette = paletteRef.current ?? readPalette(canvas);
    const scene = buildScene(map, countries, palette);
    sceneRef.current = scene;

    if (!motion.placed) {
      motion.placed = true;
      const asked = motion.pendingFocus ? scene.byCode.get(motion.pendingFocus) : undefined;
      motion.pendingFocus = null;
      const top = scene.data[0];
      if (asked) {
        motion.rotation = [-asked.centre[0], -asked.centre[1]];
        motion.resumeAt = performance.now() + RESUME_AFTER_FLY_MS;
      } else {
        if (top) motion.rotation = [-top.centre[0], -clamp(top.centre[1], -25, 25)];
        // A beat on the top country before the globe starts to turn.
        motion.resumeAt = performance.now() + 1200;
      }
    }
    motion.dirty = true;
  }, [map, countries]);

  useEffect(() => {
    const motion = motionRef.current;
    motion.selected = selectedCode;
    motion.dirty = true;
  }, [selectedCode]);

  useEffect(() => {
    if (!focus) return;
    const motion = motionRef.current;
    const target = sceneRef.current?.byCode.get(focus.code);
    if (target) startFly(motion, target.centre);
    else if (!motion.placed) motion.pendingFocus = focus.code;
  }, [focus]);

  const activeCode = hovered ?? selectedCode;
  const active = activeCode
    ? (countries.find((country) => country.code === activeCode) ?? null)
    : null;

  return (
    <div className={css.globe}>
      <div ref={stageRef} className={css.stage}>
        <canvas
          ref={canvasRef}
          className={css.canvas}
          role="img"
          aria-label="Globe coloured by how many of each country's own films TMDB lists with a cinema release there, on a log scale. The country list beside it has the same figures."
        />
        <p className={cn(css.legend, "text-xs text-muted-foreground")} aria-hidden="true">
          Fewer
          <span ref={legendRef} className={css.legendBar} />
          More
        </p>
      </div>
      <div className={css.readout}>
        <Readout country={active} />
      </div>
    </div>
  );
}
