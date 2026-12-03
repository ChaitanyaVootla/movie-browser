import { Big_Shoulders } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import { PAGE_PADDING_X } from "@/lib/design";
import { breadcrumbList } from "@/lib/seo/jsonld";
import { UNIVERSES, type PrepUniverse } from "@/lib/universes";
import { tmdbImage } from "@/lib/universes/format";
import { cn } from "@/lib/utils";
import { getPrepData } from "@/server/services/universes/prep";
import { Countdown } from "../guide/countdown";
import {
  PrepBuilder,
  type BuilderContinuity,
  type BuilderHero,
  type BuilderTitle,
} from "./prep-builder";
import { FacesSection, RolesSection } from "./prep-explainers";
import { isScreenVersion, shortRole } from "./prep-model";
import styles from "./prep.module.css";

const display = Big_Shoulders({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-universe-display",
});

/**
 * One colour per continuity, in curated order. Data-viz tokens only, and no green:
 * green is the page's own colour and means "in the target release".
 */
const CONTINUITY_COLORS = ["var(--viz-1)", "var(--viz-2)", "var(--viz-4)", "var(--viz-5)"];

function longDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00Z`));
}

const focusRing =
  "rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

export async function PrepPage({ universe }: { universe: PrepUniverse }) {
  const data = await getPrepData(universe);
  const { from, to } = data.yearRange;
  const span = Math.max(1, to - from);

  const titles: Record<string, BuilderTitle> = {};
  for (const title of Object.values(data.titles)) {
    titles[title.key] = {
      key: title.key,
      title: title.title,
      year: title.year,
      date: title.date,
      href: title.href,
      posterUrl: tmdbImage(title.posterPath, "w185"),
      isMovie: title.mediaType === "movie",
      runtime: title.runtime,
      continuity: title.continuityKey,
    };
  }

  // Only the continuities somebody on the page appears in get a colour and a pill.
  const usedContinuities = new Set(Object.values(data.titles).map((title) => title.continuityKey));
  const continuities: BuilderContinuity[] = data.continuities
    .map((continuity, index) => ({
      ...continuity,
      color: CONTINUITY_COLORS[index % CONTINUITY_COLORS.length] ?? "var(--viz-1)",
    }))
    .filter((continuity) => usedContinuities.has(continuity.key));

  const heroes: BuilderHero[] = data.characters.flatMap((character) => {
    const own = character.versions.find((version) => version.isDoomsdayActor);
    if (!own) return [];
    return [
      {
        id: character.id,
        role: shortRole(character.character),
        actor: own.name,
        portraitUrl: tmdbImage(own.profilePath, "w342"),
        // Voice roles and younger selves are listed on the cards, not drawn as lanes.
        versions: character.versions.filter(isScreenVersion).map((version) => ({
          personId: version.personId,
          actor: version.name,
          arrives: version.isDoomsdayActor,
          titleKeys: version.appearances.map((a) => a.titleKey),
        })),
        otherRoles: character.otherRoles.map((role) => ({
          role: shortRole(role.character),
          titleKeys: role.appearances.map((a) => a.titleKey),
        })),
        marks: own.appearances.flatMap((a) => {
          const title = data.titles[a.titleKey];
          return title ? [{ x: (title.year - from) / span, kind: title.mediaType }] : [];
        }),
      },
    ];
  });

  const defaultIds = heroes
    .filter((hero) =>
      hero.versions.some((version) => version.arrives && version.titleKeys.length > 0)
    )
    .slice(0, 3)
    .map((hero) => hero.id);
  const wallFaces = heroes
    .map((hero) => hero.portraitUrl)
    .filter((url): url is string => url !== null)
    .slice(0, 14);
  // Each cast member's road: everything they did in the catalogue, whoever they played.
  const roads = data.characters.flatMap((character) => {
    const own = character.versions.find((version) => version.isDoomsdayActor);
    const appearances = [
      ...(own?.appearances ?? []),
      ...character.otherRoles.flatMap((role) => role.appearances),
    ]
      .filter((appearance) => data.titles[appearance.titleKey] !== undefined)
      .sort((x, y) =>
        (data.titles[x.titleKey]?.date ?? "").localeCompare(data.titles[y.titleKey]?.date ?? "")
      );
    return own && appearances.length > 0 ? [{ character, own, appearances }] : [];
  });
  const others = UNIVERSES.filter((other) => other.slug !== universe.slug);
  const path = `/universe/${universe.slug}`;

  const jsonLd = breadcrumbList([
    { name: "Home", path: "/" },
    { name: "Universes" },
    { name: universe.name },
  ]);

  return (
    <div className={cn(styles.page, display.variable, "dark text-foreground")}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header
        className={cn(
          styles.hero,
          PAGE_PADDING_X,
          "space-y-5 pt-[calc(env(safe-area-inset-top,0px)+1.5rem)] md:pt-24"
        )}
        data-hero-root
      >
        <h1 aria-label={`${universe.name}: ${universe.headline}`}>
          {/* The title is cut out of the cast's faces. */}
          <span className={styles.marquee} aria-hidden="true">
            <span className={styles.wall}>
              {wallFaces.map((url) => (
                <span key={url} className={styles.wallFace}>
                  <Image
                    src={url}
                    alt=""
                    fill
                    priority
                    sizes="10vw"
                    unoptimized
                    className="object-cover"
                  />
                </span>
              ))}
            </span>
            <span className={styles.title}>{universe.wordmark}</span>
            <span className={styles.titleEdge} data-text={universe.wordmark} />
          </span>
          <span
            className="mt-4 block text-xl font-semibold tracking-tight md:text-2xl"
            aria-hidden="true"
          >
            {universe.headline}
          </span>
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-white/75 md:text-base">
          {universe.intro}
        </p>
        <Countdown
          date={universe.target.date}
          label={universe.target.label}
          fallback={`${universe.target.label} opens ${longDate(universe.target.date)}`}
        />
      </header>

      <div className={cn(PAGE_PADDING_X, "space-y-20 pb-12 pt-14 md:space-y-28 md:pt-20")}>
        {heroes.length > 0 ? (
          <PrepBuilder
            heroes={heroes}
            titles={titles}
            continuities={continuities}
            defaultIds={defaultIds}
            path={path}
            label={universe.target.label}
            wordmark={universe.wordmark}
            rootLabel={`${universe.wordmark}, ${longDate(universe.target.date)}`}
            targetDate={universe.target.date}
          >
            <FacesSection
              characters={data.characters}
              titles={data.titles}
              continuities={continuities}
              wordmark={universe.wordmark}
            />
            <RolesSection
              characters={data.characters}
              titles={data.titles}
              continuities={continuities}
              wordmark={universe.wordmark}
            />
          </PrepBuilder>
        ) : (
          <p className="text-sm text-muted-foreground">
            The cast list could not be loaded. Reload the page to try again.
          </p>
        )}

        <section aria-labelledby="roads-heading" className="space-y-6">
          <div className="space-y-2">
            <h2 id="roads-heading" className={styles.sectionTitle}>
              Every road to Doomsday
            </h2>
            <p className="max-w-2xl text-sm text-white/75">
              Each cast member&apos;s earlier appearances in these films and series, oldest first,
              with the role as credited.
            </p>
          </div>
          <div className="grid gap-x-10 md:grid-cols-2">
            {roads.map(({ character, own, appearances }) => (
              <details key={character.id} className={cn(styles.road, "border-t border-white/10")}>
                <summary className="flex min-h-12 items-center justify-between gap-4 py-2">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">
                      {shortRole(character.character)}
                    </span>
                    <span className="block truncate text-xs font-medium text-muted-foreground">
                      {own.name}, {appearances.length}{" "}
                      {appearances.length === 1 ? "title" : "titles"}
                    </span>
                  </span>
                  <span
                    className={cn(styles.roadMark, "text-xl leading-none text-muted-foreground")}
                    aria-hidden="true"
                  >
                    +
                  </span>
                </summary>
                <ol className="space-y-1.5 pb-4">
                  {appearances.map((appearance) => {
                    const title = data.titles[appearance.titleKey];
                    if (!title) return null;
                    return (
                      <li
                        key={`${appearance.titleKey}-${appearance.character ?? ""}`}
                        className="text-sm"
                      >
                        <Link
                          href={title.href}
                          prefetch={false}
                          className={cn(
                            focusRing,
                            "font-medium underline-offset-4 hover:underline"
                          )}
                        >
                          {title.title}
                        </Link>{" "}
                        <span className="text-muted-foreground">
                          ({title.year}){appearance.character ? `, as ${appearance.character}` : ""}
                        </span>
                      </li>
                    );
                  })}
                </ol>
                <p className="pb-4 text-xs">
                  <Link
                    href={own.href}
                    prefetch={false}
                    className={cn(focusRing, styles.who, "underline-offset-4 hover:underline")}
                  >
                    Everything {own.name} has been in
                  </Link>
                </p>
              </details>
            ))}
          </div>
        </section>

        <nav aria-label="More to explore" className="space-y-5">
          <h2 className={styles.sectionTitle}>More to explore</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((other) => (
              <li key={other.slug}>
                <Link
                  href={`/universe/${other.slug}`}
                  className="block rounded-xl border border-border bg-card p-4 transition-colors hover:border-white/25 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <span className="block text-lg font-semibold">{other.name}</span>
                  <span className="block text-sm text-muted-foreground">{other.headline}</span>
                </Link>
              </li>
            ))}
            <li>
              <Link
                href="/year/2026"
                className="block rounded-xl border border-border bg-card p-4 transition-colors hover:border-white/25 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <span className="block text-lg font-semibold">2026 in film and TV</span>
                <span className="block text-sm text-muted-foreground">
                  The year, month by month
                </span>
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </div>
  );
}
