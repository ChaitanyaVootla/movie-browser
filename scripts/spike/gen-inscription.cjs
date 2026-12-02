/**
 * SPIKE helper: writes src/components/features/universe/lore/inscription.ts from
 * the "Ring Verse (Black Speech)" block in Alcarin Tengwar's own sample texts,
 * so the glyph sequence is the font author's, not a hand transcription.
 * Usage: node scripts/spike/gen-inscription.cjs <path-to-Sample-texts.txt>
 */
const fs = require("node:fs");
const path = require("node:path");

const source = process.argv[2];
if (!source) throw new Error("Pass the path to the font's sample texts file");

const all = fs.readFileSync(source, "utf8").split(/\r?\n/);
const start = all.findIndex((line) => line.startsWith("The Ring Verse"));
if (start < 0) throw new Error("Ring Verse block not found");
const lines = all
  .slice(start + 1)
  .filter((line) => /[-]/.test(line))
  .slice(0, 4)
  .map((line) => line.trim());
if (lines.length !== 4) throw new Error(`Expected 4 lines, found ${lines.length}`);

const BACKSLASH = String.fromCharCode(92);
function escapeNonAscii(text) {
  return [...text]
    .map((char) => {
      const point = char.codePointAt(0);
      return point > 126 ? `${BACKSLASH}u${point.toString(16).padStart(4, "0")}` : char;
    })
    .join("");
}

const out = `/**
 * The Ring inscription in Tengwar (Black Speech mode), as private-use code points
 * for the Alcarin Tengwar font. The sequence is taken verbatim from the sample
 * texts shipped with that font ("The Ring Verse (Black Speech)"); it was not
 * transcribed by hand. Regenerate with scripts/spike/gen-inscription.cjs.
 *
 * Font: Alcarin Tengwar by Toshi Omagari, SIL Open Font License 1.1
 * (public/fonts/alcarin-tengwar/OFL.txt).
 *
 * On the Ring the verse runs in two lines: the first two phrases round the
 * outside of the band, the last two round the inside.
 */
export const INSCRIPTION_FONT = {
  family: "Alcarin Tengwar",
  url: "/fonts/alcarin-tengwar/AlcarinTengwar-Regular.woff2",
} as const;

/** First line: "one ring to rule them all, one ring to find them". */
export const INSCRIPTION_OUTER = "${escapeNonAscii(`${lines[0]} ${lines[1]}`)}";

/** Second line: "one ring to bring them all, and in the darkness bind them". */
export const INSCRIPTION_INNER = "${escapeNonAscii(`${lines[2]} ${lines[3]}`)}";
`;

const target = path.join(__dirname, "..", "..", "src", "components", "features", "universe", "lore", "inscription.ts");
fs.writeFileSync(target, out);
console.log(`wrote ${target}: ${lines.map((line) => [...line].length).join(", ")} characters per line`);
