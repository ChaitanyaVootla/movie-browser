/**
 * Subtitles for Cue's spoken reply: the reply is shown one sentence at a time,
 * picked by how far through the audio playback is (by character share). Pure,
 * so the stage only polls a number and swaps text when the index changes.
 */

/** Pieces shorter than this are merged into a neighbour ("Dr." / "Yes."). */
const MIN_PIECE = 24;
/** Default cap for one piece; the stage passes a smaller one for narrow docks. */
export const DEFAULT_MAX_PIECE = 140;

const SENTENCE_END = new Set([".", "!", "?", "…"]);
const CLOSERS = new Set(['"', "'", "”", "’", ")", "]"]);

/** Split at sentence ends: . ! ? … (plus closing quotes) followed by whitespace. */
function rawSentences(text: string): string[] {
  const out: string[] = [];
  let start = 0;
  let i = 0;
  while (i < text.length) {
    if (SENTENCE_END.has(text[i])) {
      let end = i + 1;
      while (end < text.length && (SENTENCE_END.has(text[end]) || CLOSERS.has(text[end]))) end++;
      if (end >= text.length || /\s/.test(text[end])) {
        out.push(text.slice(start, end));
        start = end;
        i = end;
        continue;
      }
    }
    i++;
  }
  if (start < text.length) out.push(text.slice(start));
  return out.map((s) => s.trim()).filter(Boolean);
}

/** Where a long piece may be cut, best first: clause marks, then any space. */
const CLAUSE_BREAKS = [", ", "; ", ": ", " — ", "— ", " – "];

/** Cut one over-long piece near `max`: at the last clause mark, else the last space. */
function capPiece(piece: string, max: number): string[] {
  const out: string[] = [];
  let rest = piece;
  while (rest.length > max) {
    const window = rest.slice(0, max + 1);
    let cut = -1;
    for (const mark of CLAUSE_BREAKS) {
      const at = window.lastIndexOf(mark);
      // Keep the mark with the first half; ignore marks too early to help.
      if (at >= max * 0.4) cut = Math.max(cut, at + mark.trimEnd().length);
    }
    if (cut < 0) {
      cut = window.lastIndexOf(" ");
      if (cut < max * 0.4) cut = max; // one very long word: hard cut
    }
    out.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) out.push(rest);
  return out;
}

/**
 * Split a reply into subtitle pieces: sentences, short ones merged into the
 * next (or, at the end, the previous), long ones cut near `max` characters at a
 * comma or a space. No regex lookbehind (older Safari).
 */
export function splitSentences(text: string, max: number = DEFAULT_MAX_PIECE): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const merged: string[] = [];
  let carry = "";
  for (const sentence of rawSentences(clean)) {
    const piece = carry ? `${carry} ${sentence}` : sentence;
    if (piece.length < MIN_PIECE) carry = piece;
    else {
      merged.push(piece);
      carry = "";
    }
  }
  if (carry) {
    if (merged.length > 0 && merged[merged.length - 1].length + carry.length + 1 <= max) {
      merged[merged.length - 1] = `${merged[merged.length - 1]} ${carry}`;
    } else merged.push(carry);
  }
  const cap = Math.max(MIN_PIECE * 2, Math.floor(max));
  return merged.flatMap((piece) => capPiece(piece, cap));
}

/** Index of the piece playing at `progress` (0..1), by share of characters. */
export function sentenceAt(pieces: readonly string[], progress: number): number {
  if (pieces.length === 0) return 0;
  if (!Number.isFinite(progress) || progress <= 0) return 0;
  const total = pieces.reduce((sum, p) => sum + p.length, 0);
  const target = Math.min(1, progress) * total;
  let seen = 0;
  for (let i = 0; i < pieces.length; i++) {
    seen += pieces[i].length;
    if (target < seen) return i;
  }
  return pieces.length - 1;
}
