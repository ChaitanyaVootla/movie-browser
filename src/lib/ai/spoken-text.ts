/**
 * The words Cue says out loud for a reply: the same words the chat shows
 * (`toChatText`), turned into sentences.
 *
 * Both go through `stripTagsForText`: a title or person tag inside a sentence
 * becomes its name in the text AND the voice; a tag standing on its own (a
 * poster card, a person chip, a ratings or watch chip) is in neither. So the
 * voice never says something that is not on screen.
 */
import { stripTagsForText, toChatText } from "./parse-media-tags";

/** Polly is billed per character; replies average ~430 and rarely need more. */
export const MAX_SPOKEN_CHARS = 700;

/** A spoken string, cut at a sentence end when it runs long. Empty when nothing is worth saying. */
export function toSpokenText(content: string, max: number = MAX_SPOKEN_CHARS): string {
  const named = stripTagsForText(content)
    .replace(/\p{Extended_Pictographic}\uFE0F?/gu, "")
    // Lines become sentences. Done here, before toChatText, which trims line
    // ends and would glue "tonight:" to the next line; so per-line markdown
    // (list markers, headings, quotes) is stripped first.
    .replace(/^[ \t]*(?:[-•*]|\d+[.)]|#+|>)[ \t]+/gm, "")
    .replace(/[ \t]*\n+[ \t]*/g, "\n")
    .replace(/^\n+|\n+$/g, "")
    .replace(/([.!?:;,])\n+/g, "$1 ")
    .replace(/\n+/g, ". ");
  const text = toChatText(named)
    .replace(/\s+([.!?,:;])/g, "$1")
    .replace(/([.!?])\.\s/g, "$1 ")
    .replace(/\s{2,}/g, " ")
    .trim();
  if (!/[a-z]/i.test(text)) return "";
  if (text.length <= max) return text;

  const cut = text.slice(0, max);
  const lastEnd = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  if (lastEnd > max * 0.4) return cut.slice(0, lastEnd + 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${cut.slice(0, lastSpace > 0 ? lastSpace : max)}…`;
}
