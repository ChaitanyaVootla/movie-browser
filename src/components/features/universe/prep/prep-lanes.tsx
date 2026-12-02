import type { CSSProperties, KeyboardEvent } from "react";
import type { BuilderHero, BuilderTitle } from "./prep-builder";
import {
  ACTOR_MAX,
  ACTOR_X,
  AXIS_END,
  AXIS_START,
  FOOT,
  NAME_ANGLE,
  NAME_BASE,
  NODE_X,
  ROLE_X,
  WIDTH,
  YEAR_BASE,
  clip,
  glyphPath,
  layout,
  roleLabel,
} from "./prep-lanes-layout";
import styles from "./prep-lanes.module.css";

interface HeroLanesProps {
  heroes: BuilderHero[];
  titles: Record<string, BuilderTitle>;
  /** Continuity key → CSS colour. */
  colors: Record<string, string>;
  /** Chosen character ids. */
  selected: Set<number>;
  /** A continuity key: everything outside it is dimmed. */
  filter: string | null;
  onToggle: (id: number) => void;
  /** Caption of the node the arriving lanes run into, e.g. "Doomsday, December 18, 2026". */
  rootLabel: string;
  /** ISO date of the target film: the right end of the time axis. */
  targetDate: string;
}

export function HeroLanes({
  heroes,
  titles,
  colors,
  selected,
  filter,
  onToggle,
  rootLabel,
  targetDate,
}: HeroLanesProps) {
  const chart = layout(heroes, titles, targetDate);
  const bottom = chart.height - FOOT;
  const chosen = chart.groups
    .filter((group) => selected.has(group.hero.id))
    .flatMap((group) => group.lanes);
  const outside = (title: BuilderTitle) => filter !== null && title.continuity !== filter;

  function onKey(event: KeyboardEvent<SVGGElement>, id: number) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onToggle(id);
    }
  }

  return (
    <svg
      className={styles.lanes}
      viewBox={`0 0 ${WIDTH} ${chart.height}`}
      role="group"
      aria-label="The characters as a timeline. Each character has one lane per actor who has played it. Choose characters to build the list."
    >
      <g aria-hidden="true">
        {chart.ticks.map((tick) => (
          <line
            key={tick.year}
            className={styles.yearLine}
            x1={tick.x}
            x2={tick.x}
            y1={YEAR_BASE + 6}
            y2={bottom + 6}
          />
        ))}
        {chart.names.map((name) => (
          <line
            key={name.key}
            className={styles.nameLeader}
            x1={name.x}
            x2={name.x}
            y1={NAME_BASE + 2}
            y2={name.y}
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
        {/* The chart is tall: the years again at the foot. */}
        {chart.ticks.map((tick) => (
          <text
            key={tick.year}
            className={styles.yearText}
            x={tick.x}
            y={bottom + 26}
            textAnchor="middle"
          >
            {tick.year}
          </text>
        ))}
        {chart.names.map((name) => (
          <text
            key={name.key}
            className={styles.nameText}
            x={name.x + 2}
            y={NAME_BASE - 4}
            transform={`rotate(${NAME_ANGLE} ${name.x + 2} ${NAME_BASE - 4})`}
          >
            {name.text}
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
        const actors = group.lanes.map((lane) => lane.version.actor);
        const summary =
          actors.length > 1 ? `played by ${actors.length} actors: ${actors.join(", ")}` : actors[0];
        const firstLane = group.lanes[0];
        return (
          <g key={hero.id} className={styles.group} data-on={on}>
            <g
              className={styles.groupToggle}
              role="button"
              tabIndex={0}
              aria-pressed={on}
              aria-label={`${hero.role}, ${summary}`}
              onClick={() => onToggle(hero.id)}
              onKeyDown={(event) => onKey(event, hero.id)}
            >
              <title>{`${hero.role}, ${summary}`}</title>
              <rect
                className={styles.groupHit}
                x={1}
                y={group.top + 1}
                width={AXIS_END - 1}
                height={group.height - 2}
                rx={4}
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
                const arrives = lane.version.arrives;
                const dim = filter !== null && !lane.stops.some((stop) => !outside(stop.title));
                return (
                  <g
                    key={lane.key}
                    className={styles.lane}
                    data-arrives={arrives}
                    data-dim={dim}
                    style={{ "--row": lane.row } as CSSProperties}
                  >
                    {lane.startX - 10 > AXIS_START && (
                      <line
                        className={styles.laneGuide}
                        x1={AXIS_START}
                        x2={lane.startX - 10}
                        y1={lane.y}
                        y2={lane.y}
                      />
                    )}
                    <text
                      className={styles.actorLabel}
                      x={ACTOR_X}
                      y={lane.y}
                      textAnchor="end"
                      dominantBaseline="central"
                    >
                      {clip(lane.version.actor, ACTOR_MAX)}
                    </text>
                    <path className={styles.laneLine} d={lane.path} pathLength={1} />
                    {lane.endX !== null && (
                      <line
                        className={styles.laneEnd}
                        x1={lane.endX}
                        x2={lane.endX}
                        y1={lane.y - 6}
                        y2={lane.y + 6}
                      />
                    )}
                  </g>
                );
              })}
            </g>
            {/* Stops sit outside the toggle, so following one never also picks the character. */}
            {group.lanes.map((lane) =>
              lane.stops.map((stop) => {
                const name = `${stop.title.title} (${stop.title.year}), ${lane.version.actor} as ${hero.role}`;
                return (
                  <a
                    key={`${lane.key}-${stop.key}`}
                    className={styles.stop}
                    href={stop.title.href}
                    tabIndex={-1}
                    aria-label={name}
                    data-dim={outside(stop.title)}
                    style={
                      {
                        "--row": lane.row,
                        "--c": colors[stop.title.continuity] ?? "currentColor",
                      } as CSSProperties
                    }
                  >
                    <title>{name}</title>
                    <circle className={styles.stopHit} cx={stop.x} cy={lane.y} r={8} />
                    <circle
                      className={styles.stopDot}
                      data-kind={stop.title.isMovie ? "movie" : "series"}
                      cx={stop.x}
                      cy={lane.y}
                      r={on ? 5.5 : 4.5}
                    />
                  </a>
                );
              })
            )}
          </g>
        );
      })}

      {/* One actor, more than one character: a dashed tie with the same mark on each lane. */}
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
        <line
          className={styles.rootLeader}
          x1={NODE_X}
          x2={NODE_X}
          y1={chart.nodeY + 16}
          y2={chart.height - 30}
        />
        <circle className={styles.rootRing} cx={NODE_X} cy={chart.nodeY} r={15} />
        <circle className={styles.rootNode} cx={NODE_X} cy={chart.nodeY} r={8} />
        <text className={styles.rootText} x={WIDTH - 10} y={chart.height - 10} textAnchor="end">
          {rootLabel}
        </text>
      </g>
    </svg>
  );
}
