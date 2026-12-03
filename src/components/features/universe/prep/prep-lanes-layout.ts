/**
 * Geometry for the character timeline. Pure: everything is computed from props,
 * in viewBox units. The component in prep-lanes.tsx only draws the result.
 *
 * Sized to fit ONE screen (owner, 3 Dec 2026: "the tree needs scrolling on a
 * normal full screen"). The viewBox units are close to CSS pixels at 1440x900,
 * where the chart is drawn at about 0.9 scale. What keeps it short:
 * - lanes are PACKED: an earlier actor's run shares a row with the character's
 *   other lanes whenever their years (and the actor's name beside the run) do
 *   not overlap, so Mister Fantastic's four actors are one row, not four
 *   (58 lanes became 45 rows on the Doomsday cast);
 * - characters are told apart by alternating bands, not by gaps;
 * - the years are printed once, at the top; the slanted title names are gone
 *   (each stop names itself on hover, focus or tap).
 */
import type { BuilderHero, BuilderTitle, BuilderVersion } from "./prep-builder";

export const WIDTH = 940;
/** Left edge of the character names. */
export const ROLE_X = 4;
/** Right edge of the actor names in the gutter. */
export const ACTOR_X = 276;
/** Between the names and the axis: where one actor's lanes are tied together. */
export const RAIL_X = 284;
export const RAIL_STEP = 8;
export const RAIL_SLOTS = 3;
/** The time axis runs from here (January of the first year) ... */
export const AXIS_START = 312;
/** ... to here (the target date). The rest is room for the lanes to converge. */
export const AXIS_END = 876;
export const NODE_X = 918;
/** Width of the character names pinned over a chart that scrolls sideways (phones). */
export const PIN_WIDTH = 124;
/** One row of lanes. */
export const ROW = 17;
/** Baseline of the years above the lanes. */
export const YEAR_BASE = 13;
/** Top of the first row. */
export const TOP = 22;
export const FOOT = 8;
/** How far past its last title a lane that does not arrive runs before it stops. */
export const STUB = 8;
export const ROLE_MAX = 16;
export const ACTOR_MAX = 19;
/** Estimated advance of one character of an inline actor name (11.5px), in viewBox units. */
export const LABEL_CHAR = 6.6;
/** Space between a run and the actor name written beside it. */
export const LABEL_GAP = 6;
export const YEAR_STEP = 2;
export const DAY_MS = 86_400_000;
export const GLYPHS = 3;

export interface Stop {
  key: string;
  x: number;
  title: BuilderTitle;
}

/** Where a lane's actor name is written. */
export interface LaneLabel {
  /** "gutter": right-aligned in the name column; "before"/"after": beside the run. */
  place: "gutter" | "before" | "after";
  x: number;
  text: string;
}

export interface Lane {
  key: string;
  version: BuilderVersion;
  /** Lane index in drawing order (drives the staggered entrance). */
  order: number;
  /** Row inside its character (0 is the character's first row). */
  slot: number;
  y: number;
  startX: number;
  /** The whole lane as one path: into the node, or to where it stops. */
  path: string;
  /** Only the bend into the node; null for a lane that does not arrive. */
  curve: string | null;
  /** Where a lane that does not arrive stops. */
  endX: number | null;
  /** The dotted guide from the axis start to this lane, when the lane owns the row's gutter. */
  guideX: number | null;
  label: LaneLabel;
  stops: Stop[];
}

export interface Group {
  hero: BuilderHero;
  /** Position in the drawing order, for the alternating bands. */
  index: number;
  top: number;
  height: number;
  rows: number;
  lanes: Lane[];
}

export interface TeamUp {
  key: string;
  x: number;
  y1: number;
  y2: number;
  heroIds: number[];
  title: BuilderTitle;
}

/** One actor with lanes under more than one character. */
export interface ActorLink {
  personId: number;
  actor: string;
  x: number;
  glyph: number;
  ys: number[];
}

export interface Chart {
  width: number;
  height: number;
  /** width / height, for the CSS that sizes the chart from the screen's height. */
  ratio: number;
  rows: number;
  nodeY: number;
  groups: Group[];
  teamUps: TeamUp[];
  links: ActorLink[];
  ticks: { year: number; x: number }[];
}

export const round = (value: number) => Math.round(value * 10) / 10;

export function dayTime(iso: string): number {
  return Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);
}

export function titleTime(title: BuilderTitle): number {
  const parsed = dayTime(title.date);
  return Number.isNaN(parsed) ? Date.UTC(title.year, 6, 1) : parsed;
}

export function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, Math.max(1, max - 1)).trimEnd()}…` : text;
}

/** A role name that fits the gutter: "Professor Charles Xavier" becomes "Professor Xavier". */
export function roleLabel(role: string): string {
  if (role.length <= ROLE_MAX) return role;
  const words = role.split(" ");
  const short = words.length >= 3 ? `${words[0]} ${words[words.length - 1]}` : role;
  return clip(short, ROLE_MAX);
}

export function glyphPath(kind: number, x: number, y: number): string {
  if (kind === 1) return `M${x},${y - 4.5} L${x + 4.5},${y + 3.5} L${x - 4.5},${y + 3.5} Z`;
  if (kind === 2) return `M${x - 3.5},${y - 3.5} h7 v7 h-7 Z`;
  return `M${x},${y - 5} L${x + 5},${y} L${x},${y + 5} L${x - 5},${y} Z`;
}

type Interval = readonly [number, number];

const overlaps = (row: readonly Interval[], [a, b]: Interval) =>
  row.some(([c, d]) => a < d && c < b);

interface Run {
  version: BuilderVersion;
  stops: Stop[];
  startX: number;
  lastX: number;
}

interface Placed {
  run: Run;
  slot: number;
  label: LaneLabel;
  guideX: number | null;
}

/**
 * Packs one character's runs into as few rows as possible. The run of the actor
 * in the target release comes first: row 0, its name in the gutter, its line on
 * to the node. Every other run goes into the first row where it fits with its
 * actor's name beside it (before the run, else after it), or in the gutter of a
 * new row. Rows are filled in order, so the result is deterministic.
 */
export function packRuns(runs: Run[]): Placed[] {
  const rows: Interval[][] = [];
  const gutters: boolean[] = [];
  const placed: Placed[] = [];
  const ordered = [...runs].sort((a, b) => {
    if (a.version.arrives !== b.version.arrives) return a.version.arrives ? -1 : 1;
    return a.startX - b.startX;
  });

  const newRow = (run: Run, span: Interval, name: string) => {
    rows.push([span]);
    gutters.push(true);
    placed.push({
      run,
      slot: rows.length - 1,
      label: { place: "gutter", x: ACTOR_X, text: name },
      guideX: run.startX,
    });
  };

  for (const run of ordered) {
    const name = clip(run.version.actor, ACTOR_MAX);
    if (run.version.arrives) {
      // Its dotted guide runs under anything placed before it, so only the line counts.
      newRow(run, [run.startX - 7, WIDTH], name);
      continue;
    }
    const endX = Math.min(AXIS_END - 4, run.lastX + STUB);
    const width = name.length * LABEL_CHAR;
    const beforeLabel = run.startX - LABEL_GAP;
    const candidates: { span: Interval; label: LaneLabel; ok: boolean; gutter?: boolean }[] = [
      {
        span: [beforeLabel - width - 4, endX + 4],
        label: { place: "before", x: round(beforeLabel), text: name },
        ok: beforeLabel - width >= AXIS_START + 2,
      },
      {
        span: [run.startX - 7, endX + LABEL_GAP + width + 4],
        label: { place: "after", x: round(endX + LABEL_GAP), text: name },
        ok: endX + LABEL_GAP + width <= AXIS_END,
      },
      {
        span: [AXIS_START, endX + 4],
        label: { place: "gutter", x: ACTOR_X, text: name },
        ok: true,
        gutter: true,
      },
    ];
    let done = false;
    for (let slot = 0; slot < rows.length && !done; slot += 1) {
      const row = rows[slot];
      if (!row) continue;
      for (const candidate of candidates) {
        if (!candidate.ok || (candidate.gutter && gutters[slot])) continue;
        if (overlaps(row, candidate.span)) continue;
        row.push(candidate.span);
        if (candidate.gutter) gutters[slot] = true;
        placed.push({
          run,
          slot,
          label: candidate.label,
          guideX: candidate.gutter ? run.startX : null,
        });
        done = true;
        break;
      }
    }
    if (!done) newRow(run, [AXIS_START, endX + 4], name);
  }
  return placed;
}

/**
 * A transit map of the characters. Time runs left to right. Each character is a
 * band of rows holding one lane per actor who has played it. The lane of the
 * actor in the target release bends into one node at the target date; the other
 * lanes stop after their last title. Every title is a stop, coloured by the
 * continuity it belongs to. A dashed tie on the left joins the rows of one actor
 * who appears under more than one character.
 */
export function layout(
  heroes: BuilderHero[],
  titles: Record<string, BuilderTitle>,
  targetDate: string
): Chart {
  const dated = heroes.map((hero, index) => {
    const versions = hero.versions.map((version) => {
      const stops = [...new Set(version.titleKeys)]
        .map((key) => titles[key])
        .filter((title): title is BuilderTitle => title !== undefined)
        .map((title) => ({ title, time: titleTime(title) }))
        .sort((a, b) => a.time - b.time);
      return { version, stops };
    });
    const firsts = versions.flatMap((entry) => entry.stops.slice(0, 1).map((stop) => stop.time));
    return {
      hero,
      index,
      versions,
      first: firsts.length > 0 ? Math.min(...firsts) : Number.POSITIVE_INFINITY,
    };
  });

  const times = dated.flatMap((item) =>
    item.versions.flatMap((entry) => entry.stops.map((stop) => stop.time))
  );
  const target = dayTime(targetDate);
  const end = Number.isNaN(target) ? (times.length > 0 ? Math.max(...times) : 0) : target;
  const startYear =
    times.length > 0
      ? new Date(Math.min(...times)).getUTCFullYear()
      : new Date(end).getUTCFullYear() - 1;
  const start = Date.UTC(startYear, 0, 1);
  const span = Math.max(DAY_MS, end - start);
  const scale = (time: number) =>
    round(AXIS_START + Math.min(1, Math.max(0, (time - start) / span)) * (AXIS_END - AXIS_START));

  // Most versions first: the characters people mix up lead. Then earliest first.
  const sorted = [...dated].sort((a, b) => {
    if (a.versions.length !== b.versions.length) return b.versions.length - a.versions.length;
    if (a.first !== b.first) return a.first < b.first ? -1 : 1;
    return a.index - b.index;
  });

  const packed = sorted.map((item) =>
    packRuns(
      item.versions.map((entry) => {
        const stops = entry.stops.map((stop) => ({
          key: stop.title.key,
          x: scale(stop.time),
          title: stop.title,
        }));
        const startX = stops[0]?.x ?? AXIS_END - 28;
        return {
          version: entry.version,
          stops,
          startX,
          lastX: stops[stops.length - 1]?.x ?? startX,
        };
      })
    )
  );
  const rowCount = packed.reduce(
    (sum, runs) => sum + Math.max(1, ...runs.map((run) => run.slot + 1)),
    0
  );
  const bodyHeight = rowCount * ROW;
  // Nudged off the row grid, so no lane is a perfectly flat path into the node.
  const nodeY = round(TOP + bodyHeight / 2 + 3);

  const groups: Group[] = [];
  let cursor = TOP;
  let order = 0;
  sorted.forEach((item, index) => {
    const runs = packed[index] ?? [];
    const rows = Math.max(1, ...runs.map((run) => run.slot + 1));
    const lanes: Lane[] = runs.map(({ run, slot, label, guideX }) => {
      const y = round(cursor + slot * ROW + ROW / 2);
      const key = `${item.hero.id}-${run.version.personId}`;
      const base = { key, version: run.version, order: order++, slot, y, startX: run.startX };
      if (run.version.arrives) {
        const bend = `C${AXIS_END + 30},${y} ${NODE_X - 30},${nodeY} ${NODE_X},${nodeY}`;
        return {
          ...base,
          path: `M${run.startX},${y} H${AXIS_END} ${bend}`,
          curve: `M${AXIS_END},${y} ${bend}`,
          endX: null,
          guideX,
          label,
          stops: run.stops,
        };
      }
      const endX = round(Math.min(AXIS_END - 4, run.lastX + STUB));
      return {
        ...base,
        path: `M${run.startX},${y} H${endX}`,
        curve: null,
        endX,
        guideX,
        label,
        stops: run.stops,
      };
    });
    groups.push({ hero: item.hero, index, top: cursor, height: rows * ROW, rows, lanes });
    cursor += rows * ROW;
  });

  // Team-ups only between lanes that reach the node; the rest would be noise.
  const shared = new Map<string, { stop: Stop; ys: number[]; heroIds: number[] }>();
  for (const group of groups) {
    for (const lane of group.lanes) {
      if (!lane.version.arrives) continue;
      for (const stop of lane.stops) {
        const entry = shared.get(stop.key);
        if (entry) {
          entry.ys.push(lane.y);
          entry.heroIds.push(group.hero.id);
        } else {
          shared.set(stop.key, { stop, ys: [lane.y], heroIds: [group.hero.id] });
        }
      }
    }
  }
  const teamUps: TeamUp[] = [...shared.values()]
    .filter((entry) => entry.heroIds.length >= 2)
    .map((entry) => ({
      key: entry.stop.key,
      x: entry.stop.x,
      y1: Math.min(...entry.ys),
      y2: Math.max(...entry.ys),
      heroIds: entry.heroIds,
      title: entry.stop.title,
    }))
    .sort((a, b) => a.x - b.x);

  // An actor in the target release who also has a lane under another character.
  const byActor = new Map<number, { actor: string; arrives: boolean; ys: number[] }>();
  for (const group of groups) {
    for (const lane of group.lanes) {
      const entry = byActor.get(lane.version.personId) ?? {
        actor: lane.version.actor,
        arrives: false,
        ys: [],
      };
      if (!entry.ys.includes(lane.y)) entry.ys.push(lane.y);
      entry.arrives = entry.arrives || lane.version.arrives;
      byActor.set(lane.version.personId, entry);
    }
  }
  const links: ActorLink[] = [...byActor.entries()]
    .filter(([, entry]) => entry.arrives && entry.ys.length >= 2)
    .map(([personId, entry], index) => ({
      personId,
      actor: entry.actor,
      x: RAIL_X + (index % RAIL_SLOTS) * RAIL_STEP,
      glyph: index % GLYPHS,
      ys: [...entry.ys].sort((a, b) => a - b),
    }));

  const endYear = new Date(end).getUTCFullYear();
  const ticks = Array.from(
    { length: Math.floor((endYear - startYear) / YEAR_STEP) + 1 },
    (_, index) => startYear + index * YEAR_STEP
  )
    .filter((year) => Date.UTC(year, 0, 1) <= end)
    .map((year) => ({ year, x: scale(Date.UTC(year, 0, 1)) }));

  const height = TOP + bodyHeight + FOOT;
  return {
    width: WIDTH,
    height,
    ratio: Math.round((WIDTH / height) * 1000) / 1000,
    rows: rowCount,
    nodeY,
    groups,
    teamUps,
    links,
    ticks,
  };
}
