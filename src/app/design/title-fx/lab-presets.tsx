"use client";

import { useEffect, useRef, useState } from "react";
import type { FxCombo } from "@/lib/title-fx/catalog";
import type { FxSettings, ResolvedLook } from "@/lib/title-looks/types";
import { TitleSkin } from "@/components/features/title-theme/title-skin";
import { SectionHeading } from "@/components/features/layout/section-heading";
import { Hero, type LabTitle } from "./hero";

export interface PresetTile {
  id: string;
  label: string;
  expands: string;
  knobs: readonly string[];
  suits: string;
  avoid: string;
  combo: FxCombo;
  settings: FxSettings;
  skin: ResolvedLook["skin"];
  cost: number;
  /** Shown on its own still (desert-wind needs a desert floor). */
  still?: LabTitle;
}

/** True while the element is near the viewport; effects only run then. */
function useNearViewport<T extends Element>() {
  const ref = useRef<T | null>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "200px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, near] as const;
}

function Tile({ tile, still }: { tile: PresetTile; still: LabTitle }) {
  const [ref, near] = useNearViewport<HTMLDivElement>();
  const t = tile.still ?? still;
  return (
    <div className="flex flex-col gap-2">
      <div ref={ref}>
        {near ? (
          <Hero t={t} combo={tile.combo} settings={tile.settings} heroRoot={tile.skin?.id === "tumbleweed"}>
            {tile.skin ? <TitleSkin skin={tile.skin.id} params={tile.skin.params} /> : null}
          </Hero>
        ) : (
          <div className="rounded-xl bg-card" style={{ aspectRatio: "16 / 9" }} />
        )}
      </div>
      <div className="flex items-baseline justify-between gap-3">
        <code className="font-medium">{tile.id}</code>
        <span className="text-xs text-muted-foreground">cost {tile.cost.toFixed(1)}</span>
      </div>
      <p className="text-sm text-muted-foreground">{tile.expands}</p>
      <p className="text-xs text-muted-foreground">
        <span className="font-medium text-foreground">Suits:</span> {tile.suits}
      </p>
      <p className="text-xs text-muted-foreground">
        <span className="font-medium text-foreground">Avoid:</span> {tile.avoid}
      </p>
      <p className="text-xs text-muted-foreground">Knobs: {tile.knobs.join(", ")}</p>
    </div>
  );
}

/**
 * The preset gallery: one tile per preset (src/lib/title-looks/presets.ts) at
 * its default knobs on one neutral still, so an author picks by eye.
 */
export function PresetGallery({ tiles, stills }: { tiles: PresetTile[]; stills: LabTitle[] }) {
  const [pick, setPick] = useState(0);
  const still = stills[pick] ?? stills[0];
  if (!still) return null;
  return (
    <section className="mt-12">
      <SectionHeading>Presets</SectionHeading>
      <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
        Named, tuned recipes at their default knobs. In a spec:{" "}
        <code>{`layers: { preset: "storm", quality: { intensity: 0.8 } }`}</code> or{" "}
        <code>{`layers: { presets: [{ id: "snow", wind: 30 }, { id: "film-grain", amount: 0.6 }] }`}</code>.
      </p>
      <label className="mt-3 inline-flex min-h-10 items-center gap-2 text-sm">
        Still
        <select
          className="rounded-md border bg-background px-2 py-1"
          value={pick}
          onChange={(e) => setPick(Number(e.target.value))}
        >
          {stills.map((s, i) => (
            <option key={s.key} value={i}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <div className="mt-4 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {tiles.map((tile) => (
          <Tile key={tile.id} tile={tile} still={still} />
        ))}
      </div>
    </section>
  );
}
