"use client";

import { useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * A two-handle range slider built from two native range inputs, so keyboard
 * (arrows, Page Up/Down, Home/End) and screen readers work without a library.
 *
 * The handles move freely; the change is committed a moment after the last
 * move (and at once on release), so a drag costs one results fetch, not one
 * per step. The ends of the scale mean "no limit": dragging the low handle to
 * `min` (or the high one to `max`) clears that side.
 */
const THUMB =
  // The input itself ignores the pointer; only its thumb takes it. The thumb is
  // 40px to touch (36px on desktop) with a 20px dot: the rest is a transparent border.
  "pointer-events-none absolute inset-x-0 top-1/2 h-10 w-full -translate-y-1/2 appearance-none bg-transparent outline-none " +
  "[&::-webkit-slider-runnable-track]:bg-transparent " +
  "[&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:size-10 md:[&::-webkit-slider-thumb]:size-9 [&::-webkit-slider-thumb]:cursor-grab [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-[10px] md:[&::-webkit-slider-thumb]:border-[8px] [&::-webkit-slider-thumb]:border-transparent [&::-webkit-slider-thumb]:bg-brand [&::-webkit-slider-thumb]:bg-clip-padding " +
  "[&::-moz-range-track]:bg-transparent " +
  "[&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:cursor-grab [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-brand " +
  "focus-visible:[&::-webkit-slider-thumb]:ring-2 focus-visible:[&::-webkit-slider-thumb]:ring-ring focus-visible:[&::-moz-range-thumb]:ring-2 focus-visible:[&::-moz-range-thumb]:ring-ring";

export interface RangeSliderProps {
  label: string;
  min: number;
  max: number;
  step: number;
  /** Current range; undefined = open at that end. */
  low?: number;
  high?: number;
  onCommit: (low: number | undefined, high: number | undefined) => void;
  /** Text for a handle value ("1994", "7.5", "2h 10m"). */
  format: (value: number) => string;
  /** Text for an open end ("Any", "No limit"). */
  openLabel?: { low: string; high: string };
  className?: string;
}

export function RangeSlider({
  label,
  min,
  max,
  step,
  low,
  high,
  onCommit,
  format,
  openLabel = { low: "Any", high: "Any" },
  className,
}: RangeSliderProps) {
  const committed: [number, number] = [clamp(low ?? min), clamp(high ?? max)];
  const [draft, setDraft] = useState<[number, number] | null>(null);
  const [seen, setSeen] = useState(committed.join());
  // New values from outside (a chip, an input, Clear) replace any draft.
  if (seen !== committed.join()) {
    setSeen(committed.join());
    setDraft(null);
  }
  const [lo, hi] = draft ?? committed;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  function clamp(v: number) {
    return Math.min(max, Math.max(min, v));
  }

  const commit = (next: [number, number]) => {
    clearTimeout(timer.current);
    const [a, b] = next;
    const outLow = a <= min ? undefined : a;
    const outHigh = b >= max ? undefined : b;
    if (outLow === low && outHigh === high) return;
    onCommit(outLow, outHigh);
  };

  const move = (which: 0 | 1, value: number) => {
    const next: [number, number] = which === 0 ? [Math.min(value, hi), hi] : [lo, Math.max(value, lo)];
    setDraft(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => commit(next), 450);
  };

  const pct = (v: number) => ((v - min) / (max - min)) * 100;
  // When both handles meet at the top, the low one must stay grabbable.
  const lowOnTop = lo >= max - step;

  return (
    <div className={cn("space-y-1", className)}>
      <div className="flex items-center justify-between text-xs font-medium tabular-nums">
        <span className={lo <= min ? "text-muted-foreground" : "text-foreground"}>
          {lo <= min ? openLabel.low : format(lo)}
        </span>
        <span className={hi >= max ? "text-muted-foreground" : "text-foreground"}>
          {hi >= max ? openLabel.high : format(hi)}
        </span>
      </div>
      <div className="relative h-10">
        <div className="absolute inset-x-5 md:inset-x-[18px] top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-muted-foreground/25">
          <div
            className="absolute inset-y-0 rounded-full bg-brand/70"
            style={{ left: `${pct(lo)}%`, right: `${100 - pct(hi)}%` }}
          />
        </div>
        {([0, 1] as const).map((which) => (
          <input
            key={which}
            type="range"
            min={min}
            max={max}
            step={step}
            value={which === 0 ? lo : hi}
            aria-label={`${label}: ${which === 0 ? "from" : "to"}`}
            aria-valuetext={
              which === 0
                ? lo <= min
                  ? openLabel.low
                  : format(lo)
                : hi >= max
                  ? openLabel.high
                  : format(hi)
            }
            onChange={(e) => move(which, Number(e.currentTarget.value))}
            onPointerUp={() => draft && commit(draft)}
            onKeyUp={() => draft && commit(draft)}
            className={cn(THUMB, which === 0 && lowOnTop ? "z-20" : "z-10")}
          />
        ))}
      </div>
    </div>
  );
}
