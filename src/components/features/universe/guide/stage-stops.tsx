import Image from "next/image";
import Link from "next/link";
import type { GuideUniverse } from "@/lib/universes";
import { tmdbImage } from "@/lib/universes/format";
import { cn, getMediaPath } from "@/lib/utils";
import { matchRoles, type HydratedEntry } from "@/server/services/universes/hydrate";
import { Countdown } from "./countdown";
import styles from "./guide.module.css";
import { SandStage } from "./sand-stage";

const MAX_RETURNING = 10;
/** On a phone the stop has to fit under the shape, so the list stops here. */
const MAX_RETURNING_PHONE = 6;

const copy = "text-sm leading-5 text-white/80 md:text-base md:leading-relaxed";
const rowLink =
  "group flex min-h-11 items-center gap-2 rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

function Portrait({ path, className }: { path: string | null; className: string }) {
  const src = tmdbImage(path, "w185");
  return (
    <span className={cn("relative shrink-0 overflow-hidden rounded-full bg-muted", className)}>
      {src && <Image src={src} alt="" fill sizes="32px" unoptimized className="object-cover" />}
    </span>
  );
}

/**
 * The three stops of the sand stage, as ordinary server-rendered sections.
 * `SandStage` pins them and puts the sand behind them when it can; when it
 * cannot they stay stacked. People and titles all come from the hydrated
 * entries; only the sentences are written here.
 */
export function StageStops({
  universe,
  entries,
  upcomingDate,
  today,
}: {
  universe: GuideUniverse;
  entries: HydratedEntry[];
  /** `universe.upcoming.date`, formatted for reading. */
  upcomingDate: string | null;
  /** ISO date the page was rendered on. */
  today: string;
}) {
  const { worm, duel, tellings, upcoming } = universe;
  if (!worm || !duel || !tellings || !upcoming || !upcomingDate) return null;
  const byKey = new Map(entries.map((entry) => [entry.key, entry]));

  const wormEntries = worm.entryKeys
    .map((key) => byKey.get(key))
    .filter((entry): entry is HydratedEntry => entry !== undefined);

  const duelRows = matchRoles(entries, tellings, duel.roles)
    .map((row) => ({
      name: row.name,
      faces: row.faces.flatMap((face, index) =>
        face ? [{ ...face, telling: tellings[index]?.label ?? "" }] : []
      ),
    }))
    .filter((row) => row.faces.length > 0);

  // Cast of the next film who are also credited in the films it follows.
  const earlierIds = new Set(
    universe.primer.entryKeys.flatMap((key) => (byKey.get(key)?.cast ?? []).map((member) => member.id))
  );
  const seen = new Set<number>();
  const returning = (byKey.get(upcoming.entryKey)?.cast ?? [])
    .filter((member) => {
      if (!earlierIds.has(member.id) || seen.has(member.id)) return false;
      seen.add(member.id);
      return true;
    })
    .slice(0, MAX_RETURNING);

  return (
    <SandStage label="The worm, the duel and Part Three">
      <section data-stop className={styles.stop} aria-labelledby="stop-worm-heading">
        <div className={styles.stopBody}>
          <h2 id="stop-worm-heading" className={styles.sectionTitle}>
            Shai-Hulud
          </h2>
          <p className={copy}>
            Shai-Hulud is the Fremen name for the sandworm. The largest are said to be over 400
            metres long. The worms are the source of the spice, and riding one is how a Fremen
            comes of age.
          </p>
          {wormEntries.length > 0 && (
            <div>
              <h3 className={styles.stopLabel}>On screen in</h3>
              <ul className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1">
                {wormEntries.map((entry) => {
                  const poster = tmdbImage(entry.posterPath, "w92");
                  return (
                    <li key={entry.key} className="min-w-0">
                      <Link href={entry.href} prefetch={false} className={rowLink}>
                        <span className="relative aspect-[2/3] w-7 shrink-0 overflow-hidden rounded-sm bg-muted">
                          {poster && (
                            <Image
                              src={poster}
                              alt=""
                              fill
                              sizes="28px"
                              unoptimized
                              className="object-cover"
                            />
                          )}
                        </span>
                        <span className="min-w-0">
                          <span className="line-clamp-2 text-xs leading-tight font-semibold underline-offset-4 group-hover:underline md:text-sm md:leading-tight">
                            {entry.displayTitle}
                          </span>
                          <span className="block text-[11px] font-medium text-white/60 tabular-nums md:text-xs">
                            {entry.releaseYear}
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </section>

      <section data-stop className={styles.stop} aria-labelledby="stop-duel-heading">
        <div className={styles.stopBody}>
          <h2 id="stop-duel-heading" className={styles.sectionTitle}>
            The duel
          </h2>
          <p className={copy}>
            A crysknife is ground from a sandworm&apos;s tooth. Paul&apos;s first kill is Jamis, in
            a formal duel, in Dune (2021). He fights Feyd-Rautha in front of the Emperor in Part
            Two, in the 1984 film and in the 2000 miniseries.
          </p>
          {duelRows.length > 0 && (
            <ul className="grid gap-2 md:gap-3">
              {duelRows.map((row) => (
                <li key={row.name}>
                  <h3 className={styles.stopLabel}>{row.name}</h3>
                  <ul className="mt-0.5 grid grid-cols-3 gap-2">
                    {row.faces.map((face) => (
                      <li key={face.telling} className="min-w-0">
                        <Link
                          href={face.href}
                          prefetch={false}
                          className={cn(rowLink, "gap-1.5 md:gap-2")}
                        >
                          <Portrait path={face.profilePath} className="size-7 md:size-9" />
                          <span className="min-w-0">
                            <span className="block text-[11px] leading-[1.2] font-semibold underline-offset-4 group-hover:underline md:text-sm md:leading-tight">
                              {face.name}
                            </span>
                            <span className="block text-[11px] leading-[1.2] text-white/60 md:text-xs">
                              {face.telling}
                            </span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section data-stop className={styles.stop} aria-labelledby="stop-next-heading">
        <div className={styles.stopBody}>
          <h2 id="stop-next-heading" className={styles.sectionTitle}>
            Part Three
          </h2>
          <p className={copy}>
            It adapts Dune Messiah, the second novel (1969). In the novel the story resumes about
            twelve years later. It {upcoming.date <= today ? "opened" : "opens"} on {upcomingDate}.
          </p>
          {returning.length > 0 && (
            <div>
              <h3 className={styles.stopLabel}>Back from the earlier films</h3>
              <ul className="mt-1 grid grid-cols-2 gap-x-3 gap-y-0.5">
                {returning.map((member, index) => (
                  <li
                    key={member.id}
                    className={cn("min-w-0", index >= MAX_RETURNING_PHONE && "hidden md:block")}
                  >
                    <Link
                      href={getMediaPath("person", member.id, member.name)}
                      prefetch={false}
                      className={rowLink}
                    >
                      <Portrait path={member.profilePath} className="size-8 md:size-9" />
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-semibold underline-offset-4 group-hover:underline md:text-sm">
                          {member.name}
                        </span>
                        {member.character && (
                          <span className="block truncate text-[11px] text-white/60 md:text-xs">
                            {member.character}
                          </span>
                        )}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div>
            <Countdown
              date={upcoming.date}
              label={upcoming.label}
              fallback={`${upcoming.label} opens ${upcomingDate}`}
            />
          </div>
        </div>
      </section>
    </SandStage>
  );
}
