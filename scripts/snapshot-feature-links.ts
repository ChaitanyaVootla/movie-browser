/**
 * Snapshot: which movies, series and people each feature page refers to, and
 * what the home page shows in each page's preview panel.
 *
 * Title and person pages show a Spotlight banner, and the home page shows a
 * two-panel Spotlight section. Neither may call TMDB or run the feature services
 * while rendering (ISR, crawler traffic), so this script does that work once and
 * writes two static files:
 *
 *   src/lib/features/links.generated.ts   TMDB id -> feature ids (movie, series, person),
 *                                         plus FEATURE_PREVIEWS: per feature, the image
 *                                         paths and the figures its home panel shows
 *   scripts/lib/feature-routes.json       Spotlight URLs for scripts/generate-sitemap.js
 *   src/lib/features/scope-counts.generated.ts
 *                                         counted films per country and per language
 *                                         for the sitemap years (one TMDB call per
 *                                         scope per year, through the one-day cache:
 *                                         77 scopes x 3 years = 231 calls, 141 of
 *                                         them the year review's own). It decides
 *                                         which country and language pages go in the
 *                                         sitemap and which the directories link to.
 *   public/images/spotlight/*.webp + src/lib/features/spotlight-art.generated.ts
 *                                         each knockout panel's wall of stills or faces,
 *                                         composed into one image at 1x and 2x (image
 *                                         downloads only; scripts/lib/spotlight-art-compose.ts).
 *                                         Alone: npx tsx scripts/compose-spotlight-art.ts
 *
 * Run from the repo root after adding or changing a feature page, and before a
 * deploy while a year in review is still moving:
 *
 *   npx tsx scripts/snapshot-feature-links.ts
 *
 * It needs TMDB_API_KEY (.env or .env.local) and makes the same calls the pages
 * make, through the same one-day cache. It prints counts only, never the key.
 * If TMDB answers with nothing for a page, it stops and writes nothing.
 */
import { writeFileSync } from "node:fs";
import Module from "node:module";
import { join } from "node:path";
import { config } from "dotenv";

// The services are marked `server-only`, which throws outside a React Server
// build. Same shim as scripts/populate-postgres.ts; the services are loaded
// with `await import()` below so this runs first.
const moduleProto = Module.prototype as unknown as { require: (id: string) => unknown };
const originalRequire = moduleProto.require;
moduleProto.require = function patchedRequire(this: unknown, id: string): unknown {
  if (id === "server-only") return {};
  return originalRequire.apply(this, [id]);
};

config({ quiet: true });
config({ path: ".env.local", quiet: true });

if (!process.env.TMDB_API_KEY) {
  console.error("TMDB_API_KEY is not set (.env or .env.local).");
  process.exit(1);
}

type IdMap = Map<number, Set<string>>;

/** One of a page's top films, series or people: a tile in the panel and in the banner. */
interface PreviewItem {
  type: "movie" | "series" | "person";
  id: number;
  /** Title or person name: the image's alt text. */
  name: string;
  /** TMDB poster or profile file path (both are 2:3). */
  image: string;
  /** The strong line under the image: a figure, a character, a name. */
  lead: string;
  /** The quiet line under it: what the figure measures, or who plays the character. */
  note: string;
  /** Titles only: a TMDB backdrop file path, for the wide card on the home panel. */
  wide?: string;
}

/** What a home preview panel shows. Every string is final: the panel formats nothing. */
interface Preview {
  /** TMDB file paths for the panel's wall of stills or faces. Empty for drawn panels. */
  images: string[];
  figures: { value: string; label: string }[];
  /** The page's top films, series and people, best first. At most MAX_ITEMS. */
  items: PreviewItem[];
}

/** A panel never shows more tiles than this, however wide it is. */
const MAX_ITEMS = 12;

/**
 * Takes turns between lists (first of each, then second of each, and so on),
 * skips anything without an image or already taken, and stops at MAX_ITEMS.
 */
function interleave(lists: (PreviewItem | null)[][]): PreviewItem[] {
  const out: PreviewItem[] = [];
  const seen = new Set<string>();
  const longest = Math.max(0, ...lists.map((list) => list.length));
  for (let index = 0; index < longest && out.length < MAX_ITEMS; index += 1) {
    for (const list of lists) {
      const item = list[index];
      if (!item || !item.image) continue;
      const key = `${item.type}:${item.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item);
      if (out.length >= MAX_ITEMS) break;
    }
  }
  return out;
}

const NUMBER_WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

function numberWord(count: number): string {
  return NUMBER_WORDS[count] ?? String(count);
}

function plural(count: number, one: string, many: string): string {
  return count === 1 ? one : many;
}

interface Links {
  movie: IdMap;
  series: IdMap;
  person: IdMap;
}

const MAX_BYTES = 80_000;

function add(map: IdMap, id: number, featureId: string): void {
  if (!Number.isInteger(id) || id <= 0) return;
  const set = map.get(id) ?? new Set<string>();
  set.add(featureId);
  map.set(id, set);
}

function renderMap(name: string, map: IdMap): string {
  const rows = [...map.entries()]
    .sort(([a], [b]) => a - b)
    .map(([id, set]) => `  ${id}: ${JSON.stringify([...set].sort())},`);
  return `export const ${name}: FeatureLinkMap = {\n${rows.join("\n")}\n};\n`;
}

function fail(message: string): never {
  console.error(`Stopped, nothing written: ${message}`);
  process.exit(1);
}

async function main(): Promise<void> {
  const { FEATURES } = await import("../src/lib/features/registry");
  const { SPOTLIGHT_PATH } = await import("../src/lib/features/paths");
  const { formatRuntime } = await import("../src/lib/universes/format");
  const { isScreenVersion } = await import(
    "../src/components/features/universe/prep/prep-model"
  );
  const { compactMoney, number } = await import(
    "../src/components/features/year-review/year-format"
  );
  const { UNIVERSES } = await import("../src/lib/universes");
  const { YEARS, isYearOver } = await import(
    "../src/components/features/year-review/lenses"
  );
  const { shortRole } = await import("../src/components/features/universe/prep/prep-model");
  const { findCrossovers, hydrateEntries, hydratePeople, matchRoles } = await import(
    "../src/server/services/universes/hydrate"
  );
  type Entry = Awaited<ReturnType<typeof hydrateEntries>>[number];

  /** A film or series of a universe as a tile: its year, then its length. */
  const entryItem = (entry: Entry): PreviewItem | null =>
    entry.posterPath
      ? {
          type: entry.mediaType === "movie" ? "movie" : "series",
          id: entry.tmdbId,
          name: entry.displayTitle,
          image: entry.posterPath,
          wide: entry.backdropPath ?? undefined,
          lead: String(entry.releaseYear),
          note:
            entry.mediaType === "movie"
              ? entry.runtime
                ? formatRuntime(entry.runtime)
                : "film"
              : entry.seasons
                ? `${entry.seasons} ${plural(entry.seasons, "season", "seasons")}`
                : "series",
        }
      : null;
  const { getPrepData } = await import("../src/server/services/universes/prep");
  const { getFilmData } = await import("../src/server/services/universes/film");
  type FilmPerson = NonNullable<Awaited<ReturnType<typeof getFilmData>>>["cast"][number];
  const { dilationFactor, formatFactor } = await import("../src/lib/interstellar/time-dilation");

  const links: Links = { movie: new Map(), series: new Map(), person: new Map() };
  const previews = new Map<string, Preview>();
  const notes: string[] = [];

  for (const universe of UNIVERSES) {
    const featureId = `universe:${universe.slug}`;

    // Curated entries give the title ids directly.
    for (const entry of universe.entries) {
      add(entry.mediaType === "movie" ? links.movie : links.series, entry.tmdbId, featureId);
    }

    if (universe.template === "guide") {
      const entries = await hydrateEntries(universe);
      if (!entries.some((entry) => entry.cast.length > 0)) fail(`${featureId}: TMDB returned no cast`);
      // The faces the page lines up across tellings, and the people in two or more entries.
      const tellings = universe.tellings ?? [];
      const roles = [...(universe.roles ?? []), ...(universe.duel?.roles ?? [])];
      for (const row of matchRoles(entries, tellings, roles)) {
        for (const face of row.faces) if (face) add(links.person, face.personId, featureId);
      }
      for (const person of findCrossovers(entries)) add(links.person, person.id, featureId);

      // Preview: the drawn night sky needs no images. The figures are the page's
      // own answer (how long the films you need take) and how much it orders.
      const primer = universe.primer.entryKeys.flatMap((key) =>
        entries.filter((entry) => entry.key === key)
      );
      const primerMinutes = primer.reduce((sum, entry) => sum + (entry.runtime ?? 0), 0);
      const figures: Preview["figures"] = [];
      if (primerMinutes > 0) {
        figures.push({
          value: formatRuntime(primerMinutes),
          label: `the ${numberWord(primer.length)} ${plural(primer.length, "film", "films")} to watch first`,
        });
      }
      figures.push({ value: String(entries.length), label: "films and series, in order" });
      // Tiles: the films to watch first, then the rest in story order, with the
      // people who are in two or more of them in between.
      const primerKeys = new Set(universe.primer.entryKeys);
      const rest = entries
        .filter((entry) => !primerKeys.has(entry.key))
        .sort((a, b) => a.storyOrder - b.storyOrder || a.releaseYear - b.releaseYear);
      const titles = [...primer, ...rest].map(entryItem);
      const crossovers: (PreviewItem | null)[] = findCrossovers(entries).map((person) =>
        person.profilePath
          ? {
              type: "person",
              id: person.id,
              name: person.name,
              image: person.profilePath,
              lead: person.name,
              note: `${person.entryKeys.length} titles`,
            }
          : null
      );
      // Two titles, then a person.
      const pairs: (PreviewItem | null)[][] = [
        titles.filter((_, index) => index % 2 === 0),
        titles.filter((_, index) => index % 2 === 1),
        crossovers,
      ];
      previews.set(featureId, { images: [], figures, items: interleave(pairs) });
    } else if (universe.template === "lore") {
      // Every person on the page is curated: recasts and "played by".
      for (const role of universe.recasts) {
        for (const actor of role.actors) add(links.person, actor.personId, featureId);
      }
      for (const detail of Object.values(universe.details ?? {})) {
        for (const actor of detail.playedBy) add(links.person, actor.personId, featureId);
      }

      // Preview: the lockup is drawn in CSS. Figures come from the curated journey.
      const totalYears = universe.journey.reduce((sum, scene) => sum + scene.years, 0);
      const longest = [...universe.journey].sort((a, b) => b.years - a.years)[0];
      const figures: Preview["figures"] = [
        { value: number.format(totalYears), label: "years, about" },
      ];
      if (longest) figures.push({ value: longest.figure, label: longest.unit });
      figures.push({
        value: String(universe.scale.filmsYears),
        label: "years shown in the films",
      });
      // Tiles: the bearers in the order they held it (the first actor listed for
      // each), with the films and the series in release order in between.
      const entries = await hydrateEntries(universe);
      const bearerActors = universe.journey.flatMap((scene) => {
        const actor = universe.details?.[scene.id]?.playedBy[0];
        return actor ? [{ scene, actor }] : [];
      });
      const faces = await hydratePeople(bearerActors.map(({ actor }) => actor));
      const bearers: (PreviewItem | null)[] = bearerActors.map(({ scene, actor }) => {
        const profilePath = faces.get(actor.personId)?.profilePath;
        return profilePath
          ? {
              type: "person",
              id: actor.personId,
              name: actor.name,
              image: profilePath,
              lead: scene.bearer,
              note: actor.name,
            }
          : null;
      });
      const titles = [...entries].sort((a, b) => a.releaseYear - b.releaseYear).map(entryItem);
      previews.set(featureId, {
        images: [],
        figures,
        items: interleave([bearers, titles]),
      });
    } else if (universe.template === "science") {
      // One film: the page shows its makers and cast, all from the one cached
      // credits call the page itself makes.
      const film = await getFilmData(universe);
      if (!film || film.cast.length === 0) fail(`${featureId}: TMDB returned no cast`);
      const people = film ? [...film.makers, ...film.cast] : [];
      for (const person of people) add(links.person, person.id, featureId);
      notes.push(`${featureId}: ${people.length} people`);

      // Preview: the drawn hole needs no images. The figure is the page's own
      // headline number; the tiles are the film, then makers and cast in turn.
      const figures: Preview["figures"] = [
        {
          value: `${formatFactor(dilationFactor(universe.dilation.yearsPerHour))}×`,
          label: "slower time near Gargantua",
        },
        { value: String(universe.steps.length), label: "ideas, shown on a live model" },
      ];
      const entries = await hydrateEntries(universe);
      const toItem = (person: FilmPerson): PreviewItem | null =>
        person.profilePath
          ? {
              type: "person",
              id: person.id,
              name: person.name,
              image: person.profilePath,
              lead: person.name,
              note: person.role,
            }
          : null;
      previews.set(featureId, {
        images: [],
        figures,
        items: interleave([
          entries.map(entryItem),
          (film?.makers ?? []).map(toItem),
          (film?.cast ?? []).map(toItem),
        ]),
      });
    } else {
      const data = await getPrepData(universe);
      if (data.characters.length === 0) fail(`${featureId}: TMDB returned no cast`);
      add(links.movie, universe.target.tmdbId, featureId);
      // Every actor shown for a character, and every title the page lists for them.
      for (const character of data.characters) {
        for (const version of character.versions) add(links.person, version.personId, featureId);
      }
      for (const title of Object.values(data.titles)) {
        const id = Number(title.key.split("-")[1]);
        add(title.mediaType === "movie" ? links.movie : links.series, id, featureId);
      }
      notes.push(
        `${featureId}: ${data.characters.length} characters, ${Object.keys(data.titles).length} titles`
      );

      // Preview: the cast's faces in billing order (the page's own wall), how many
      // characters it covers and how many of them more than one actor has played.
      const heroes = data.characters.filter((character) =>
        character.versions.some((version) => version.isDoomsdayActor)
      );
      const faces = heroes.flatMap((character) => {
        const own = character.versions.find((version) => version.isDoomsdayActor);
        return own?.profilePath ? [own.profilePath] : [];
      });
      const recast = heroes.filter(
        (character) => character.versions.filter(isScreenVersion).length > 1
      ).length;
      // Tiles: the heroes in billing order, each with the face that plays them in
      // the target release, and the titles with the most of those heroes in them.
      const heroItems: (PreviewItem | null)[] = heroes.map((character) => {
        const own = character.versions.find((version) => version.isDoomsdayActor);
        return own?.profilePath
          ? {
              type: "person",
              id: own.personId,
              name: own.name,
              image: own.profilePath,
              lead: shortRole(character.character),
              note: own.name,
            }
          : null;
      });
      const heroesIn = new Map<string, number>();
      for (const character of heroes) {
        const keys = new Set(
          character.versions.flatMap((version) =>
            version.appearances.map((appearance) => appearance.titleKey)
          )
        );
        for (const key of keys) heroesIn.set(key, (heroesIn.get(key) ?? 0) + 1);
      }
      const crowded: (PreviewItem | null)[] = [...heroesIn.entries()]
        .sort(([aKey, a], [bKey, b]) => b - a || (aKey < bKey ? -1 : 1))
        .slice(0, 4)
        .map(([key, count]) => {
          const title = data.titles[key];
          if (!title?.posterPath) return null;
          return {
            type: title.mediaType,
            id: Number(title.key.split("-")[1]),
            name: title.title,
            image: title.posterPath,
            lead: `${count} heroes`,
            note: title.mediaType === "movie" ? "in one film" : "in one series",
          };
        });
      // Two faces, then a title.
      const half = (offset: number) => heroItems.filter((_, index) => index % 2 === offset);
      previews.set(featureId, {
        images: faces.slice(0, 12),
        figures: [
          { value: String(heroes.length), label: "characters" },
          { value: String(recast), label: "played by more than one actor" },
        ],
        items: interleave([half(0), half(1), crowded]),
      });
    }
  }

  // Year in review: only what the page ranks (box office, best scored, busiest people).
  try {
    const { getYearHub } = await import("../src/server/services/year-review");
    for (const year of YEARS) {
      const featureId = `year:${year}`;
      // The hub is exactly what the page shows; all of it is in the one-day cache.
      const hub = await getYearHub(year);
      const { boxOffice, best, people } = hub;
      if (boxOffice.rows.length === 0 && best.films.length === 0) {
        notes.push(`${featureId}: TMDB returned no rankings, skipped`);
        continue;
      }
      for (const row of boxOffice.rows) add(links.movie, row.id, featureId);
      for (const film of best.films) add(links.movie, film.id, featureId);
      for (const show of best.series) add(links.series, show.id, featureId);
      for (const person of [...people.actors, ...people.directors]) {
        add(links.person, person.id, featureId);
      }
      notes.push(
        `${featureId}: ${boxOffice.rows.length} box office, ${best.films.length} + ${best.series.length} best, ${people.actors.length + people.directors.length} people`
      );

      // Preview: the page's own wall of stills (two per digit), and three of its figures.
      const figures: Preview["figures"] = [];
      // The top gross and the best score are on the tiles, so the line of figures
      // carries the size of the year instead: the same counts the page opens with.
      const topGross = boxOffice.rows[0];
      const bestFilm = best.films[0];
      if (hub.totals.movies > 0) {
        figures.push({
          value: number.format(hub.totals.movies),
          label: isYearOver(year) ? "feature films" : "feature films so far",
        });
      }
      if (hub.totals.series > 0) {
        figures.push({ value: number.format(hub.totals.series), label: "series" });
      }
      if (hub.countries.countries.length > 0) {
        figures.push({ value: String(hub.countries.countries.length), label: "countries" });
      }
      // Tiles: the top of each ranking the page keeps, taking turns.
      const person =
        (role: string) =>
        (row: (typeof people.actors)[number]): PreviewItem | null =>
          row.profilePath
            ? {
                type: "person",
                id: row.id,
                name: row.name,
                image: row.profilePath,
                lead: row.name,
                note: role,
              }
            : null;
      const scored =
        (note: string) =>
        (row: (typeof best.films)[number]): PreviewItem | null =>
          row.posterPath && row.score !== null
            ? {
                type: row.mediaType,
                id: row.id,
                name: row.title,
                image: row.posterPath,
                lead: `★ ${row.score.toFixed(1)}`,
                note,
              }
            : null;
      const grossing: (PreviewItem | null)[] = boxOffice.rows.map((row) =>
        row.posterPath && row.revenue > 0
          ? {
              type: "movie",
              id: row.id,
              name: row.title,
              image: row.posterPath,
              lead: compactMoney.format(row.revenue),
              note: "box office",
            }
          : null
      );
      const items = interleave([
        grossing,
        best.films.map(scored("film")),
        best.series.map(scored("series")),
        // An actor is on the list for being in several of the most popular films.
        people.actors.map((row) => person(`${row.films.length} films`)(row)),
        people.directors.map(person("director")),
      ]);
      previews.set(featureId, { images: hub.heroStills.slice(0, 8), figures, items });
      notes.push(
        `${featureId} preview: ${figures.map((figure) => `${figure.value} ${figure.label}`).join(", ")}` +
          ` (top gross: ${topGross?.title ?? "none"}; best: ${bestFilm?.title ?? "none"})`
      );
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    notes.push(`year in review skipped (${message})`);
  }

  // Every id in the maps must be a registry id, or the strip would render nothing for it.
  const known = new Set(FEATURES.map((feature) => feature.id));
  for (const map of [links.movie, links.series, links.person]) {
    for (const set of map.values()) {
      for (const id of set) if (!known.has(id)) fail(`unknown feature id ${id}`);
    }
  }

  // Backdrops for the wide cards. Universe entries bring their own; the year and
  // prep titles are looked up here (one cached call per title, at most MAX_ITEMS
  // per page). A title TMDB has no backdrop for keeps its poster.
  const { fetchFromTMDB } = await import("../src/server/services/tmdb");
  const { CACHE_DURATIONS } = await import("../src/lib/constants");
  for (const preview of previews.values()) {
    for (const item of preview.items) {
      if (item.type === "person" || item.wide) continue;
      try {
        const raw = await fetchFromTMDB<{ backdrop_path?: string | null }>(
          `/${item.type === "movie" ? "movie" : "tv"}/${item.id}`,
          {
            cacheNamespace: item.type === "movie" ? "movie" : "series",
            cacheTTL: CACHE_DURATIONS.person,
          }
        );
        if (typeof raw?.backdrop_path === "string") item.wide = raw.backdrop_path;
      } catch {
        // No backdrop: the card falls back to the poster.
      }
    }
  }

  // A panel with no figures would be an empty box on the home page.
  for (const feature of FEATURES) {
    const preview = previews.get(feature.id);
    if (!preview || preview.figures.length === 0) fail(`${feature.id}: no preview figures`);
    // Four is what the narrowest panel shows.
    if (preview.items.length < 4) fail(`${feature.id}: only ${preview.items.length} tiles`);
  }
  const previewRows = FEATURES.map((feature) => {
    const preview = previews.get(feature.id) ?? { images: [], figures: [], items: [] };
    return `  ${JSON.stringify(feature.id)}: ${JSON.stringify(preview)},`;
  });

  const today = new Date().toISOString().slice(0, 10);
  const source = [
    "/**",
    " * GENERATED FILE. Do not edit by hand.",
    ` * Written by scripts/snapshot-feature-links.ts on ${today}.`,
    " * Regenerate: npx tsx scripts/snapshot-feature-links.ts",
    " *",
    " * TMDB id -> ids of the feature pages (src/lib/features/registry.ts) that refer",
    " * to that movie, series or person. Read by the Spotlight banner on title and",
    " * person pages, with no I/O at render time.",
    " *",
    " * FEATURE_PREVIEWS: per feature id, what its preview panel on the home page shows",
    " * (TMDB image paths and ready-made figures), so the home page fetches nothing.",
    " */",
    "",
    "export type FeatureLinkMap = Readonly<Record<number, readonly string[]>>;",
    "",
    `export const FEATURE_LINKS_GENERATED_ON = "${today}";`,
    "",
    renderMap("MOVIE_FEATURES", links.movie),
    renderMap("SERIES_FEATURES", links.series),
    renderMap("PERSON_FEATURES", links.person),
    "/** One of a page's top films, series or people: a tile in its panel and in its banner. */",
    "export interface FeaturePreviewItem {",
    '  readonly type: "movie" | "series" | "person";',
    "  /** TMDB id. */",
    "  readonly id: number;",
    "  /** Title or person name: the image's alt text. */",
    "  readonly name: string;",
    "  /** TMDB poster or profile file path (both are 2:3). */",
    "  readonly image: string;",
    "  /** The strong line under the image: a figure, a character, a name. */",
    "  readonly lead: string;",
    "  /** The quiet line under it. */",
    "  readonly note: string;",
    "  /** Titles only: a TMDB backdrop file path, for the wide card on the home panel. */",
    "  readonly wide?: string;",
    "}",
    "",
    "export interface FeaturePreviewData {",
    "  /** TMDB file paths for the panel's wall of stills or faces. Empty for drawn panels. */",
    "  readonly images: readonly string[];",
    "  /** Final strings: the panel formats nothing. */",
    "  readonly figures: readonly { readonly value: string; readonly label: string }[];",
    "  /** The page's top films, series and people, best first. */",
    "  readonly items: readonly FeaturePreviewItem[];",
    "}",
    "",
    "export const FEATURE_PREVIEWS: Readonly<Record<string, FeaturePreviewData>> = {",
    ...previewRows,
    "};",
    "",
  ].join("\n");

  const bytes = Buffer.byteLength(source, "utf8");
  if (bytes > MAX_BYTES) {
    fail(`links file would be ${bytes} bytes (limit ${MAX_BYTES}). Narrow what counts.`);
  }

  // Country and language pages: how many films each scope has in each sitemap
  // year. One call per scope per year (the first call of the page itself).
  const { getScopeFilmCount } = await import("../src/server/services/scope-year");
  const {
    COUNTRY_SCOPES,
    LANGUAGE_SCOPES,
    SCOPE_INDEX_MIN_FILMS,
    SCOPE_MIN_FILMS,
    SCOPE_SITEMAP_YEARS,
    scopeKey,
    scopeSitemapPaths,
  } = await import("../src/lib/features/scopes");
  const scopeCounts: Record<number, Record<string, number>> = {};
  let scopeCalls = 0;
  for (const year of SCOPE_SITEMAP_YEARS) {
    const entries = await Promise.all(
      [...COUNTRY_SCOPES, ...LANGUAGE_SCOPES].map(async (scope) => {
        scopeCalls += 1;
        const count = await getScopeFilmCount(scope, year);
        // A missing count would silently drop a page from the sitemap and the directories.
        if (count === null) fail(`${scope.type} ${scope.slug} ${year}: TMDB did not answer`);
        return [scopeKey(scope), count] as const;
      })
    );
    scopeCounts[year] = Object.fromEntries(entries);
  }
  const scopeSource = [
    "/*",
    " * GENERATED by scripts/snapshot-feature-links.ts. Do not edit by hand.",
    " *",
    " * Counted films per country and per language (src/lib/features/scopes.ts) for the",
    " * sitemap years, as TMDB listed them on the day below. A country's count is its",
    " * own cinema releases; a language's is the feature films in that language with a",
    " * vote. The sitemap, the /spotlight directories and the \"another country\" lists",
    " * read this, so none of them calls TMDB or links to a page that does not exist.",
    " */",
    'import type { ScopeCounts } from "./scopes";',
    "",
    `export const SCOPE_COUNTS_ON = ${JSON.stringify(today)};`,
    "",
    "export const SCOPE_COUNTS: Readonly<Record<number, ScopeCounts>> = {",
    ...[...SCOPE_SITEMAP_YEARS]
      .sort((a, b) => b - a)
      .flatMap((year) => [
        `  ${year}: {`,
        ...Object.entries(scopeCounts[year] ?? {}).map(
          ([key, count]) => `    ${JSON.stringify(key)}: ${count},`
        ),
        "  },",
      ]),
    "};",
    "",
  ].join("\n");

  // Feature URLs for the sitemap generator (plain JS, cannot import the registry).
  const scopeRoutes = SCOPE_SITEMAP_YEARS.flatMap((year) => {
    // The year's review says how fresh its pages are; a running year changes daily.
    const review = FEATURES.find(
      (feature) => feature.source.type === "year" && feature.source.year === year
    );
    return scopeSitemapPaths({ [year]: scopeCounts[year] ?? {} }).map((url) => ({
      url,
      lastmod: review?.updated ?? today,
      ...(review?.changesDaily && review.until ? { dailyUntil: review.until } : {}),
    }));
  });
  const routes = [
    {
      url: SPOTLIGHT_PATH,
      lastmod: FEATURES.map((feature) => feature.updated).sort().at(-1) ?? today,
    },
    ...FEATURES.flatMap((feature) =>
      [feature.href, ...feature.subpages.map((page) => page.href)].map((url) => ({
        url,
        lastmod: feature.updated,
        ...(feature.changesDaily && feature.until ? { dailyUntil: feature.until } : {}),
      }))
    ),
    ...scopeRoutes,
  ];

  const root = process.cwd();
  // The knockout walls, composed into one image per panel from the images just
  // snapshotted (image.tmdb.org only; see scripts/lib/spotlight-art-compose.ts).
  // First, so a failed download stops the run before the snapshot is written.
  const { knockoutFor } = await import("../src/components/features/features/spotlight-art");
  const { composeSpotlightArt } = await import("./lib/spotlight-art-compose");
  try {
    const arts = await composeSpotlightArt(
      root,
      FEATURES.flatMap((feature) => {
        const spec = knockoutFor(feature);
        const images = previews.get(feature.id)?.images ?? [];
        return spec && images.length > 0 ? [{ featureId: feature.id, spec, images }] : [];
      }),
      today
    );
    for (const art of arts) {
      notes.push(`${art.featureId} wall: ${art.bytes1x} B @1x, ${art.bytes2x} B @2x (${art.key})`);
    }
  } catch (error: unknown) {
    fail(`composing the panel walls: ${error instanceof Error ? error.message : String(error)}`);
  }
  writeFileSync(join(root, "src/lib/features/links.generated.ts"), source);
  writeFileSync(join(root, "src/lib/features/scope-counts.generated.ts"), scopeSource);
  writeFileSync(
    join(root, "scripts/lib/feature-routes.json"),
    `${JSON.stringify({ generatedOn: today, routes }, null, 2)}\n`
  );

  for (const note of notes) console.log(note);
  for (const feature of FEATURES) {
    const preview = previews.get(feature.id);
    if (!preview || feature.kind === "Year in review") continue;
    console.log(
      `${feature.id} preview: ${preview.images.length} images; ${preview.figures.map((figure) => `${figure.value} ${figure.label}`).join(", ")}`
    );
  }
  for (const feature of FEATURES) {
    const tiles = previews.get(feature.id)?.items ?? [];
    console.log(
      `${feature.id} tiles: ${tiles.map((item) => `${item.lead} / ${item.note} [${item.name}]`).join("; ")}`
    );
  }
  console.log(
    `links.generated.ts: ${bytes} bytes, ${links.movie.size} movies, ${links.series.size} series, ${links.person.size} people`
  );
  console.log(`feature-routes.json: ${routes.length} URLs`);
  for (const year of SCOPE_SITEMAP_YEARS) {
    const counts = Object.values(scopeCounts[year] ?? {});
    console.log(
      `scope pages ${year}: ${counts.filter((count) => count >= SCOPE_MIN_FILMS).length} of ${counts.length} have a page, ${counts.filter((count) => count >= SCOPE_INDEX_MIN_FILMS).length} in the sitemap`
    );
  }
  console.log(
    `scope-counts.generated.ts: ${scopeCalls} TMDB calls (cached for a day), ${scopeRoutes.length} sitemap URLs`
  );
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
