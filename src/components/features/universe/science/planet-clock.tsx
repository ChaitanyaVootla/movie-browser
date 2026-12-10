"use client";

import { useId, useState } from "react";
import {
  dilationFactor,
  earthHoursFor,
  formatFactor,
  formatSpan,
  HOURS_PER_YEAR,
  hoursOf,
  planetHoursFor,
} from "@/lib/interstellar/time-dilation";
import styles from "./science.module.css";

/**
 * The Miller's planet clock: time on the water planet and time on Earth, each
 * way, at the film's ratio (one hour for seven years). Type on either side, or
 * slide; the other side follows. The server renders the default (one hour), so
 * the film's figure is in the HTML before any script runs.
 */

type Side = "planet" | "earth";
type PlanetUnit = "minutes" | "hours" | "days";
type EarthUnit = "days" | "years";

const PLANET_HOURS: Record<PlanetUnit, number> = { minutes: 1 / 60, hours: 1, days: 24 };
const EARTH_HOURS: Record<EarthUnit, number> = { days: 24, years: HOURS_PER_YEAR };
const MAX_AMOUNT = 1_000_000;
/** The slider: one minute to thirty days on the planet, even steps in the logarithm. */
const SLIDE_MIN_HOURS = 1 / 60;
const SLIDE_MAX_HOURS = 30 * 24;

const isPlanetUnit = (v: string): v is PlanetUnit => v === "minutes" || v === "hours" || v === "days";
const isEarthUnit = (v: string): v is EarthUnit => v === "days" || v === "years";

/** A derived amount for an input box: five significant figures, no trailing zeros. */
function tidy(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "0";
  return String(Number(value.toPrecision(5)));
}

interface State {
  side: Side;
  amount: string;
  planetUnit: PlanetUnit;
  earthUnit: EarthUnit;
}

export function PlanetClock({
  planet,
  yearsPerHour,
  runtimeMinutes,
}: {
  planet: string;
  yearsPerHour: number;
  /** The film's running time, for one of the examples. */
  runtimeMinutes: number | null;
}) {
  const planetId = useId();
  const earthId = useId();
  const slideId = useId();
  const [state, setState] = useState<State>({ side: "planet", amount: "1", planetUnit: "hours", earthUnit: "years" });

  const typed = Number(state.amount);
  const valid = state.amount.trim() !== "" && Number.isFinite(typed) && typed >= 0 && typed <= MAX_AMOUNT;
  const planetHours = !valid
    ? null
    : state.side === "planet"
      ? typed * PLANET_HOURS[state.planetUnit]
      : planetHoursFor(typed * EARTH_HOURS[state.earthUnit], yearsPerHour);
  const earthHours = planetHours === null ? null : earthHoursFor(planetHours, yearsPerHour);

  const planetValue = state.side === "planet" ? state.amount : tidy((planetHours ?? 0) / PLANET_HOURS[state.planetUnit]);
  const earthValue = state.side === "earth" ? state.amount : tidy((earthHours ?? 0) / EARTH_HOURS[state.earthUnit]);

  const setPlanetHours = (hours: number) => {
    const planetUnit: PlanetUnit = hours < 1 ? "minutes" : hours < 48 ? "hours" : "days";
    setState((s) => ({ ...s, side: "planet", planetUnit, amount: tidy(hours / PLANET_HOURS[planetUnit]) }));
  };
  const slide =
    planetHours && planetHours > 0
      ? Math.min(1, Math.max(0, Math.log(planetHours / SLIDE_MIN_HOURS) / Math.log(SLIDE_MAX_HOURS / SLIDE_MIN_HOURS)))
      : 0;

  const presets: { label: string; run: () => void }[] = [
    { label: "A coffee break, 15 minutes there", run: () => setPlanetHours(0.25) },
    ...(runtimeMinutes
      ? [
          {
            label: `The film itself, ${Math.floor(runtimeMinutes / 60)}h ${runtimeMinutes % 60}m there`,
            run: () => setPlanetHours(runtimeMinutes / 60),
          },
        ]
      : []),
    { label: "A night's sleep, 8 hours there", run: () => setPlanetHours(8) },
    {
      // What the crew's visit cost in the film: 23 years, 4 months, 8 days on Earth.
      label: "The crew's visit: 23 years, 4 months, 8 days here",
      run: () =>
        setState((s) => ({
          ...s,
          side: "earth",
          earthUnit: "years",
          amount: tidy(hoursOf({ years: 23, months: 4, days: 8 }) / HOURS_PER_YEAR),
        })),
    },
  ];

  return (
    <div className="grid gap-4">
      <div className={styles.clockGrid}>
        <div className={styles.clockSide} data-side="planet">
          <label htmlFor={planetId} className="text-sm text-muted-foreground">
            On {planet}
          </label>
          <div className={styles.clockInputs}>
            <input
              id={planetId}
              type="number"
              inputMode="decimal"
              min={0}
              max={MAX_AMOUNT}
              step="any"
              value={planetValue}
              onChange={(event) => setState((s) => ({ ...s, side: "planet", amount: event.target.value }))}
              className={styles.input}
            />
            <select
              aria-label={`Unit of time on ${planet}`}
              value={state.planetUnit}
              onChange={(event) => {
                const unit = event.target.value;
                if (isPlanetUnit(unit)) setState((s) => ({ ...s, planetUnit: unit, amount: s.side === "planet" ? s.amount : earthValue }));
              }}
              className={styles.select}
            >
              <option value="minutes">minutes</option>
              <option value="hours">hours</option>
              <option value="days">days</option>
            </select>
          </div>
          <output htmlFor={`${planetId} ${earthId}`} className={styles.clockResult} aria-live="polite">
            {planetHours === null ? "Enter a time" : formatSpan(planetHours, 2)}
          </output>
          <label htmlFor={slideId} className="sr-only">
            Slide the time on {planet}
          </label>
          <input
            id={slideId}
            type="range"
            min={0}
            max={1}
            step={0.002}
            value={slide}
            onChange={(event) =>
              setPlanetHours(SLIDE_MIN_HOURS * Math.pow(SLIDE_MAX_HOURS / SLIDE_MIN_HOURS, Number(event.target.value)))
            }
            className={styles.range}
          />
        </div>

        <p className={styles.clockEquals}>
          <span>
            <strong>1 hour = {yearsPerHour} years</strong>
            {formatFactor(dilationFactor(yearsPerHour))}× slower
          </span>
        </p>

        <div className={styles.clockSide} data-side="earth">
          <label htmlFor={earthId} className="text-sm text-muted-foreground">
            On Earth
          </label>
          <div className={styles.clockInputs}>
            <input
              id={earthId}
              type="number"
              inputMode="decimal"
              min={0}
              max={MAX_AMOUNT}
              step="any"
              value={earthValue}
              onChange={(event) => setState((s) => ({ ...s, side: "earth", amount: event.target.value }))}
              className={styles.input}
            />
            <select
              aria-label="Unit of time on Earth"
              value={state.earthUnit}
              onChange={(event) => {
                const unit = event.target.value;
                if (isEarthUnit(unit)) setState((s) => ({ ...s, earthUnit: unit, amount: s.side === "earth" ? s.amount : planetValue }));
              }}
              className={styles.select}
            >
              <option value="days">days</option>
              <option value="years">years</option>
            </select>
          </div>
          <output htmlFor={`${planetId} ${earthId}`} className={styles.clockResult} aria-live="polite">
            {earthHours === null ? "from 0 to 1,000,000" : formatSpan(earthHours, 2)}
          </output>
        </div>
      </div>

      <div className={styles.clockPresets} role="group" aria-label="Examples">
        {presets.map((preset) => (
          <button key={preset.label} type="button" className={styles.chip} onClick={preset.run}>
            {preset.label}
          </button>
        ))}
      </div>
    </div>
  );
}
