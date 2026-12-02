/**
 * SPIKE: geometry for the character timeline. Pure: everything is computed from
 * props, in viewBox units. The component in prep-lanes.tsx only draws the result.
 */
import type { BuilderHero, BuilderTitle, BuilderVersion } from "./prep-builder";

export const WIDTH = 1400;
/** Left edge of the character names. */
export const ROLE_X = 4;
/** Right edge of the actor names. */
export const ACTOR_X = 340;
/** Between the names and the axis: where one actor's lanes are tied together. */
export const RAIL_X = 352;
export const RAIL_STEP = 10;
export const RAIL_SLOTS = 3;
/** The time axis runs from here (January of the first year) ... */
export const AXIS_START = 384;
/** ... to here (the target date). The rest is room for the lanes to converge. */
export const AXIS_END = 1284;
export const NODE_X = 1362;
export const ROW = 25;
/** Space between two characters. */
export const GROUP_GAP = 9;
/** Baseline of the slanted title names above the axis. */
export const NAME_BASE = 140;
export const YEAR_BASE = 166;
/** Top of the first lane. */
export const TOP = 182;
export const FOOT = 62;
/** How far past its last title a lane that does not arrive runs before it stops. */
export const STUB = 12;
export const NAME_ANGLE = -32;
export const NAME_COUNT = 5;
/** Two title names closer than this would collide. */
export const NAME_GAP = 40;
/** Estimated advance of one character of a title name, in viewBox units. */
export const NAME_CHAR = 9.4;
export const NAME_MAX = 24;
export const ROLE_MAX = 17;
export const ACTOR_MAX = 20;
export const YEAR_STEP = 2;
export const DAY_MS = 86_400_000;
export const GLYPHS = 3;

export interface Stop {
  key: string;
  x: number;
  title: BuilderTitle;
}

export interface Lane {
  key: string;
  version: BuilderVersion;
  row: number;
  y: number;
  startX: number;
  /** The whole lane as one path: into the node, or to where it stops. */
  path: string;
  /** Only the bend into the node; null for a lane that does not arrive. */
  curve: string | null;
  /** Where a lane that does not arrive stops. */
  endX: number | null;
  stops: Stop[];
}

export interface Group {
  hero: BuilderHero;
  top: number;
  height: number;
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
  height: number;
  nodeY: number;
  groups: Group[];
  teamUps: TeamUp[];
  links: ActorLink[];
  ticks: { year: number; x: number }[];
  names: { key: string; x: number; y: number; text: string }[];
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
  if (kind === 1) return `M${x},${y - 5} L${x + 5},${y + 4} L${x - 5},${y + 4} Z`;
  if (kind === 2) return `M${x - 4},${y - 4} h8 v8 h-8 Z`;
  return `M${x},${y - 5.5} L${x + 5.5},${y} L${x},${y + 5.5} L${x - 5.5},${y} Z`;
}

/**
 * A transit map of the characters. Time runs left to right. Each character is a
 * group of lanes, one per actor who has played it. The lane of the actor in the
 * target release comes first and bends into one node at the target date; the other
 * lanes stop after their last title. Every title is a stop, coloured by the
 * continuity it belongs to. A dashed tie on the left joins the lanes of one actor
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

  const laneCount = sorted.reduce((sum, item) => sum + item.versions.length, 0);
  const bodyHeight = laneCount * ROW + Math.max(0, sorted.length - 1) * GROUP_GAP;
  // Nudged off the lane grid, so no lane is a perfectly flat path into the node.
  const nodeY = round(TOP + bodyHeight / 2 + 3);

  const groups: Group[] = [];
  let cursor = TOP;
  let row = 0;
  for (const item of sorted) {
    const top = cursor;
    const lanes: Lane[] = [];
    for (const entry of item.versions) {
      const y = cursor + ROW / 2;
      const stops = entry.stops.map((stop) => ({
        key: stop.title.key,
        x: scale(stop.time),
        title: stop.title,
      }));
      const startX = stops[0]?.x ?? AXIS_END - 28;
      const lastX = stops[stops.length - 1]?.x ?? startX;
      const key = `${item.hero.id}-${entry.version.personId}`;
      if (entry.version.arrives) {
        const bend = `C${AXIS_END + 44},${y} ${NODE_X - 44},${nodeY} ${NODE_X},${nodeY}`;
        lanes.push({
          key,
          version: entry.version,
          row,
          y,
          startX,
          path: `M${startX},${y} H${AXIS_END} ${bend}`,
          curve: `M${AXIS_END},${y} ${bend}`,
          endX: null,
          stops,
        });
      } else {
        const endX = round(Math.min(AXIS_END - 4, lastX + STUB));
        lanes.push({
          key,
          version: entry.version,
          row,
          y,
          startX,
          path: `M${startX},${y} H${endX}`,
          curve: null,
          endX,
          stops,
        });
      }
      cursor += ROW;
      row += 1;
    }
    groups.push({ hero: item.hero, top, height: cursor - top, lanes });
    cursor += GROUP_GAP;
  }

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
      entry.ys.push(lane.y);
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

  // Name the most shared titles, skipping any that would sit on top of another name.
  const slant = Math.cos((Math.abs(NAME_ANGLE) * Math.PI) / 180);
  const names = [...teamUps]
    .sort((a, b) => b.heroIds.length - a.heroIds.length || a.x - b.x)
    .reduce<TeamUp[]>(
      (placed, candidate) =>
        placed.length < NAME_COUNT &&
        placed.every((other) => Math.abs(other.x - candidate.x) >= NAME_GAP)
          ? [...placed, candidate]
          : placed,
      []
    )
    .map((teamUp) => ({
      key: teamUp.key,
      x: teamUp.x,
      y: teamUp.y1,
      text: clip(
        teamUp.title.title,
        Math.min(NAME_MAX, Math.floor((WIDTH - 10 - teamUp.x) / (NAME_CHAR * slant)))
      ),
    }));

  const endYear = new Date(end).getUTCFullYear();
  const ticks = Array.from(
    { length: Math.floor((endYear - startYear) / YEAR_STEP) + 1 },
    (_, index) => startYear + index * YEAR_STEP
  )
    .filter((year) => Date.UTC(year, 0, 1) <= end)
    .map((year) => ({ year, x: scale(Date.UTC(year, 0, 1)) }));

  return {
    height: TOP + bodyHeight + FOOT,
    nodeY,
    groups,
    teamUps,
    links,
    ticks,
    names,
  };
}
