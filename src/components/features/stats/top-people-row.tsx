import { getMediaPath } from "@/lib/utils";
import { PersonTile } from "@/components/features/person/person-tile";
import type { PersonSliceDTO } from "@/types/social";

/**
 * Horizontal strip of top actors/directors with watch counts, on the site's one
 * person card (`PersonTile`). Stats aggregate by name in v1, so personId may be
 * null: such a tile is not a link (and shows initials without a portrait).
 */
export function TopPeopleRow({ people }: { people: PersonSliceDTO[] }) {
  if (people.length === 0) return null;
  return (
    <div className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-2 scrollbar-hide md:mx-0 md:gap-6 md:px-0">
      {people.map((person, i) => (
        <PersonTile
          key={person.personId ?? `${person.name}-${i}`}
          name={person.name}
          href={person.personId !== null ? getMediaPath("person", person.personId, person.name) : null}
          profilePath={person.profilePath}
          sub={`${person.count} ${person.count === 1 ? "title" : "titles"}`}
        />
      ))}
    </div>
  );
}
