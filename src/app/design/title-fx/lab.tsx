"use client";

import { useMemo, useState, type CSSProperties } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import {
  ATMOSPHERES,
  ATMOSPHERE_INFO,
  LIGHTS,
  LIGHT_INFO,
  TEXTURES,
  TEXTURE_INFO,
  type FxCombo,
} from "@/lib/title-fx/catalog";
import { TitleFx } from "@/components/features/title-fx/title-fx";
import { TitleFxStage } from "@/components/features/title-fx/title-fx-stage";
import { PageMain } from "@/components/features/layout/page-main";
import { SectionHeading } from "@/components/features/layout/section-heading";

export interface LabTitle {
  key: string;
  name: string;
  /** The title's real detail page, to check the effects full size. */
  href: string;
  backdrop: string | null;
  logo: string | null;
  vars: Record<string, string>;
  combo: FxCombo;
}

type Verdict = "fits" | "no" | null;

function Hero({ t, combo, tall }: { t: LabTitle; combo: FxCombo; tall?: boolean }) {
  return (
    <div
      className="relative overflow-hidden rounded-xl"
      style={{ ...(t.vars as CSSProperties), background: `rgb(${t.vars["--hero-base-rgb"]})`, aspectRatio: tall ? "16 / 8" : "16 / 9" }}
    >
      {t.backdrop ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={t.backdrop} alt="" className="absolute inset-y-0 right-0 h-full w-[78%] object-cover" />
      ) : null}
      <div
        className="absolute inset-0"
        style={{
          background: `linear-gradient(to right, rgb(var(--hero-base-rgb)) 22%, rgb(var(--hero-base-rgb) / 0.6) 40%, transparent 62%), linear-gradient(to top, rgb(var(--hero-base-rgb)) 0%, transparent 35%)`,
        }}
      />
      {/* Stage: behind the logo, over the picture (on the page it sits in the
          hero's content layer; here a z-0 isolate box plays that role). */}
      <div className="absolute inset-0 isolate z-0">
        <TitleFxStage combo={combo} style={{ top: 0 }} backdropSrc={t.backdrop} />
      </div>
      <TitleFx combo={combo} backdropSrc={t.backdrop} />
      {t.logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={t.logo} alt={t.name} className="absolute left-[5%] top-1/2 z-10 max-h-[34%] max-w-[42%] -translate-y-1/2 object-contain" />
      ) : (
        <p className="absolute left-[5%] top-1/2 z-10 -translate-y-1/2 text-2xl font-semibold text-white">{t.name}</p>
      )}
      <span
        className="absolute bottom-3 left-[5%] z-10 rounded-full px-3 py-1 text-xs font-medium"
        style={{ background: `rgb(var(--brand-rgb))`, color: "#111" }}
      >
        Trailer
      </span>
    </div>
  );
}

function LayerSelect<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T | null | undefined;
  options: readonly T[];
  onChange: (v: T | null) => void;
}) {
  return (
    <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-muted-foreground">
      {label}
      <select
        className="h-10 rounded-md border border-border bg-card px-2 text-sm text-foreground"
        value={value ?? ""}
        onChange={(e) => onChange((e.target.value || null) as T | null)}
      >
        <option value="">None</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}

export function FxLab({ titles }: { titles: LabTitle[] }) {
  const [combos, setCombos] = useState<Record<string, FxCombo>>(() =>
    Object.fromEntries(titles.map((t) => [t.key, t.combo]))
  );
  const [verdicts, setVerdicts] = useState<Record<string, Verdict>>({});
  const [copied, setCopied] = useState(false);

  const picks = useMemo(
    () =>
      titles.map((t) => ({
        title: t.name,
        key: t.key,
        ...combos[t.key],
        verdict: verdicts[t.key] ?? null,
      })),
    [titles, combos, verdicts]
  );

  // One demo title per effect: the first curated title that uses it, so each
  // effect is judged on art it was meant for.
  const demo = (layer: keyof FxCombo, id: string) =>
    titles.find((t) => t.combo[layer] === id) ?? titles[0];

  const set = (key: string, patch: FxCombo) => setCombos((c) => ({ ...c, [key]: { ...c[key], ...patch } }));

  return (
    <PageMain className="max-w-[1400px] mx-auto">
      <h1 className="text-3xl font-semibold tracking-tight">Title effects lab</h1>
      <p className="mt-2 max-w-3xl text-muted-foreground">
        Each title gets up to three layers: what is in the air, how the light behaves, and the film stock. Below, 24
        titles with their real colors and a hand-picked combination. Change any layer, mark each title Fits or No, then
        copy your picks and paste them back to Claude.{" "}
        <Link href="/design/title-fx/top" className="underline underline-offset-4 hover:text-foreground">
          Top 100 control set →
        </Link>
      </p>

      <section className="mt-8">
        <SectionHeading>Combinations on real titles</SectionHeading>
        <div className="mt-4 grid gap-6 md:grid-cols-2">
          {titles.map((t) => {
            const c = combos[t.key] ?? {};
            const v = verdicts[t.key] ?? null;
            return (
              <div key={t.key} className="flex flex-col gap-3">
                <Hero t={t} combo={c} tall />
                <div className="flex items-center justify-between gap-3">
                  <Link
                    href={t.href}
                    target="_blank"
                    className="inline-flex min-h-10 items-center gap-1 font-medium underline-offset-4 hover:underline"
                  >
                    {t.name}
                    <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                  </Link>
                  <div className="flex gap-2">
                    {(["fits", "no"] as const).map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setVerdicts((x) => ({ ...x, [t.key]: x[t.key] === k ? null : k }))}
                        className={`h-10 rounded-full border px-4 text-sm ${
                          v === k ? "border-brand bg-brand text-brand-foreground" : "border-border"
                        }`}
                      >
                        {k === "fits" ? "Fits" : "No"}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex gap-2">
                  <LayerSelect label="Air" value={c.atmosphere} options={ATMOSPHERES} onChange={(atmosphere) => set(t.key, { atmosphere })} />
                  <LayerSelect label="Air 2" value={c.atmosphere2} options={ATMOSPHERES} onChange={(atmosphere2) => set(t.key, { atmosphere2 })} />
                  <LayerSelect label="Light" value={c.light} options={LIGHTS} onChange={(light) => set(t.key, { light })} />
                  <LayerSelect label="Film" value={c.texture} options={TEXTURES} onChange={(texture) => set(t.key, { texture })} />
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-8 flex flex-col gap-2">
          <button
            type="button"
            className="h-10 self-start rounded-full bg-brand px-5 text-sm font-medium text-brand-foreground"
            onClick={() => {
              void navigator.clipboard.writeText(JSON.stringify(picks, null, 1));
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
          >
            {copied ? "Copied" : "Copy my picks"}
          </button>
          <textarea readOnly className="h-40 rounded-md border border-border bg-card p-3 font-mono text-xs" value={JSON.stringify(picks)} />
        </div>
      </section>

      {(
        [
          ["Air (particles, drawn on a canvas)", "atmosphere", ATMOSPHERES, ATMOSPHERE_INFO],
          ["Light (CSS)", "light", LIGHTS, LIGHT_INFO],
          ["Film (CSS)", "texture", TEXTURES, TEXTURE_INFO],
        ] as const
      ).map(([heading, layer, ids, info]) => (
        <section key={layer} className="mt-12">
          <SectionHeading>{heading}</SectionHeading>
          <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {ids.map((id) => {
              const t = demo(layer, id);
              const entry = (info as Record<string, { label: string; fits: string }>)[id];
              return (
                <div key={id} className="flex flex-col gap-2">
                  <Hero t={t} combo={{ [layer]: id }} />
                  <p className="font-medium">
                    {entry.label} <span className="text-xs text-muted-foreground">({id})</span>
                  </p>
                  <p className="text-sm text-muted-foreground">Fits: {entry.fits}</p>
                  <p className="text-xs text-muted-foreground">
                    Shown on:{" "}
                    <Link href={t.href} target="_blank" className="underline underline-offset-4 hover:text-foreground">
                      {t.name}
                    </Link>
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </PageMain>
  );
}
