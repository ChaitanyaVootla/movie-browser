"use client";

/**
 * The building blocks of the /browse filter panel. Each kind of filter gets a
 * control that fits its data (logos for services, a three-state chip for genres,
 * a scale for scores) instead of the same dropdown for everything.
 */
import { useState, type ReactNode } from "react";
import { Check, ChevronDown, Minus } from "lucide-react";
import { cn } from "@/lib/utils";
import { TMDB_IMAGE_BASE } from "@/lib/constants";

/** Chip recipe (DESIGN.md Components → Chips), 40px tall on touch screens. */
const CHIP =
  "inline-flex items-center justify-center gap-1.5 rounded-full px-3 min-h-10 md:min-h-8 text-sm md:text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40";
const CHIP_OFF = "bg-muted text-muted-foreground hover:text-foreground hover:bg-muted/70";
const CHIP_ON = "bg-brand/15 text-brand ring-1 ring-brand/40";

export function FilterChip({
  selected,
  onClick,
  children,
  className,
  title,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      title={title}
      className={cn(CHIP, selected ? CHIP_ON : CHIP_OFF, className)}
    >
      {children}
    </button>
  );
}

/** A genre chip with three states: off, included (brand), excluded (struck through). */
export function TriStateChip({
  state,
  onClick,
  label,
}: {
  state: "include" | "exclude" | "off";
  onClick: () => void;
  label: string;
}) {
  const description =
    state === "include" ? `${label}, included` : state === "exclude" ? `${label}, excluded` : label;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={description}
      className={cn(
        CHIP,
        state === "include" && CHIP_ON,
        state === "exclude" && "bg-muted text-muted-foreground ring-1 ring-border",
        state === "off" && CHIP_OFF
      )}
    >
      {state === "include" && <Check className="size-3.5" aria-hidden />}
      {state === "exclude" && <Minus className="size-3.5 text-brand" aria-hidden />}
      <span className={cn(state === "exclude" && "line-through decoration-brand/70")}>{label}</span>
    </button>
  );
}

/**
 * Single choice on a short ordered scale (score, votes, runtime): one joined
 * track so the order reads as a scale, "Any" first.
 */
export function ScaleSelect<T extends string | number>({
  value,
  options,
  onChange,
  anyLabel = "Any",
  allowAny = true,
  label,
}: {
  value: T | null;
  options: { value: T; label: string }[];
  onChange: (value: T | null) => void;
  anyLabel?: string;
  /** False for a choice that always has a value (no "Any"). */
  allowAny?: boolean;
  label: string;
}) {
  const items: { value: T | null; label: string }[] = allowAny
    ? [{ value: null, label: anyLabel }, ...options]
    : options;
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-md bg-muted p-1 gap-1">
      {items.map((item) => {
        const on = item.value === value;
        return (
          <button
            key={String(item.value)}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(item.value)}
            className={cn(
              "flex-1 rounded-sm min-h-9 md:min-h-7 px-2 text-sm md:text-xs font-medium whitespace-nowrap transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              on
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

export interface LogoItem {
  id: number;
  name: string;
  logo: string | null;
}

/**
 * Logo tiles (streaming services, studios, networks): recognised at a glance,
 * which a list of names is not. Picked tiles carry a brand ring and a check.
 */
export function LogoGrid({
  items,
  selected,
  onToggle,
  wide = false,
}: {
  items: LogoItem[];
  selected: number[];
  onToggle: (item: LogoItem) => void;
  /** Studio and network logos are wordmarks: wider tiles on a light plate. */
  wide?: boolean;
}) {
  const anySelected = selected.length > 0;
  return (
    <ul
      className={cn(
        "grid gap-2",
        wide
          ? "grid-cols-3 sm:grid-cols-4 md:grid-cols-3"
          : "grid-cols-5 sm:grid-cols-6 md:grid-cols-4"
      )}
    >
      {items.map((item) => {
        const on = selected.includes(item.id);
        return (
          <li key={item.id}>
            <button
              type="button"
              aria-pressed={on}
              title={item.name}
              onClick={() => onToggle(item)}
              className={cn(
                "group relative block w-full overflow-hidden rounded-lg transition",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                wide ? "aspect-[3/2] bg-white/90 p-2" : "aspect-square bg-muted",
                on ? "ring-2 ring-brand" : "ring-1 ring-border",
                anySelected && !on && "opacity-50 hover:opacity-100"
              )}
            >
              {item.logo ? (
                // TMDB logo files are already sized (w92/w154); no optimizer.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`${TMDB_IMAGE_BASE}/${wide ? "w154" : "w92"}${item.logo}`}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className={cn("size-full", wide ? "object-contain" : "object-cover")}
                />
              ) : (
                <span
                  className={cn(
                    "flex size-full items-center justify-center p-1 text-center text-xs font-semibold leading-tight",
                    wide ? "text-black" : "text-foreground"
                  )}
                >
                  {item.name}
                </span>
              )}
              <span className="sr-only">{item.name}</span>
              {on && (
                <span className="absolute right-1 top-1 flex size-4 items-center justify-center rounded-full bg-brand text-brand-foreground">
                  <Check className="size-3" aria-hidden />
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * One collapsible group in the panel. The header shows what is picked inside,
 * so a closed section still says what it is doing.
 */
export function FilterSection({
  title,
  summary,
  defaultOpen = false,
  onClear,
  children,
}: {
  title: string;
  /** What is picked, e.g. "Netflix, Max". Shown in brand when the section is on. */
  summary?: string | null;
  defaultOpen?: boolean;
  onClear?: () => void;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen || Boolean(summary));
  return (
    <section className="border-b border-border py-4 first:pt-1">
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="flex min-h-10 md:min-h-8 flex-1 items-center gap-2 text-left min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
        >
          <span className="text-sm font-semibold text-foreground shrink-0">{title}</span>
          {summary && <span className="truncate text-xs font-medium text-brand">{summary}</span>}
          <ChevronDown
            className={cn(
              "ml-auto size-4 shrink-0 text-muted-foreground transition-transform",
              open && "rotate-180"
            )}
            aria-hidden
          />
        </button>
        {summary && onClear && (
          <button
            type="button"
            onClick={onClear}
            className="min-h-10 md:min-h-8 px-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            Clear
          </button>
        )}
      </div>
      {open && <div className="mt-3 space-y-3">{children}</div>}
    </section>
  );
}

/** A small caption inside a section. */
export function SubLabel({ children }: { children: ReactNode }) {
  return <p className="text-xs font-medium text-muted-foreground">{children}</p>;
}
