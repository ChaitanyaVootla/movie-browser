import type { Metadata } from "next";
import {
  CONTROL_SET,
  CONTROL_SET_EXTRAS,
  type ControlSetEntry,
} from "@/lib/title-looks/control-set";
import { ATMOSPHERE_BASE } from "@/lib/title-looks/control-set-base";
import { CANDIDATES_FETCHED_ON, PROP_CANDIDATES, type PropCandidate } from "@/lib/title-looks/candidates.generated";
import { CANDIDATE_PROPOSALS } from "@/lib/title-looks/candidate-proposals";
import { getTitleLook } from "@/lib/title-looks/registry";
import { getTitleSkin, SKINS_IN_PROGRESS, type SkinId } from "@/lib/title-theme/skins";
import { getMediaPath } from "@/lib/utils";
import { UNREVIEWED, type CandidateRow } from "./candidate-filter";
import { ControlSetBrowser, type Row } from "./control-set-browser";

export const metadata: Metadata = {
  title: "Top 100 control set",
  robots: { index: false, follow: false },
};

function hasFrozenLook(key: string): boolean {
  const [type, id] = key.split(":");
  return getTitleLook(type === "series" ? "series" : "movie", Number(id)) !== null;
}

/** The hand-made prop this title shows, if any: the authored skin, else the registry's. */
function propOf(key: string): SkinId | null {
  const [type, id] = key.split(":");
  const mediaType = type === "series" ? "series" : "movie";
  const authored = getTitleLook(mediaType, Number(id))?.layers?.skin;
  if (authored === null) return null;
  return authored?.id ?? getTitleSkin(mediaType, Number(id))?.id ?? null;
}

function toRow(e: ControlSetEntry): Row {
  return {
    ...e,
    href: getMediaPath(
      e.key.startsWith("series:") ? "series" : "movie",
      Number(e.key.split(":")[1]),
      e.title
    ),
    frozen: hasFrozenLook(e.key),
    prop: propOf(e.key),
    propBuilding: (() => {
      const p = propOf(e.key);
      return p !== null && SKINS_IN_PROGRESS.has(p);
    })(),
  };
}

const CANDIDATE_TITLES = new Map<string, string>(PROP_CANDIDATES.map((c) => [c.key, c.title]));

/** A pool title with the director's proposal and what its page already has. Static data only. */
function toCandidateRow(c: PropCandidate): CandidateRow {
  const lookKey = `${c.type === "tv" ? "series" : "movie"}:${c.id}`;
  const proposal = CANDIDATE_PROPOSALS[c.key];
  const prop = propOf(lookKey);
  const live = prop !== null && !SKINS_IN_PROGRESS.has(prop);
  const frozen = hasFrozenLook(lookKey);
  return {
    ...c,
    ...(proposal ?? UNREVIEWED),
    reviewed: proposal !== undefined,
    done: live || frozen,
    doneAs: live ? prop : frozen ? "look" : null,
    reuseLabel: proposal?.reuse ? (CANDIDATE_TITLES.has(proposal.reuse) ? `the ${CANDIDATE_TITLES.get(proposal.reuse) ?? ""} prop` : proposal.reuse) : null,
    href: getMediaPath(c.type === "tv" ? "series" : "movie", c.id, c.title),
  };
}

/** Review tool, not linked from the site: list on the left, the real page on the right. */
export default function TopControlSetPage() {
  return (
    <ControlSetBrowser
      rows={CONTROL_SET.map(toRow)}
      extras={[...CONTROL_SET_EXTRAS, ...ATMOSPHERE_BASE].map(toRow)}
      candidates={PROP_CANDIDATES.map(toCandidateRow)}
      candidatesFetchedOn={CANDIDATES_FETCHED_ON}
    />
  );
}
