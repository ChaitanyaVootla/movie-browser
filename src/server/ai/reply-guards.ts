/**
 * Deterministic clean-up of Cue's final reply, for two things the prompt alone
 * does not stop Kimi K2.5 from doing (both seen in `scripts/measure-cue-tokens.ts`
 * runs, Dec 18 2026):
 *
 * 1. Leaked planning: "The user is asking where to stream Inception. I already
 *    have the streaming info from the previous get_details call…" written as
 *    reply text, before the real answer.
 * 2. Ids from memory: "[MOVIE:152532:Prisoners|…]" when no tool returned 152532
 *    (Prisoners is 146233). A wrong id opens the wrong page. An id is trusted
 *    only when a tool in this thread returned it or it is the current page's
 *    title; otherwise the tag loses its id and the server resolves it by title
 *    (resolve-media-tags.ts), the path the prompt asks for anyway.
 * 3. Repeats: the same [WATCH:movie:27205] twice renders two identical chips.
 */

/** Sentences that are the model talking to itself, never to the user. */
const META_SENTENCE =
  /^(?:the user\b|user (?:is|wants|asked|said)\b|i (?:should|need to|will|already) (?:give|tell|answer|respond|reply|mention|check|use|call|provide|explain|keep|have|look|search|find|recommend)\b|let me (?:check|look|see|think|find|search|call|use|verify|review)\b|from the previous\b|looking at the (?:tool|previous|results?)\b|based on the (?:tool|previous)\b|now i (?:need|should|will|have)\b|okay,? so\b|so the (?:user|answer|tool)\b)/i;

/** A paragraph that is clearly planning: third person "the user", tool names, raw result fields. */
function isMetaParagraph(p: string): boolean {
  const t = p.trim();
  if (!t) return true;
  if (/\bthe user\b/i.test(t)) return true;
  if (/\b(?:get_details|smart_discover|get_page_context|tool call|tool result|flatrate)\b/i.test(t)) return true;
  if (/^-\s*\w+:\s*[[{]/m.test(t)) return true; // "- rent: ["Amazon", …]"
  return META_SENTENCE.test(t);
}

export function stripLeakedReasoning(text: string): string {
  const paragraphs = text.split(/\n{2,}/);
  let start = 0;
  while (start < paragraphs.length - 1 && isMetaParagraph(paragraphs[start])) start++;
  if (start === 0 && !META_SENTENCE.test(paragraphs[0]?.trim() ?? "")) return text;

  // The first kept paragraph may still carry planning sentences ("I should give them that info clearly.").
  const sentences = paragraphs[start].trim().split(/(?<=[.!?])\s+/);
  const kept = sentences.filter((x) => !(META_SENTENCE.test(x) || /\bthe user\b/i.test(x)));
  const first = (kept.length ? kept : sentences).join(" ");
  return [first, ...paragraphs.slice(start + 1)].join("\n\n").trim();
}

/** Every integer a tool returned in this thread: the ids the model may use. */
export function idsFromToolResults(toolContents: readonly string[], pageItemId?: number | null): Set<number> {
  const ids = new Set<number>();
  for (const c of toolContents) for (const m of c.matchAll(/\d+/g)) ids.add(Number(m[0]));
  if (pageItemId) ids.add(pageItemId);
  return ids;
}

/**
 * Tags whose id no tool returned: MOVIE/SERIES/TV and PERSON keep their title
 * and lose the id (resolved by title on the server); RATINGS/WATCH/TRAILER have
 * no title to resolve by, so they are dropped.
 */
export function dropUnverifiedIds(text: string, known: ReadonlySet<number>): string {
  return text
    .replace(/\[(MOVIE|SERIES|TV):(\d+):([^\]]*)\]/gi, (raw, type: string, id: string, rest: string) =>
      known.has(Number(id)) ? raw : `[${type.toUpperCase() === "MOVIE" ? "MOVIE" : "SERIES"}::${rest}]`
    )
    .replace(/\[PERSON:(\d+):([^\]]*)\]/gi, (raw, id: string, name: string) =>
      known.has(Number(id)) ? raw : `[PERSON::${name}]`
    )
    .replace(/\[(RATINGS|WATCH|TRAILER):(?:movie|series|tv):(\d+)\]/gi, (raw, _kind: string, id: string) =>
      known.has(Number(id)) ? raw : ""
    )
    .replace(/[ \t]{2,}/g, " ");
}

/**
 * Removes exact repeats of a tag (two identical chips or cards), and the
 * "(1984)" year hint from cards that already carry an id: the hint only helps a
 * title lookup, and the card would show it.
 */
export function tidyTags(text: string): string {
  const seen = new Set<string>();
  return text
    .replace(/\[(MOVIE|SERIES|TV|RATINGS|WATCH|TRAILER|PERSON|SOURCE|WEB_IMAGE):[^\]]+\]/gi, (raw) => {
      const key = raw.toLowerCase();
      if (seen.has(key)) return "";
      seen.add(key);
      return raw.replace(/^\[(MOVIE|SERIES|TV):(\d+):([^|\]]*?)\s*[([]\d{4}[)\]]\s*(\||\])/i, "[$1:$2:$3$4");
    })
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n");
}
