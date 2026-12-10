"use client";

import type { CSSProperties, ReactNode } from "react";
import type { FxCombo } from "@/lib/title-fx/catalog";
import type { FxSettings } from "@/lib/title-looks/types";
import { TitleFx } from "@/components/features/title-fx/title-fx";
import { TitleFxStage } from "@/components/features/title-fx/title-fx-stage";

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

export function Hero({
  t,
  combo,
  tall,
  settings,
  logoScale,
  heroRoot,
  children,
}: {
  t: LabTitle;
  combo: FxCombo;
  tall?: boolean;
  settings?: FxSettings;
  logoScale?: number | null;
  /** Mark it as a hero (data-hero-root + data-hero-backdrop) so a measuring skin (tumbleweed) can find the picture. */
  heroRoot?: boolean;
  children?: ReactNode;
}) {
  return (
    <div
      data-hero-root={heroRoot ? "" : undefined}
      className="relative overflow-hidden rounded-xl"
      style={{ ...(t.vars as CSSProperties), background: `rgb(${t.vars["--hero-base-rgb"]})`, aspectRatio: tall ? "16 / 8" : "16 / 9" }}
    >
      {t.backdrop ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={t.backdrop}
          alt=""
          data-hero-backdrop={heroRoot ? "" : undefined}
          className="absolute inset-y-0 right-0 h-full w-[78%] object-cover"
        />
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
        <TitleFxStage combo={combo} settings={settings} style={{ top: 0 }} backdropSrc={t.backdrop} />
      </div>
      <TitleFx combo={combo} settings={settings} backdropSrc={t.backdrop} />
      {t.logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={t.logo} alt={t.name} className="absolute left-[5%] top-1/2 z-10 max-h-[34%] max-w-[42%] -translate-y-1/2 object-contain object-left" style={logoScale ? { transform: `translateY(-50%) scale(${logoScale})`, transformOrigin: "left center" } : undefined} />
      ) : (
        <p className="absolute left-[5%] top-1/2 z-10 -translate-y-1/2 text-2xl font-semibold text-white">{t.name}</p>
      )}
      {children}
      <span
        className="absolute bottom-3 left-[5%] z-10 rounded-full px-3 py-1 text-xs font-medium"
        style={{ background: `rgb(var(--brand-rgb))`, color: "#111" }}
      >
        Trailer
      </span>
    </div>
  );
}

