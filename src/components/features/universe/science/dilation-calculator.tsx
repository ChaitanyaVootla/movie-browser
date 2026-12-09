"use client";

import { useId, useState } from "react";
import {
  earthHoursFor,
  formatFactor,
  formatSpan,
  ISCO_RS,
  orbitSlowdown,
} from "@/lib/interstellar/time-dilation";
import { cn } from "@/lib/utils";
import styles from "./science.module.css";

/**
 * Two small calculators. The first turns time on Miller's planet into time on
 * Earth at the film's ratio; the second shows what the page's own model (a
 * non-spinning hole) can do at best. The server renders their default state, so
 * every figure is in the HTML before any script runs.
 */

type Unit = "minutes" | "hours" | "days";

const UNIT_HOURS: Record<Unit, number> = { minutes: 1 / 60, hours: 1, days: 24 };

const PRESETS: { label: string; amount: number; unit: Unit }[] = [
  { label: "1 minute", amount: 1, unit: "minutes" },
  { label: "1 hour", amount: 1, unit: "hours" },
  { label: "A day", amount: 1, unit: "days" },
];

const MAX_AMOUNT = 100_000;

export function PlanetCalculator({ planet, yearsPerHour }: { planet: string; yearsPerHour: number }) {
  const amountId = useId();
  const unitId = useId();
  const [amount, setAmount] = useState("1");
  const [unit, setUnit] = useState<Unit>("hours");
  const parsed = Number(amount);
  const valid = amount.trim() !== "" && Number.isFinite(parsed) && parsed >= 0 && parsed <= MAX_AMOUNT;
  const earth = valid ? formatSpan(earthHoursFor(parsed * UNIT_HOURS[unit], yearsPerHour), 3) : null;

  return (
    <div className={styles.calc}>
      <div className={styles.calcSide}>
        <label htmlFor={amountId} className="text-sm text-muted-foreground">
          On {planet}
        </label>
        <div className="flex items-stretch gap-2">
          <input
            id={amountId}
            type="number"
            inputMode="decimal"
            min={0}
            max={MAX_AMOUNT}
            step="any"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            aria-describedby={`${amountId}-out`}
            className={cn(styles.input, "tabular-nums")}
          />
          <label htmlFor={unitId} className="sr-only">
            Unit
          </label>
          <select
            id={unitId}
            value={unit}
            onChange={(event) => {
              const next = event.target.value;
              if (next === "minutes" || next === "hours" || next === "days") setUnit(next);
            }}
            className={styles.select}
          >
            <option value="minutes">minutes</option>
            <option value="hours">hours</option>
            <option value="days">days</option>
          </select>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Examples">
          {PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              className={styles.chip}
              aria-pressed={valid && parsed === preset.amount && unit === preset.unit}
              onClick={() => {
                setAmount(String(preset.amount));
                setUnit(preset.unit);
              }}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>
      <div className={cn(styles.calcSide, styles.calcEarth)}>
        <span className="text-sm text-muted-foreground">On Earth</span>
        <output id={`${amountId}-out`} htmlFor={amountId} aria-live="polite" className={styles.calcResult}>
          {earth ?? "Enter a time from 0 to 100,000"}
        </output>
      </div>
    </div>
  );
}

const ORBIT_MAX = 20;

export function OrbitCalculator() {
  const id = useId();
  const [radius, setRadius] = useState(ISCO_RS);
  const slow = orbitSlowdown(radius) ?? 1;
  return (
    <div className={styles.control}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium">
          Orbit around the model&apos;s hole
        </label>
        <output htmlFor={id} className={cn(styles.controlValue, "text-sm tabular-nums")}>
          {radius} horizon radii{radius === ISCO_RS ? ", the closest stable orbit" : ""}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={ISCO_RS}
        max={ORBIT_MAX}
        step={0.5}
        value={radius}
        onChange={(event) => setRadius(Number(event.target.value))}
        className={styles.range}
      />
      <p className="text-sm">
        A clock there runs{" "}
        <strong className={cn(styles.figureInline, "tabular-nums")}>{formatFactor(slow)}×</strong> slower
        than one far away.
      </p>
    </div>
  );
}
