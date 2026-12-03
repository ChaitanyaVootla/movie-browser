"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";
import type { BuilderContinuity, BuilderHero, BuilderTitle } from "./prep-builder";
import {
  ACTOR_X,
  AXIS_END,
  AXIS_START,
  NODE_X,
  PIN_WIDTH,
  ROLE_X,
  YEAR_BASE,
  glyphPath,
  roleLabel,
  type Chart,
  type Lane,
  type Stop,
} from "./prep-lanes-layout";
import { heroSummary, type StopViewerState } from "./prep-seen";
import { StopCard } from "./prep-stop-card";
import styles from "./prep-lanes.module.css";

interface HeroLanesProps {
  chart: Chart;
  /** Continuity key → its colour and short label. */
  continuities: Record<string, BuilderContinuity>;
  /** Chosen character ids. */
  selected: Set<number>;
  /** A continuity key: everything outside it is dimmed. */
  filter: string | null;
  onToggle: (id: number) => void;
  /** The viewer's state per title key; empty until the user store has hydrated. */
  states: Record<string, StopViewerState>;
  /** Title key → its position in the catch-up list (1-based); absent when not on it. */
  listIndex: Record<string, number>;
}

/** The stop whose card is open; `pinned` once tapped (touch) so the card stays. */
interface Active {
  heroId: number;
  laneKey: string;
  stopKey: string;
  pinned: boolean;
}

const stopId = (heroId: number, laneKey: string, stopKey: string) =>
  `${heroId}|${laneKey}|${stopKey}`;

/** A group's stops in reading order (left to right, then top to bottom). */
function groupStops(lanes: Lane[]): { lane: Lane; stop: Stop }[] {
  return lanes
    .flatMap((lane) => lane.stops.map((stop) => ({ lane, stop })))
    .sort((a, b) => a.stop.x - b.stop.x || a.lane.y - b.lane.y);
}

export function HeroLanes({
  chart,
  continuities,
  selected,
  filter,
  onToggle,
  states,
  listIndex,
}: HeroLanesProps) {
  const [active, setActive] = useState<Active | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  // The pointer that started the last press: a tap opens the card, a click follows the link.
  const pointerType = useRef<string>("mouse");
  const outside = (title: BuilderTitle) => filter !== null && title.continuity !== filter;
  const chosen = chart.groups
    .filter((group) => selected.has(group.hero.id))
    .flatMap((group) => group.lanes);

  // A pinned card closes on a tap anywhere else, or on Escape.
  useEffect(() => {
    if (!active?.pinned) return;
    const onDown = (event: globalThis.PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (cardRef.current?.contains(target)) return;
      if (target instanceof Element && target.closest("[data-stop]")) return;
      setActive(null);
    };
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setActive(null);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [active?.pinned]);

  function focusStop(id: string) {
    const nodes = svgRef.current?.querySelectorAll<SVGAElement>("[data-stop]") ?? [];
    [...nodes].find((node) => node.getAttribute("data-stop") === id)?.focus();
  }

  function focusGroup(heroId: number) {
    svgRef.current?.querySelector<SVGGElement>(`[data-toggle="${heroId}"]`)?.focus();
  }

  function onGroupKey(event: KeyboardEvent<SVGGElement>, hero: BuilderHero, lanes: Lane[]) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onToggle(hero.id);
    } else if (event.key === "ArrowRight") {
      const first = groupStops(lanes)[0];
      if (first) {
        event.preventDefault();
        focusStop(stopId(hero.id, first.lane.key, first.stop.key));
      }
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const index = chart.groups.findIndex((group) => group.hero.id === hero.id);
      const next = chart.groups[index + (event.key === "ArrowDown" ? 1 : -1)];
      if (next) {
        event.preventDefault();
        focusGroup(next.hero.id);
      }
    }
  }

  function onStopKey(event: KeyboardEvent<Element>, heroId: number, lanes: Lane[], id: string) {
    const order = groupStops(lanes).map(({ lane, stop }) => stopId(heroId, lane.key, stop.key));
    const at = order.indexOf(id);
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      const next = order[at + (event.key === "ArrowRight" ? 1 : -1)];
      if (next) focusStop(next);
      else if (event.key === "ArrowLeft") focusGroup(heroId);
    } else if (event.key === "Escape" || event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      setActive(null);
      focusGroup(heroId);
    }
  }

  function onStopClick(event: MouseEvent<Element>, next: Active) {
    if (pointerType.current === "mouse") return;
    // Touch and pen: the first tap opens the card (its link opens the title); a
    // second tap on the same stop follows the link.
    const same =
      active?.pinned && active.laneKey === next.laneKey && active.stopKey === next.stopKey;
    if (same) return;
    event.preventDefault();
    setActive({ ...next, pinned: true });
  }

  const onPointerDown = (event: PointerEvent) => {
    pointerType.current = event.pointerType;
  };

  const activeGroup = active
    ? chart.groups.find((group) => group.hero.id === active.heroId)
    : undefined;
  const activeLane = activeGroup?.lanes.find((lane) => lane.key === active?.laneKey);
  const activeStop = activeLane?.stops.find((stop) => stop.key === active?.stopKey);

  return (
    <div className={styles.scroller}>
      <div className={styles.canvas}>
        <svg
          ref={svgRef}
          className={styles.lanes}
          viewBox={`0 0 ${chart.width} ${chart.height}`}
          preserveAspectRatio="xMinYMin meet"
          role="group"
          aria-label="The characters as a timeline. Each character has one lane for every actor who has played it. Choose characters to build the list; press the right arrow on a character to go through its titles."
          onPointerDown={onPointerDown}
        >
          {chart.groups.map((group) => (
            <rect
              key={group.hero.id}
              className={styles.band}
              data-even={group.index % 2 === 0}
              x={0}
              y={group.top}
              width={AXIS_END}
              height={group.height}
              aria-hidden="true"
            />
          ))}

          <g aria-hidden="true">
            {chart.ticks.map((tick) => (
              <line
                key={tick.year}
                className={styles.yearLine}
                x1={tick.x}
                x2={tick.x}
                y1={YEAR_BASE + 4}
                y2={chart.height - 4}
              />
            ))}
            {chart.ticks.map((tick) => (
              <text
                key={tick.year}
                className={styles.yearText}
                x={tick.x}
                y={YEAR_BASE}
                textAnchor="middle"
              >
                {tick.year}
              </text>
            ))}
          </g>

          <g aria-hidden="true" className={styles.teamUps}>
            {chart.teamUps.map((teamUp) => (
              <line
                key={teamUp.key}
                className={styles.teamUp}
                data-on={teamUp.heroIds.some((id) => selected.has(id))}
                data-dim={outside(teamUp.title)}
                x1={teamUp.x}
                x2={teamUp.x}
                y1={teamUp.y1}
                y2={teamUp.y2}
              />
            ))}
          </g>

          {chart.groups.map((group) => {
            const { hero } = group;
            const on = selected.has(hero.id);
            const summary = heroSummary(hero, states);
            const firstLane = group.lanes.find((lane) => lane.slot === 0) ?? group.lanes[0];
            return (
              <g key={hero.id} className={styles.group} data-on={on}>
                <g
                  className={styles.groupToggle}
                  role="button"
                  tabIndex={0}
                  aria-pressed={on}
                  aria-label={summary}
                  data-toggle={hero.id}
                  onClick={() => onToggle(hero.id)}
                  onKeyDown={(event) => onGroupKey(event, hero, group.lanes)}
                >
                  <title>{summary}</title>
                  <rect
                    className={styles.groupHit}
                    x={1}
                    y={group.top + 0.5}
                    width={AXIS_END - 1}
                    height={group.height - 1}
                    rx={3}
                  />
                  {firstLane && (
                    <text
                      className={styles.roleLabel}
                      x={ROLE_X}
                      y={firstLane.y}
                      dominantBaseline="central"
                    >
                      {roleLabel(hero.role)}
                    </text>
                  )}
                  {group.lanes.map((lane) => {
                    const dim = filter !== null && !lane.stops.some((stop) => !outside(stop.title));
                    return (
                      <g
                        key={lane.key}
                        className={styles.lane}
                        data-arrives={lane.version.arrives}
                        data-dim={dim}
                        style={{ "--row": lane.order } as CSSProperties}
                      >
                        {lane.guideX !== null && lane.guideX - 8 > AXIS_START && (
                          <line
                            className={styles.laneGuide}
                            x1={AXIS_START}
                            x2={lane.guideX - 8}
                            y1={lane.y}
                            y2={lane.y}
                          />
                        )}
                        <text
                          className={
                            lane.label.place === "gutter" ? styles.actorLabel : styles.inlineLabel
                          }
                          x={lane.label.place === "gutter" ? ACTOR_X : lane.label.x}
                          y={lane.y}
                          textAnchor={lane.label.place === "after" ? "start" : "end"}
                          dominantBaseline="central"
                        >
                          {lane.label.text}
                        </text>
                        <path className={styles.laneLine} d={lane.path} pathLength={1} />
                        {lane.endX !== null && (
                          <line
                            className={styles.laneEnd}
                            x1={lane.endX}
                            x2={lane.endX}
                            y1={lane.y - 5}
                            y2={lane.y + 5}
                          />
                        )}
                      </g>
                    );
                  })}
                </g>
                {/* Stops sit outside the toggle, so opening one never also picks the character. */}
                {group.lanes.map((lane) =>
                  lane.stops.map((stop) => {
                    const id = stopId(hero.id, lane.key, stop.key);
                    const viewer = states[stop.title.key];
                    const name = `${stop.title.title} (${stop.title.year}), ${lane.version.actor} as ${hero.role}${
                      viewer?.state === "seen"
                        ? ", seen"
                        : viewer?.state === "started"
                          ? ", watching"
                          : ""
                    }`;
                    const next = { heroId: hero.id, laneKey: lane.key, stopKey: stop.key };
                    const isActive =
                      active?.laneKey === lane.key &&
                      active.stopKey === stop.key &&
                      active.heroId === hero.id;
                    const r = on ? 5 : 4.2;
                    return (
                      <a
                        key={id}
                        className={styles.stop}
                        href={stop.title.href}
                        tabIndex={-1}
                        aria-label={name}
                        data-stop={id}
                        data-dim={outside(stop.title)}
                        data-seen={viewer?.state ?? "unseen"}
                        data-active={isActive}
                        style={
                          {
                            "--row": lane.order,
                            "--c": continuities[stop.title.continuity]?.color ?? "currentColor",
                          } as CSSProperties
                        }
                        onPointerEnter={(event) => {
                          if (event.pointerType === "mouse" && !active?.pinned) {
                            setActive({ ...next, pinned: false });
                          }
                        }}
                        onPointerLeave={(event) => {
                          if (event.pointerType === "mouse" && !active?.pinned) setActive(null);
                        }}
                        onFocus={() => setActive({ ...next, pinned: false })}
                        onBlur={(event: FocusEvent<Element>) => {
                          const to = event.relatedTarget;
                          if (to instanceof Node && cardRef.current?.contains(to)) return;
                          if (!active?.pinned) setActive(null);
                        }}
                        onClick={(event) => onStopClick(event, { ...next, pinned: true })}
                        onKeyDown={(event) => onStopKey(event, hero.id, group.lanes, id)}
                      >
                        <circle className={styles.stopHit} cx={stop.x} cy={lane.y} r={8.5} />
                        <circle
                          className={styles.stopDot}
                          data-kind={stop.title.isMovie ? "movie" : "series"}
                          cx={stop.x}
                          cy={lane.y}
                          r={r}
                        />
                        {viewer?.state === "started" && (
                          <circle
                            className={styles.stopProgress}
                            cx={stop.x}
                            cy={lane.y}
                            r={r + 2.4}
                            pathLength={1}
                            strokeDasharray={`${Math.max(0.08, viewer.progress ?? 0.5)} 1`}
                            transform={`rotate(-90 ${stop.x} ${lane.y})`}
                          />
                        )}
                      </a>
                    );
                  })
                )}
              </g>
            );
          })}

          {/* One actor, more than one character: a dashed tie with the same mark on each row. */}
          <g className={styles.actorLinks}>
            {chart.links.map((link) => (
              <g key={link.personId}>
                <title>{`${link.actor} appears under ${link.ys.length} characters`}</title>
                <line
                  className={styles.actorTie}
                  x1={link.x}
                  x2={link.x}
                  y1={link.ys[0]}
                  y2={link.ys[link.ys.length - 1]}
                />
                {link.ys.map((y) => (
                  <path key={y} className={styles.actorGlyph} d={glyphPath(link.glyph, link.x, y)} />
                ))}
              </g>
            ))}
          </g>

          {/* Chosen lanes are redrawn over the bundle of bends, with a pulse running to the node. */}
          <g aria-hidden="true" className={styles.lanesOverlay}>
            {chosen.map((lane) =>
              lane.curve ? <path key={lane.key} className={styles.laneCurve} d={lane.curve} /> : null
            )}
            {chosen.map((lane) =>
              lane.curve ? (
                <path key={lane.key} className={styles.laneFlow} d={lane.path} pathLength={1} />
              ) : null
            )}
          </g>

          <g aria-hidden="true">
            <circle className={styles.rootRing} cx={NODE_X} cy={chart.nodeY} r={13} />
            <circle className={styles.rootNode} cx={NODE_X} cy={chart.nodeY} r={7} />
          </g>
        </svg>

        {/* Phones and tablets scroll the chart sideways: the character names stay
            pinned on the left, in a narrow column (the actors' names scroll away). */}
        <svg
          className={styles.gutter}
          viewBox={`0 0 ${PIN_WIDTH} ${chart.height}`}
          preserveAspectRatio="xMinYMin meet"
          aria-hidden="true"
          style={{ width: `${(PIN_WIDTH / chart.width) * 100}%` }}
        >
          <defs>
            <linearGradient id="prep-pin-fade" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0.82" stopColor="#000" stopOpacity="0.94" />
              <stop offset="1" stopColor="#000" stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect fill="url(#prep-pin-fade)" x={0} y={0} width={PIN_WIDTH} height={chart.height} />
          {chart.groups.map((group) => {
            const firstLane = group.lanes.find((lane) => lane.slot === 0) ?? group.lanes[0];
            return (
              <g key={group.hero.id} className={styles.group} data-on={selected.has(group.hero.id)}>
                <rect
                  className={styles.band}
                  data-even={group.index % 2 === 0}
                  x={0}
                  y={group.top}
                  width={PIN_WIDTH}
                  height={group.height}
                />
                {firstLane && (
                  <text className={styles.pinRole} x={ROLE_X} y={firstLane.y} dominantBaseline="central">
                    {roleLabel(group.hero.role)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {activeGroup && activeLane && activeStop && (
          <StopCard
            ref={cardRef}
            title={activeStop.title}
            who={`${activeLane.version.actor} as ${activeGroup.hero.role}`}
            continuity={continuities[activeStop.title.continuity]}
            listPosition={listIndex[activeStop.title.key] ?? null}
            left={activeStop.x / chart.width}
            top={activeLane.y / chart.height}
            pinned={active?.pinned ?? false}
            onClose={() => setActive(null)}
          />
        )}
      </div>
    </div>
  );
}
