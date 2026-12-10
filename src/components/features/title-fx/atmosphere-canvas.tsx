"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import type { LayerSettings } from "@/lib/title-looks/types";
import { ATMOSPHERES, type Atmosphere, type AtmosphereZone } from "@/lib/title-fx/catalog";
import { atmosphereBlend, bandMask, readFxColors, resolveBand, startAtmosphere } from "@/lib/title-fx/particles";
import styles from "./title-fx.module.css";

/**
 * The particle layer. Colors come from the title's CSS variables around it.
 * The canvas fades in, so the air settles in rather than popping on (noise
 * textures for fog and smoke bake over the first few frames). When a second
 * air kind shares the stage (`data-title-stage="fog rain"`), the engine is
 * told, so the pair thins out and styles itself for the other. A look's
 * `band` masks the canvas to part of the hero's height.
 */
function companionOf(el: Element, kind: Atmosphere): Atmosphere | null {
  const kinds = el.closest("[data-title-stage]")?.getAttribute("data-title-stage")?.split(" ") ?? [];
  const other = kinds.find((k) => k !== kind);
  return ATMOSPHERES.find((a) => a === other) ?? null;
}

const COLORS = ["accent", "secondary", "white", "warm", "cool"] as const;
const ZONES = ["stage", "full", "picture"] as const;

/** Rebuilds LayerSettings from its JSON key, keeping only well-typed fields. */
function toLayerSettings(v: unknown): LayerSettings | undefined {
  if (typeof v !== "object" || v === null) return undefined;
  const o = v as Record<string, unknown>;
  const n = (k: string) => {
    const x = o[k];
    return typeof x === "number" ? x : undefined;
  };
  const b = o.band;
  const band =
    typeof b === "object" && b !== null && "from" in b && "to" in b && typeof b.from === "number" && typeof b.to === "number"
      ? { from: b.from, to: b.to }
      : undefined;
  return {
    intensity: n("intensity"),
    density: n("density"),
    speed: n("speed"),
    scale: n("scale"),
    wind: n("wind"),
    seed: n("seed"),
    color: COLORS.find((c) => c === o.color),
    zone: ZONES.find((z) => z === o.zone),
    mist: typeof o.mist === "boolean" ? o.mist : undefined,
    band,
  };
}

/**
 * `settings` is a title look's settings for this layer (undefined = today's
 * tuning). A look's `zone: "picture"` reaches the engine as such; "stage" and
 * "full" arrive already resolved in `zone`.
 */
export default function AtmosphereCanvas({
  kind,
  zone = "full",
  settings,
}: {
  kind: Atmosphere;
  zone?: AtmosphereZone;
  settings?: LayerSettings;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  // Restart only when the settings' values change, not on a new object identity.
  const settingsKey = JSON.stringify(settings ?? null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const look = toLayerSettings(JSON.parse(settingsKey) as unknown);
    el.style.opacity = "0";
    const stop = startAtmosphere(el, kind, readFxColors(el), {
      zone: look?.zone === "picture" ? "picture" : zone,
      companion: companionOf(el, kind),
      settings: look,
    });
    const raf = requestAnimationFrame(() => {
      el.style.opacity = "1";
    });
    return () => {
      cancelAnimationFrame(raf);
      stop();
    };
  }, [kind, zone, settingsKey]);
  // A look's band: a CSS mask on the canvas (no per-frame cost; the compositor applies it).
  const mask = bandMask(resolveBand(settings?.band));
  // Fog places itself on the stacked phone hero (low in the picture, feathered
  // out below it: kinds/fog.ts phoneFogBand), so its band applies from 768px up.
  // A band in hero-height shares would otherwise cut it (fog-low's 0.7-1 is the fold on a phone).
  const deskOnly = kind === "fog";
  const maskStyle = mask
    ? deskOnly
      ? ({ "--fx-band": mask } as CSSProperties)
      : { maskImage: mask, WebkitMaskImage: mask }
    : null;
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      data-zone={zone}
      className={mask && deskOnly ? `${styles.canvas} ${styles.bandDesk}` : styles.canvas}
      style={{
        mixBlendMode: atmosphereBlend(kind),
        transition: "opacity 1.4s ease-out",
        ...maskStyle,
      }}
    />
  );
}
