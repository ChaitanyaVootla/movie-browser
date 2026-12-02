/**
 * SPIKE: the character model behind the prep page. Pure functions and plain types,
 * shared by the server service, the client components and the probe script.
 *
 * The page is character-first. One character can have several VERSIONS (one per
 * actor who played it, in any continuity), and one actor can have OTHER ROLES in
 * the same catalogue. Both are computed from TMDB character strings; nothing here
 * names a film or a person.
 */

export interface PrepContinuityInfo {
  key: string;
  /** Full name, e.g. "Marvel Studios continuity". */
  label: string;
  /** Chip text, e.g. "Marvel Studios". */
  short: string;
}

export interface PrepTitle {
  key: string;
  mediaType: "movie" | "series";
  title: string;
  href: string;
  date: string;
  year: number;
  posterPath: string | null;
  /** Films only. */
  runtime: number | null;
  continuityKey: string;
}

export interface PrepAppearance {
  titleKey: string;
  /** The role as credited on that title. */
  character: string | null;
}

/** One actor's run as a character. */
export interface PrepVersion {
  personId: number;
  name: string;
  profilePath: string | null;
  href: string;
  /** Continuities this version appears in, in order of first appearance. */
  continuityKeys: string[];
  appearances: PrepAppearance[];
  /** The actor who plays the character in the target release. */
  isDoomsdayActor: boolean;
  /** Every credit is a voice role. */
  voiceOnly: boolean;
  /** Every credit is a younger or older self ("Young Thor", "Scott Lang (12 Y.O.)"). */
  ageVariant: boolean;
  /** The credited name when it carries a qualifier, e.g. "Classic Loki". */
  variantName: string | null;
}

/** A different character the target-release actor played in the same catalogue. */
export interface PrepOtherRole {
  character: string;
  /** Where most of the appearances are. */
  continuityKey: string;
  continuityKeys: string[];
  appearances: PrepAppearance[];
  /** Id of the target-release character this role is a version of, if any. */
  sameAs: number | null;
}

export interface PrepCharacter {
  /** Person id of the actor in the target release; also the pick id in the URL. */
  id: number;
  /** Role as credited in the target release. */
  character: string;
  aliases: string[];
  /** The target-release actor first, then the others by first appearance. */
  versions: PrepVersion[];
  otherRoles: PrepOtherRole[];
}

export interface PrepCastMember {
  personId: number;
  name: string;
  profilePath: string | null;
  href: string;
  character: string;
}

export interface PrepCredit {
  titleKey: string;
  personId: number;
  name: string;
  profilePath: string | null;
  character: string | null;
}

/** Tokens that mean the same thing however they are written. */
const CANONICAL: Record<string, string> = { dr: "doctor", prof: "professor", mr: "mister" };
/** Titles in front of a full name. Dropped only when a full name is left. */
const HONORIFICS = new Set(["doctor", "professor", "mister", "mrs", "ms", "miss", "sir"]);
/** A younger or older self, not a recast. */
const AGE_WORDS = new Set([
  "young",
  "younger",
  "kid",
  "baby",
  "teen",
  "teenage",
  "child",
  "little",
  "old",
  "older",
  "elderly",
]);
/** Someone playing the character inside the story (a stage actor, a musical). */
const PERFORMER_WORDS = new Set(["actor", "actress", "musical", "impersonator"]);
/** Words that say nothing about who a character is. */
const GENERIC_WORDS = new Set([
  ...HONORIFICS,
  ...AGE_WORDS,
  ...PERFORMER_WORDS,
  "the",
  "and",
  "von",
  "van",
  "man",
  "woman",
  "captain",
  "agent",
  "king",
  "queen",
  "prince",
  "princess",
  "lord",
  "lady",
  "general",
  "major",
  "colonel",
  "sergeant",
  "officer",
]);
const MIN_ALIAS_LETTERS = 4;
const MIN_NAME_LETTERS = 3;

const NOT_A_ROLE = /\b(self|himself|herself|themselves|archive|archival)\b/i;
const NOT_THE_ACTOR = /\b(double|stand-in|stunt)\b/i;
const VOICE = /\(\s*voice\b/i;
const AGE_NOTE = /\(\s*(?:\d+\s*(?:y\.?\s?o\.?|years?|yrs?)\b|baby\b|child\b|young\b|teen)/i;
/** A quoted nickname inside a name: James 'Bucky' Barnes. */
const NICKNAME = /^(.*?)(?:^|\s)['"‘“]([^'"‘’“”]+)['"’”](?=\s|$)(.*)$/;

export function cleanCharacter(value: string | null | undefined): string | null {
  const text = (value ?? "").replace(/\s+/g, " ").trim();
  return text.length > 0 ? text : null;
}

/** Drops "(voice)", "(uncredited)" and the like. */
export function stripNotes(character: string): string {
  return character
    .replace(/\([^)]*\)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function segments(character: string): string[] {
  return stripNotes(character)
    .split("/")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

/** "Victor von Doom / Doctor Doom" becomes "Doctor Doom"; "Thor" stays "Thor". */
export function shortRole(character: string): string {
  const parts = segments(character);
  return parts[parts.length - 1] ?? character.trim();
}

export function tokens(text: string): string[] {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/(?<=[a-z0-9])['’](?=[a-z0-9])/g, "")
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 0)
    .map((token) => CANONICAL[token] ?? token);
}

function withoutHonorific(words: string[]): string[] | null {
  const first = words[0];
  return first !== undefined && HONORIFICS.has(first) && words.length >= 3 ? words.slice(1) : null;
}

/**
 * Every name a character goes by, as normalised phrases. "Dr. Henry 'Hank' McCoy /
 * Beast" gives "doctor henry hank mccoy", "henry hank mccoy", "hank mccoy",
 * "doctor henry mccoy", "henry mccoy" and "beast". Names under four letters are
 * dropped: they match too much.
 */
export function aliasesOf(character: string): string[] {
  const found = new Set<string>();
  const add = (words: string[]) => {
    if (words.join("").length < MIN_ALIAS_LETTERS) return;
    found.add(words.join(" "));
    const bare = withoutHonorific(words);
    if (bare) found.add(bare.join(" "));
  };
  for (const segment of segments(character)) {
    add(tokens(segment));
    const nickname = NICKNAME.exec(segment);
    if (nickname) {
      const before = tokens(nickname[1] ?? "");
      const nick = tokens(nickname[2] ?? "");
      const after = tokens(nickname[3] ?? "");
      if (after.length > 0) {
        add([...nick, ...after]);
        if (before.length > 0) add([...before, ...after]);
      }
    }
  }
  return [...found];
}

function endsWith(words: string[], phrase: string[]): boolean {
  if (phrase.length === 0 || phrase.length > words.length) return false;
  const offset = words.length - phrase.length;
  return phrase.every((word, index) => words[offset + index] === word);
}

function nameWords(words: string[]): string[] {
  return words.filter((word) => word.length >= MIN_NAME_LETTERS && !GENERIC_WORDS.has(word));
}

interface Name {
  /** As written, e.g. "Classic Loki". */
  text: string;
  words: string[];
  key: string;
}

interface Parsed {
  credit: PrepCredit;
  character: string;
  names: Name[];
  voice: boolean;
  ageNote: boolean;
}

function parse(credit: PrepCredit): Parsed | null {
  const character = cleanCharacter(credit.character);
  if (character === null || NOT_A_ROLE.test(character) || NOT_THE_ACTOR.test(character))
    return null;
  const names = segments(character)
    .map((text) => {
      const words = tokens(text);
      return { text, words, key: words.join(" ") };
    })
    .filter((name) => name.words.length > 0);
  if (names.length === 0) return null;
  return {
    credit,
    character,
    names,
    voice: VOICE.test(character),
    ageNote: AGE_NOTE.test(character),
  };
}

interface Match {
  name: Name;
  /** Words in front of the alias: "classic" in "Classic Loki". */
  prefix: string[];
}

/**
 * A credit is the same character when one of its names ENDS with an alias as whole
 * words: "Young Steve Rogers" and "Classic Loki" match, "Thorne", "Loki's Guard"
 * and "Ant-Man Fan" do not. In English the name comes last ("Kid Loki" is a Loki,
 * "Loki Guard" is a guard), which keeps one-word aliases from matching loosely.
 * A stage actor or a musical number playing the character is not the character.
 */
function matchName(parsed: Parsed, phrases: string[][]): Match | null {
  for (const name of parsed.names) {
    if (name.words.some((word) => PERFORMER_WORDS.has(word))) continue;
    for (const phrase of phrases) {
      if (endsWith(name.words, phrase)) {
        return { name, prefix: name.words.slice(0, name.words.length - phrase.length) };
      }
    }
  }
  return null;
}

/** Exported for the probe: does this credit string name the character? */
export function matchesAlias(character: string, aliases: string[]): boolean {
  const parsed = parse({ titleKey: "", personId: 0, name: "", profilePath: null, character });
  return (
    parsed !== null &&
    matchName(
      parsed,
      aliases.map((alias) => alias.split(" "))
    ) !== null
  );
}

/** How many groups the names fall into when names that share a word are joined. */
function nameGroups(keys: string[]): number {
  const groups: Set<string>[] = [];
  for (const key of keys) {
    const words = nameWords(key.split(" "));
    const touching = groups.filter((group) => words.some((word) => group.has(word)));
    const merged = new Set<string>(words);
    for (const group of touching) {
      group.forEach((word) => merged.add(word));
      groups.splice(groups.indexOf(group), 1);
    }
    groups.push(merged);
  }
  return groups.length;
}

/**
 * A name that is only ever credited next to this character's names is another name
 * for the character ("Erik Lehnsherr" next to "Magneto"). Two guards: the alias it
 * sits next to must not be a title that several people hold ("Captain America" sits
 * next to both Steve Rogers and Sam Wilson), and the new name must not sit next to
 * anybody else's name ("Black Widow" sits next to both Yelena and Natasha).
 */
function learnedAliases(aliases: string[], together: Map<string, Set<string>>): string[] {
  const known = new Set(aliases);
  const learned = new Set<string>();
  for (const alias of aliases) {
    const beside = [...(together.get(alias) ?? [])];
    if (beside.length === 0 || nameGroups(beside) > 1) continue;
    for (const candidate of beside) {
      if (known.has(candidate) || candidate.split(" ").length < 2) continue;
      const company = [...(together.get(candidate) ?? [])];
      if (company.every((name) => known.has(name))) learned.add(candidate);
    }
  }
  return [...learned];
}

function byDate(titles: Record<string, PrepTitle>) {
  return (a: PrepAppearance, b: PrepAppearance) =>
    (titles[a.titleKey]?.date ?? "").localeCompare(titles[b.titleKey]?.date ?? "");
}

function continuitiesOf(
  appearances: PrepAppearance[],
  titles: Record<string, PrepTitle>
): string[] {
  const keys: string[] = [];
  for (const appearance of appearances) {
    const key = titles[appearance.titleKey]?.continuityKey;
    if (key && !keys.includes(key)) keys.push(key);
  }
  return keys;
}

function mostCommon(values: string[]): string | null {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  let best: string | null = null;
  let bestCount = 0;
  for (const [value, count] of counts) {
    if (count > bestCount) {
      best = value;
      bestCount = count;
    }
  }
  return best;
}

function toAppearances(credits: Parsed[], titles: Record<string, PrepTitle>): PrepAppearance[] {
  const byTitle = new Map<string, string>();
  for (const parsed of credits) {
    if (!byTitle.has(parsed.credit.titleKey)) byTitle.set(parsed.credit.titleKey, parsed.character);
  }
  return [...byTitle.entries()]
    .map(([titleKey, character]) => ({ titleKey, character }))
    .sort(byDate(titles));
}

/**
 * Characters, their versions and the actors' other roles, from the target cast and
 * the cast of every catalogue title. Credits for titles missing from `titles` are
 * ignored, as are interviews, archive footage and doubles.
 */
export function buildCharacters(
  cast: PrepCastMember[],
  credits: PrepCredit[],
  titles: Record<string, PrepTitle>,
  personHref: (personId: number, name: string) => string
): PrepCharacter[] {
  const usable = credits.flatMap((credit) => {
    const parsed = titles[credit.titleKey] !== undefined ? parse(credit) : null;
    return parsed ? [parsed] : [];
  });
  const byPerson = new Map<number, Parsed[]>();
  // Which names are credited side by side ("Steve Rogers / Captain America").
  // Voice casts list several unrelated parts in one credit, so they do not count.
  const together = new Map<string, Set<string>>();
  for (const parsed of usable) {
    byPerson.set(parsed.credit.personId, [...(byPerson.get(parsed.credit.personId) ?? []), parsed]);
    if (parsed.voice || parsed.names.length < 2) continue;
    for (const name of parsed.names) {
      const beside = together.get(name.key) ?? new Set<string>();
      for (const other of parsed.names) if (other.key !== name.key) beside.add(other.key);
      together.set(name.key, beside);
    }
  }

  const roster = cast.map((member) => {
    const declared = aliasesOf(member.character);
    const aliases = [...declared, ...learnedAliases(declared, together)];
    return { member, aliases, phrases: aliases.map((alias) => alias.split(" ")) };
  });

  return roster.map(({ member, aliases, phrases }) => {
    // Pass 1: credits that name the character outright, grouped by actor.
    const runs = new Map<number, { parsed: Parsed; match: Match }[]>();
    for (const parsed of usable) {
      const match = matchName(parsed, phrases);
      if (match)
        runs.set(parsed.credit.personId, [
          ...(runs.get(parsed.credit.personId) ?? []),
          { parsed, match },
        ]);
    }
    if (!runs.has(member.personId)) runs.set(member.personId, []);

    const versions = [...runs.entries()].map(([personId, matched]) => {
      const own = personId === member.personId;
      // Pass 2: the same actor's credits under a looser name ("Sue Richards" after
      // "Sue Storm", "Xavier" after "Charles Xavier"). Same actor, shared name word.
      const pool = new Set<string>(matched.flatMap((entry) => nameWords(entry.match.name.words)));
      if (own) {
        phrases.forEach((phrase) => nameWords(phrase).forEach((word) => pool.add(word)));
        matched.forEach((entry) =>
          entry.parsed.names.forEach((name) =>
            nameWords(name.words).forEach((word) => pool.add(word))
          )
        );
      }
      const direct = new Set(matched.map((entry) => entry.parsed));
      const loose = (byPerson.get(personId) ?? []).filter(
        (parsed) =>
          !direct.has(parsed) &&
          parsed.names.some(
            (name) =>
              !name.words.some((word) => PERFORMER_WORDS.has(word)) &&
              name.words.some((word) => pool.has(word))
          )
      );
      const all = [...matched.map((entry) => entry.parsed), ...loose];
      const appearances = toAppearances(all, titles);
      const first = matched[0]?.parsed.credit ?? loose[0]?.credit;
      const name = own ? member.name : (first?.name ?? "");
      const qualified = matched.filter((entry) =>
        entry.match.prefix.some((word) => word !== "the" && !HONORIFICS.has(word))
      );
      const version: PrepVersion = {
        personId,
        name,
        // The target cast list has the current portrait.
        profilePath: own ? member.profilePath : (first?.profilePath ?? null),
        href: own ? member.href : personHref(personId, name),
        continuityKeys: continuitiesOf(appearances, titles),
        appearances,
        isDoomsdayActor: own,
        voiceOnly: all.length > 0 && all.every((parsed) => parsed.voice),
        ageVariant:
          !own &&
          loose.length === 0 &&
          matched.length > 0 &&
          matched.every(
            (entry) =>
              entry.parsed.ageNote ||
              (entry.match.prefix.length > 0 &&
                entry.match.prefix.every((word) => AGE_WORDS.has(word)))
          ),
        variantName:
          !own && qualified.length > 0 && qualified.length === matched.length
            ? mostCommon(qualified.map((entry) => entry.match.name.text))
            : null,
      };
      return { version, credits: new Set(all) };
    });

    const firstDate = (version: PrepVersion) =>
      titles[version.appearances[0]?.titleKey ?? ""]?.date ?? "9999";
    const ownEntry = versions.find((entry) => entry.version.isDoomsdayActor);
    const earlier = versions
      .filter((entry) => !entry.version.isDoomsdayActor && entry.version.appearances.length > 0)
      .map((entry) => entry.version)
      .sort((a, b) => firstDate(a).localeCompare(firstDate(b)));

    // Everything else the target actor did in the catalogue is another character.
    // Credits that share a name word ("Tony Stark" and "Tony Stark / Iron Man") are one role.
    const roles: { words: Set<string>; credits: Parsed[] }[] = [];
    for (const parsed of byPerson.get(member.personId) ?? []) {
      if (ownEntry?.credits.has(parsed)) continue;
      const words = parsed.names.flatMap((name) => [name.key, ...nameWords(name.words)]);
      const role = roles.find((entry) => words.some((word) => entry.words.has(word)));
      if (role) {
        words.forEach((word) => role.words.add(word));
        role.credits.push(parsed);
      } else {
        roles.push({ words: new Set(words), credits: [parsed] });
      }
    }
    const otherRoles: PrepOtherRole[] = roles
      .map((role) => {
        const appearances = toAppearances(role.credits, titles);
        const continuityKeys = continuitiesOf(appearances, titles);
        const main = mostCommon(
          appearances.flatMap((appearance) => titles[appearance.titleKey]?.continuityKey ?? [])
        );
        const match = roster.find(
          (entry) =>
            entry.member.personId !== member.personId &&
            role.credits.some((parsed) => matchName(parsed, entry.phrases) !== null)
        );
        return {
          character: mostCommon(role.credits.map((parsed) => stripNotes(parsed.character))) ?? "",
          continuityKey: main ?? continuityKeys[0] ?? "",
          continuityKeys,
          appearances,
          sameAs: match?.member.personId ?? null,
        };
      })
      .filter((role) => role.character.length > 0 && role.appearances.length > 0)
      .sort(
        (a, b) =>
          b.appearances.length - a.appearances.length ||
          (titles[a.appearances[0]?.titleKey ?? ""]?.date ?? "").localeCompare(
            titles[b.appearances[0]?.titleKey ?? ""]?.date ?? ""
          )
      );

    const fallback: PrepVersion = {
      personId: member.personId,
      name: member.name,
      profilePath: member.profilePath,
      href: member.href,
      continuityKeys: [],
      appearances: [],
      isDoomsdayActor: true,
      voiceOnly: false,
      ageVariant: false,
      variantName: null,
    };

    return {
      id: member.personId,
      character: member.character,
      aliases,
      versions: [ownEntry?.version ?? fallback, ...earlier],
      otherRoles,
    };
  });
}

/** "2005", "2005 to 2007", or null with no appearances. */
export function yearsActive(
  appearances: PrepAppearance[],
  titles: Record<string, { year: number }>
): string | null {
  const years = appearances.flatMap((appearance) => titles[appearance.titleKey]?.year ?? []);
  if (years.length === 0) return null;
  const from = Math.min(...years);
  const to = Math.max(...years);
  return from === to ? `${from}` : `${from} to ${to}`;
}

/** A version that is a face on screen: not a voice role, not a younger self. */
export function isScreenVersion(version: PrepVersion): boolean {
  return version.isDoomsdayActor || (!version.voiceOnly && !version.ageVariant);
}
