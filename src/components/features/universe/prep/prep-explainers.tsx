import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { tmdbImage } from "@/lib/universes/format";
import { cn } from "@/lib/utils";
import type { BuilderContinuity } from "./prep-builder";
import {
  isScreenVersion,
  shortRole,
  yearsActive,
  type PrepAppearance,
  type PrepCharacter,
  type PrepTitle,
  type PrepVersion,
} from "./prep-model";
import styles from "./prep.module.css";

const focusRing =
  "rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

interface ExplainerProps {
  characters: PrepCharacter[];
  titles: Record<string, PrepTitle>;
  continuities: BuilderContinuity[];
  /** Short name of the target release, e.g. "Doomsday". */
  wordmark: string;
}

function Chips({ keys, continuities }: { keys: string[]; continuities: BuilderContinuity[] }) {
  return (
    <>
      {keys.map((key) => {
        const continuity = continuities.find((item) => item.key === key);
        if (!continuity) return null;
        return (
          <span
            key={key}
            className={styles.chip}
            style={{ "--c": continuity.color } as CSSProperties}
            title={continuity.label}
          >
            <span className={styles.chipDot} aria-hidden="true" />
            {continuity.short}
          </span>
        );
      })}
    </>
  );
}

function Portrait({ path, className }: { path: string | null; className?: string }) {
  const url = tmdbImage(path, "w185");
  return (
    <span className={cn(styles.facePortrait, className)}>
      {url && <Image src={url} alt="" fill sizes="64px" unoptimized className="object-cover" />}
    </span>
  );
}

function firstDate(appearances: PrepAppearance[], titles: Record<string, PrepTitle>): string {
  return titles[appearances[0]?.titleKey ?? ""]?.date ?? "9999";
}

/** "Dakota Goyo as Young Thor, 2011": a credit that is not another face for the role. */
function minorCredit(version: PrepVersion, titles: Record<string, PrepTitle>): string {
  const credited = version.variantName ?? version.appearances[0]?.character ?? null;
  const years = yearsActive(version.appearances, titles);
  return `${version.name}${credited ? ` as ${credited}` : ""}${years ? `, ${years}` : ""}`;
}

/** Characters that more than one actor has played on screen. */
export function FacesSection({ characters, titles, continuities, wordmark }: ExplainerProps) {
  const cards = characters
    .map((character) => ({
      character,
      faces: character.versions
        .filter(isScreenVersion)
        .sort((a, b) =>
          firstDate(a.appearances, titles).localeCompare(firstDate(b.appearances, titles))
        ),
      minor: character.versions.filter((version) => !isScreenVersion(version)),
    }))
    .filter((card) => card.faces.length >= 2)
    .sort((a, b) => b.faces.length - a.faces.length);
  if (cards.length === 0) return null;

  return (
    <section aria-labelledby="faces-heading" className="space-y-6">
      <div className="space-y-2">
        <h2 id="faces-heading" className={styles.sectionTitle}>
          One hero, more than one face
        </h2>
        <p className="max-w-2xl text-sm text-white/75">
          {cards.length} of the {characters.length} characters in {wordmark} have been played on
          screen by more than one actor. The coloured label is the film universe each actor appeared
          in.
        </p>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map(({ character, faces, minor }) => (
          <li key={character.id} className={styles.card}>
            <div className="flex items-baseline justify-between gap-3">
              <h3 className={styles.cardTitle}>{shortRole(character.character)}</h3>
              <span className="shrink-0 text-xs font-semibold text-muted-foreground tabular-nums">
                {faces.length} actors
              </span>
            </div>
            <ol className="space-y-3">
              {faces.map((version) => {
                const years = yearsActive(version.appearances, titles);
                return (
                  <li
                    key={version.personId}
                    className={styles.face}
                    data-current={version.isDoomsdayActor}
                  >
                    <Portrait path={version.profilePath} />
                    <span className="min-w-0 space-y-1">
                      <span className="flex flex-wrap items-baseline gap-x-2">
                        <Link
                          href={version.href}
                          prefetch={false}
                          className={cn(
                            focusRing,
                            "text-sm font-semibold underline-offset-4 hover:underline"
                          )}
                        >
                          {version.name}
                        </Link>
                        <span className="text-xs font-medium text-muted-foreground tabular-nums">
                          {years ?? "No earlier titles"}
                        </span>
                      </span>
                      {version.variantName && (
                        <span className="block text-xs font-medium text-muted-foreground">
                          As {version.variantName}
                        </span>
                      )}
                      <span className="flex flex-wrap items-center gap-1.5">
                        <Chips keys={version.continuityKeys} continuities={continuities} />
                        {version.isDoomsdayActor && (
                          <span className={styles.inBadge}>In {wordmark}</span>
                        )}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ol>
            {minor.length > 0 && (
              <p className="text-xs leading-relaxed text-muted-foreground">
                Also credited: {minor.map((version) => minorCredit(version, titles)).join("; ")}.
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Cast members who played a different character in the same catalogue. */
export function RolesSection({ characters, titles, continuities, wordmark }: ExplainerProps) {
  const cards = characters
    .filter((character) => character.otherRoles.length > 0)
    .sort(
      (a, b) =>
        b.otherRoles.reduce((sum, role) => sum + role.appearances.length, 0) -
        a.otherRoles.reduce((sum, role) => sum + role.appearances.length, 0)
    );
  if (cards.length === 0) return null;

  return (
    <section aria-labelledby="roles-heading" className="space-y-6">
      <div className="space-y-2">
        <h2 id="roles-heading" className={styles.sectionTitle}>
          One face, more than one hero
        </h2>
        <p className="max-w-2xl text-sm text-white/75">
          {cards.length} of the cast {cards.length === 1 ? "has" : "have"} also played a different
          character in these films and series.
        </p>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((character) => {
          const actor = character.versions.find((version) => version.isDoomsdayActor);
          if (!actor) return null;
          return (
            <li key={character.id} className={styles.card}>
              <div className="flex items-center gap-3">
                <Portrait path={actor.profilePath} className={styles.facePortraitLarge} />
                <div className="min-w-0 space-y-1">
                  <h3 className={styles.cardTitle}>
                    <Link
                      href={actor.href}
                      prefetch={false}
                      className={cn(focusRing, "underline-offset-4 hover:underline")}
                    >
                      {actor.name}
                    </Link>
                  </h3>
                  <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold">
                    {shortRole(character.character)}
                    <span className={styles.inBadge}>In {wordmark}</span>
                  </p>
                </div>
              </div>
              <ul className="space-y-4">
                {character.otherRoles.map((role) => {
                  const years = yearsActive(role.appearances, titles);
                  const now = characters
                    .find((other) => other.id === role.sameAs)
                    ?.versions.find((version) => version.isDoomsdayActor);
                  const nowRole = characters.find((other) => other.id === role.sameAs)?.character;
                  return (
                    <li key={role.character} className={styles.otherRole}>
                      <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                        <span className="font-semibold">{role.character}</span>
                        <span className="text-xs font-medium text-muted-foreground tabular-nums">
                          {years}
                        </span>
                      </p>
                      <p className="flex flex-wrap items-center gap-1.5">
                        <Chips keys={role.continuityKeys} continuities={continuities} />
                      </p>
                      {now && nowRole && (
                        <p className="text-xs font-medium text-muted-foreground">
                          {now.name} plays {shortRole(nowRole)} in {wordmark}.
                        </p>
                      )}
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {role.appearances.map((appearance, index) => {
                          const title = titles[appearance.titleKey];
                          if (!title) return null;
                          return (
                            <span key={appearance.titleKey}>
                              {index > 0 ? ", " : ""}
                              <Link
                                href={title.href}
                                prefetch={false}
                                className={cn(
                                  focusRing,
                                  styles.who,
                                  "underline-offset-4 hover:underline"
                                )}
                              >
                                {title.title}
                              </Link>{" "}
                              ({title.year})
                            </span>
                          );
                        })}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
