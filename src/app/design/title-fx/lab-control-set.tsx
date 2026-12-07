"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { FxCombo } from "@/lib/title-fx/catalog";
import type { FxSettings } from "@/lib/title-looks/types";
import type { SkinId } from "@/lib/title-theme/skins";
import { TitleSkin } from "@/components/features/title-theme/title-skin";
import { SectionHeading } from "@/components/features/layout/section-heading";
import { Hero, type LabTitle } from "./hero";

export interface ControlItem {
  title: LabTitle;
  tier: "cream" | "top";
  version: number;
  frozenAt: string;
  notes: string;
  cost: number;
  costCap: number;
  settings: FxSettings;
  skin: { id: SkinId; params: Record<string, number | string> } | null;
  logoScale: number | null;
}

type Verdict = "fits" | "no";
interface Entry {
  verdict: Verdict | null;
  notes: string;
}

const storeKey = (it: ControlItem) => `title-looks-verdict:${it.title.key}:v${it.version}`;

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

function Card({
  item,
  entry,
  onEntry,
  skinLive,
  onToggleSkin,
}: {
  item: ControlItem;
  entry: Entry;
  onEntry: (e: Entry) => void;
  skinLive: boolean;
  onToggleSkin: () => void;
}) {
  const [ref, near] = useNearViewport<HTMLDivElement>();
  const t = item.title;
  const combo: FxCombo = t.combo;
  const over = item.cost > item.costCap;
  return (
    <div className="flex flex-col gap-3">
      <div ref={ref}>
        {near ? (
          <Hero t={t} combo={combo} tall settings={item.settings} logoScale={item.logoScale}>
            {item.skin && skinLive ? <TitleSkin skin={item.skin.id} params={item.skin.params} /> : null}
          </Hero>
        ) : (
          <div className="rounded-xl bg-card" style={{ aspectRatio: "16 / 8" }} />
        )}
      </div>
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
              onClick={() => onEntry({ ...entry, verdict: entry.verdict === k ? null : k })}
              className={`h-10 rounded-full border px-4 text-sm ${
                entry.verdict === k ? "border-brand bg-brand text-brand-foreground" : "border-border"
              }`}
            >
              {k === "fits" ? "Fits" : "No"}
            </button>
          ))}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        {item.tier} · v{item.version} · frozen {item.frozenAt} · cost{" "}
        <span className={over ? "font-semibold text-destructive" : undefined}>
          {Math.round(item.cost * 10) / 10} / {item.costCap}
        </span>
        {item.skin ? (
          <>
            {" · skin "}
            {item.skin.id}{" "}
            <button type="button" onClick={onToggleSkin} className="underline underline-offset-4 hover:text-foreground">
              {skinLive ? "stop" : "run live"}
            </button>
          </>
        ) : null}
      </p>
      <p className="text-sm text-muted-foreground">{item.notes}</p>
      <textarea
        aria-label={`Notes for ${t.name}`}
        placeholder="Notes"
        value={entry.notes}
        onChange={(e) => onEntry({ ...entry, notes: e.target.value })}
        className="h-20 rounded-md border border-border bg-card p-2 text-sm"
      />
    </div>
  );
}

export function ControlSet({ items }: { items: ControlItem[] }) {
  const [entries, setEntries] = useState<Record<string, Entry>>({});
  const [liveSkin, setLiveSkin] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Restore saved verdicts after mount (never during render: keeps hydration identical).
  useEffect(() => {
    const restored: Record<string, Entry> = {};
    for (const it of items) {
      try {
        const raw = localStorage.getItem(storeKey(it));
        if (raw) restored[it.title.key] = JSON.parse(raw) as Entry;
      } catch (error: unknown) {
        void error;
      }
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEntries(restored);
  }, [items]);

  const update = (it: ControlItem, e: Entry) => {
    setEntries((x) => ({ ...x, [it.title.key]: e }));
    try {
      localStorage.setItem(storeKey(it), JSON.stringify(e));
    } catch (error: unknown) {
      void error;
    }
  };

  const json = useMemo(
    () =>
      JSON.stringify(
        items.map((it) => {
          const e = entries[it.title.key];
          return { key: it.title.key, version: it.version, verdict: e?.verdict ?? null, notes: e?.notes ?? "" };
        }),
        null,
        1
      ),
    [items, entries]
  );

  return (
    <section className="mt-8">
      <SectionHeading>Control set</SectionHeading>
      <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
        Every authored look ({items.length}) as the hero shows it: pinned images, palette, stage and front layers. Cards
        mount their effects only near the viewport. Skins show as a label; &ldquo;run live&rdquo; starts one at a time.
      </p>
      <div className="mt-4 grid gap-6 md:grid-cols-2">
        {items.map((it) => (
          <Card
            key={it.title.key}
            item={it}
            entry={entries[it.title.key] ?? { verdict: null, notes: "" }}
            onEntry={(e) => update(it, e)}
            skinLive={liveSkin === it.title.key}
            onToggleSkin={() => setLiveSkin((k) => (k === it.title.key ? null : it.title.key))}
          />
        ))}
      </div>
      <button
        type="button"
        className="mt-8 h-10 rounded-full bg-brand px-5 text-sm font-medium text-brand-foreground"
        onClick={() => {
          void navigator.clipboard.writeText(json);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
      >
        {copied ? "Copied" : "Copy verdicts"}
      </button>
    </section>
  );
}
