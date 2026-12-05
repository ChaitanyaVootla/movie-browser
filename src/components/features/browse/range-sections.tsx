"use client";

/**
 * The filters that are ranges: release year, score, length. Each one gives a
 * quick pick (decade, "7+", "Under 90 min"), a two-handle slider for a range
 * of your own, and exact number inputs. All three write the same params, so
 * they always agree: a chip lights up when the slider lands on its range.
 */
import { Input } from "@/components/ui/input";
import {
  DECADE_CHOICES,
  SCORE_CHOICES,
  VOTE_CHOICES,
  runtimeChoices,
} from "@/lib/browse/options";
import {
  clean,
  dateWindow,
  decadeKey,
  runtimeKey,
  scoreRange,
  setRuntime,
  setRuntimeRange,
  setScore,
  setYears,
  yearRange,
  type BrowseParams,
} from "@/lib/browse/state";
import { yearsPhrase } from "@/lib/browse/describe";
import { FilterChip, FilterSection, ScaleSelect, SubLabel } from "./primitives";
import { RangeSlider } from "./range-slider";

interface SectionProps {
  params: BrowseParams;
  onChange: (next: BrowseParams) => void;
}

/** The earliest year the slider reaches; earlier titles are "Any". */
const FIRST_YEAR = 1920;

// ------------------------------------------------------------ years

export function YearsSection({ params, onChange, maxYear }: SectionProps & { maxYear: number }) {
  const { gte, lte } = yearRange(params);
  const window = dateWindow(params);
  const decade = decadeKey(params);

  return (
    <FilterSection
      title="Release year"
      summary={yearsPhrase(params, null)}
      onClear={() => onChange(setYears(params))}
      defaultOpen
    >
      <div className="flex flex-wrap gap-2">
        {DECADE_CHOICES.map((d) => (
          <FilterChip
            key={d.key}
            selected={decade === d.key}
            onClick={() =>
              onChange(decade === d.key ? setYears(params) : setYears(params, d.gte, d.lte))
            }
          >
            {d.label}
          </FilterChip>
        ))}
      </div>
      {(window.from || window.to) && (
        <p className="text-xs text-muted-foreground">
          Showing a set window of dates. Pick a decade or drag the years to replace it.
        </p>
      )}
      <RangeSlider
        label="Release year"
        min={FIRST_YEAR}
        max={maxYear}
        step={1}
        low={gte}
        high={lte}
        format={String}
        openLabel={{ low: `Before ${FIRST_YEAR + 1}`, high: "Latest" }}
        onCommit={(a, b) => onChange(setYears(params, a, b))}
      />
      <NumberRange
        labels={["From year", "To year"]}
        low={gte}
        high={lte}
        min={1870}
        max={maxYear}
        onCommit={(a, b) => onChange(setYears(params, a, b))}
      />
    </FilterSection>
  );
}

// ------------------------------------------------------------ rating

export function RatingSection({ params, onChange }: SectionProps) {
  const set = (patch: Partial<BrowseParams>) => onChange(clean({ ...params, ...patch }));
  const { gte, lte } = scoreRange(params);
  const summary =
    [
      gte && lte !== undefined
        ? `Score ${gte} to ${lte}`
        : gte
          ? `Score ${gte}+`
          : lte !== undefined
            ? `Score up to ${lte}`
            : null,
      params["vote_count.gte"] ? `${params["vote_count.gte"].toLocaleString("en-US")}+ votes` : null,
      params["vote_count.lte"]
        ? `under ${params["vote_count.lte"].toLocaleString("en-US")} votes`
        : null,
    ]
      .filter(Boolean)
      .join(", ") || null;

  return (
    <FilterSection
      title="Rating"
      summary={summary}
      onClear={() =>
        set({
          "vote_average.gte": undefined,
          "vote_average.lte": undefined,
          "vote_count.gte": undefined,
          "vote_count.lte": undefined,
        })
      }
      defaultOpen
    >
      <SubLabel>Average score on TMDB</SubLabel>
      <ScaleSelect
        label="Minimum score"
        value={lte === undefined ? (gte ?? null) : null}
        options={SCORE_CHOICES}
        onChange={(v) => onChange(setScore(params, v ?? undefined, undefined))}
      />
      <RangeSlider
        label="Score"
        min={0}
        max={10}
        step={0.5}
        low={gte}
        high={lte}
        format={(v) => v.toFixed(1)}
        onCommit={(a, b) => onChange(setScore(params, a, b))}
      />
      <SubLabel>How many people rated it</SubLabel>
      <ScaleSelect
        label="Minimum votes"
        value={params["vote_count.gte"] ?? null}
        options={VOTE_CHOICES}
        onChange={(v) => set({ "vote_count.gte": v ?? undefined })}
      />
      <NumberRange
        labels={["At least (votes)", "At most (votes)"]}
        placeholders={["At least", "At most"]}
        low={params["vote_count.gte"]}
        high={params["vote_count.lte"]}
        min={0}
        max={10_000_000}
        onCommit={(a, b) => set({ "vote_count.gte": a || undefined, "vote_count.lte": b })}
      />
    </FilterSection>
  );
}

// ------------------------------------------------------------ length

export function LengthSection({ params, onChange }: SectionProps) {
  const isTv = params.media_type === "tv";
  const choices = runtimeChoices(params.media_type);
  const key = runtimeKey(params);
  const gte = params["with_runtime.gte"];
  const lte = params["with_runtime.lte"];
  const max = isTv ? 120 : 240;
  const summary =
    choices.find((c) => c.key === key)?.label ??
    (gte && lte ? `${gte} to ${lte} min` : gte ? `Over ${gte} min` : lte ? `Under ${lte} min` : null);

  return (
    <FilterSection
      title={isTv ? "Episode length" : "Length"}
      summary={summary}
      onClear={() => onChange(setRuntime(params, null))}
    >
      <div className="flex flex-wrap gap-2">
        {choices.map((c) => (
          <FilterChip
            key={c.key}
            selected={key === c.key}
            onClick={() => onChange(setRuntime(params, key === c.key ? null : c.key))}
          >
            {c.label}
          </FilterChip>
        ))}
      </div>
      <RangeSlider
        label={isTv ? "Episode length" : "Length"}
        min={0}
        max={max}
        step={5}
        low={gte}
        high={lte}
        format={minutes}
        openLabel={{ low: "Any", high: `${minutes(max)}+` }}
        onCommit={(a, b) => onChange(setRuntimeRange(params, a, b))}
      />
      <NumberRange
        labels={["At least (minutes)", "At most (minutes)"]}
        placeholders={["Min minutes", "Max minutes"]}
        low={gte}
        high={lte}
        min={0}
        max={1000}
        onCommit={(a, b) => onChange(setRuntimeRange(params, a, b))}
      />
    </FilterSection>
  );
}

function minutes(m: number): string {
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest ? `${h}h ${rest}m` : `${h}h`;
}

// ------------------------------------------------------------ exact inputs

/** Two whole-number inputs for an exact range; commits on Enter or leaving the field. */
function NumberRange({
  labels,
  placeholders = ["From", "To"],
  low,
  high,
  min,
  max,
  onCommit,
}: {
  labels: [string, string];
  placeholders?: [string, string];
  low?: number;
  high?: number;
  min: number;
  max: number;
  onCommit: (low: number | undefined, high: number | undefined) => void;
}) {
  const read = (raw: string): number | undefined | null => {
    if (raw.trim() === "") return undefined;
    const n = Number(raw);
    return Number.isInteger(n) && n >= min && n <= max ? n : null;
  };
  const commit = (which: 0 | 1, raw: string) => {
    const n = read(raw);
    if (n === null) return;
    let [a, b] = which === 0 ? [n, high] : [low, n];
    if (a !== undefined && b !== undefined && a > b) [a, b] = [b, a];
    if (a === low && b === high) return;
    onCommit(a, b);
  };
  return (
    <div className="flex items-center gap-2">
      {([0, 1] as const).map((which) => (
        <Input
          key={`${which}-${which === 0 ? (low ?? "") : (high ?? "")}`}
          type="number"
          inputMode="numeric"
          aria-label={labels[which]}
          placeholder={placeholders[which]}
          min={min}
          max={max}
          defaultValue={(which === 0 ? low : high) ?? ""}
          onBlur={(e) => commit(which, e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit(which, e.currentTarget.value);
          }}
          className="h-10 md:h-8 w-full text-sm"
        />
      ))}
    </div>
  );
}
