"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";
import { useStage } from "./hole-stage";
import styles from "./science.module.css";
import { HEIGHT_MAX, HEIGHT_MIN, type Beaming, type ColourShift } from "./stage-target";

/**
 * What a reader can change on the model while reading: hiding the disk, the
 * camera's height above it, only the light that looped round, the strength of
 * Doppler beaming, and the colour shift (with or without gravity's part). All of
 * them are live renderer switches (no rebuild).
 * Without the live model (no WebGL2) they still render, disabled, with a line
 * that says why.
 */

const HEIGHT_PRESETS: { label: string; value: number }[] = [
  { label: "Below", value: -12 },
  { label: "Edge-on", value: 0 },
  { label: "Above", value: 30 },
];

function heightWords(value: number): string {
  if (value === 0) return "edge-on";
  return value > 0 ? `${value}° above the disk` : `${-value}° below the disk`;
}

function NoModelNote({ failed }: { failed: boolean }) {
  if (!failed) return null;
  return (
    <p className="mt-2 text-xs text-muted-foreground" data-no-model="">
      The live model needs WebGL2. The drawing shows the default view.
    </p>
  );
}

export function HeightControl() {
  const stage = useStage();
  const id = useId();
  if (!stage) return null;
  const { height, setHeight, model } = stage;
  const failed = model === "failed";
  return (
    <div className={styles.control}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium">
          Your height above the disk
        </label>
        <output htmlFor={id} className={cn(styles.controlValue, "text-sm tabular-nums")}>
          {heightWords(height)}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={HEIGHT_MIN}
        max={HEIGHT_MAX}
        step={1}
        value={height}
        disabled={failed}
        onChange={(event) => setHeight(Number(event.target.value))}
        className={styles.range}
      />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Jump to a height">
        {HEIGHT_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            disabled={failed}
            aria-pressed={height === preset.value}
            onClick={() => setHeight(preset.value)}
            className={styles.chip}
          >
            {preset.label}
          </button>
        ))}
      </div>
      <NoModelNote failed={failed} />
    </div>
  );
}

const BEAMING: { value: Beaming; label: string; hint: string }[] = [
  { value: "off", label: "Off", hint: "as in the film" },
  { value: "soft", label: "Softened", hint: "g to the 1.3" },
  { value: "full", label: "Full", hint: "g to the 4th" },
];

export function BeamingControl() {
  const stage = useStage();
  const name = useId();
  if (!stage) return null;
  const { beaming, setBeaming, model } = stage;
  const failed = model === "failed";
  return (
    <fieldset className={styles.control} disabled={failed}>
      <legend className="mb-2 text-sm font-medium">Doppler beaming</legend>
      <div className={styles.segments}>
        {BEAMING.map((option) => (
          <label key={option.value} className={styles.segment}>
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={beaming === option.value}
              onChange={() => setBeaming(option.value)}
              className="sr-only"
            />
            <span className="text-sm font-medium">{option.label}</span>
            <span className="text-xs text-muted-foreground">{option.hint}</span>
          </label>
        ))}
      </div>
      <NoModelNote failed={failed} />
    </fieldset>
  );
}

/** A switch as a pressable chip: one job, its state in aria-pressed. */
function Toggle({
  pressed,
  onChange,
  label,
  disabled,
}: {
  pressed: boolean;
  onChange: (value: boolean) => void;
  label: string;
  disabled: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      disabled={disabled}
      onClick={() => onChange(!pressed)}
      className={styles.chip}
    >
      {label}
    </button>
  );
}

export function HideDiskControl() {
  const stage = useStage();
  if (!stage) return null;
  const failed = stage.model === "failed";
  return (
    <div className={styles.control}>
      <div className="flex flex-wrap gap-2">
        <Toggle
          pressed={stage.hideDisk}
          onChange={stage.setHideDisk}
          label="Hide the disk"
          disabled={failed}
        />
      </div>
      <NoModelNote failed={failed} />
    </div>
  );
}

export function LoopedControl() {
  const stage = useStage();
  if (!stage) return null;
  const failed = stage.model === "failed";
  return (
    <div className={styles.control}>
      <div className="flex flex-wrap gap-2">
        <Toggle
          pressed={stage.loopedOnly}
          onChange={stage.setLoopedOnly}
          label="Only the light that went round"
          disabled={failed}
        />
      </div>
      <NoModelNote failed={failed} />
    </div>
  );
}

const SHIFTS: { value: ColourShift; label: string; hint: string }[] = [
  { value: "off", label: "Off", hint: "as in the film" },
  { value: "soft", label: "Softened", hint: "this page" },
  { value: "physical", label: "Physical", hint: "full shift" },
];

export function ColourControl() {
  const stage = useStage();
  const name = useId();
  if (!stage) return null;
  const { shift, setShift, gravity, setGravity, model } = stage;
  const failed = model === "failed";
  return (
    <fieldset className={styles.control} disabled={failed}>
      <legend className="mb-2 text-sm font-medium">Colour shift</legend>
      <div className={styles.segments}>
        {SHIFTS.map((option) => (
          <label key={option.value} className={styles.segment}>
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={shift === option.value}
              onChange={() => setShift(option.value)}
              className="sr-only"
            />
            <span className="text-sm font-medium">{option.label}</span>
            <span className="text-xs text-muted-foreground">{option.hint}</span>
          </label>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Toggle
          pressed={gravity}
          onChange={setGravity}
          label="Gravity’s redshift"
          disabled={failed}
        />
      </div>
      <NoModelNote failed={failed} />
    </fieldset>
  );
}
