/** "DONT OPEN / DEAD INSIDE" in our own hand: one wide brush, in a hurry. The strokes become shader code. Pure. */
import { createRng } from "../kit";

type Stroke = readonly [number, number, number, number];
/** Letters as strokes in a 1 x 1 box, y up. */
const LETTERS: Record<string, readonly Stroke[]> = {
  D: [[0, 0, 0.02, 1], [0, 1, 0.6, 0.86], [0.6, 0.86, 0.92, 0.5], [0.92, 0.5, 0.58, 0.1], [0.58, 0.1, 0, 0]],
  O: [[0.5, 1, 0.1, 0.74], [0.1, 0.74, 0.12, 0.24], [0.12, 0.24, 0.5, 0], [0.5, 0, 0.9, 0.27], [0.9, 0.27, 0.86, 0.78], [0.86, 0.78, 0.5, 1]],
  N: [[0, 0, 0.02, 1], [0.02, 1, 0.84, 0.02], [0.84, 0.02, 0.86, 1]],
  T: [[-0.05, 0.98, 0.95, 1], [0.48, 1, 0.46, 0]],
  P: [[0, 0, 0.03, 1], [0.03, 1, 0.74, 0.92], [0.74, 0.92, 0.78, 0.62], [0.78, 0.62, 0.02, 0.46]],
  E: [[0.02, 0, 0, 1], [0, 1, 0.76, 1.02], [0.02, 0.52, 0.6, 0.55], [0.02, 0, 0.82, 0.04]],
  A: [[0, 0, 0.44, 1], [0.44, 1, 0.92, 0], [0.18, 0.36, 0.74, 0.34]],
  I: [[0.34, 0, 0.36, 1]],
  S: [[0.86, 0.86, 0.46, 1], [0.46, 1, 0.08, 0.76], [0.08, 0.76, 0.82, 0.36], [0.82, 0.36, 0.48, 0], [0.48, 0, 0.02, 0.15]],
};
const WIDE: Record<string, number> = { I: 0.84 };

export interface Word {
  text: string;
  /** Left end of the baseline, size of a letter, how the line climbs. Door units; x from the middle of the pair. */
  x: number;
  y: number;
  w: number;
  h: number;
  climb: number;
}
/** Two words a door: read a door at a time it says something else. */
export const WORDS: readonly Word[] = [
  { text: "DONT", x: -0.71, y: 0.45, w: 0.162, h: 0.25, climb: 0.03 },
  { text: "OPEN", x: 0.1, y: 0.46, w: 0.158, h: 0.24, climb: -0.02 },
  { text: "DEAD", x: -0.7, y: 0.1, w: 0.158, h: 0.25, climb: 0.05 },
  { text: "INSIDE", x: 0.075, y: 0.12, w: 0.119, h: 0.23, climb: -0.025 },
];

/** The strokes of a word in door units, each letter a little off. */
export function strokesOf(word: Word, seed: number): Stroke[] {
  const rng = createRng(seed);
  const out: Stroke[] = [];
  let x = word.x;
  for (const ch of word.text) {
    const wide = WIDE[ch] ?? 1;
    const [up, lean, tall] = [(rng() - 0.5) * 0.03, (rng() - 0.5) * 0.03, word.h * (0.94 + 0.12 * rng())];
    const base = word.y + word.climb * (x - word.x) * 3 + up;
    const at = (u: number, v: number): [number, number] => [x + u * word.w * 0.8 + v * lean, base + v * tall];
    for (const [a, b, c, d] of LETTERS[ch] ?? []) out.push([...at(a, b), ...at(c, d)]);
    x += word.w * wide;
  }
  return out;
}

const vec4 = (v: readonly number[]) => `vec4(${v.map((n) => n.toFixed(4)).join(",")})`;
/**
 * GLSL: every stroke in one constant table and one loop over the strokes of a word (sixty distances
 * written out cost D3D seconds of compiling). `strokes(p, word)` = distance to a word's strokes,
 * `runs(p, word)` = to the paint that ran down from it.
 */
export function warningGlsl(): string {
  const rng = createRng(77);
  const ink: Stroke[][] = WORDS.map((w, i) => strokesOf(w, 1402 + i));
  // A run starts at the foot of a stroke: x, y, length.
  const wet = ink.map((lines, i) => lines.filter(([, b, , d]) => Math.min(b, d) < WORDS[i].y + 0.07).filter(() => rng() < 0.42).map(([a, b, c, d]) => [(b < d ? a : c) + (rng() - 0.5) * 0.01, Math.min(b, d), 0.04 + 0.13 * rng() ** 2, 0]));
  const table = (name: string, rows: readonly (readonly (readonly number[])[])[]) => {
    const all = rows.flat();
    const from = rows.map((_, i) => rows.slice(0, i).reduce((n, r) => n + r.length, 0));
    return `const vec4 ${name}[${all.length}]=vec4[${all.length}](${all.map(vec4).join(",")});const ivec4 ${name}_FROM=ivec4(${from.join(",")}),${name}_TO=ivec4(${from.map((n, i) => n + rows[i].length).join(",")});`;
  };
  return `${table("INK", ink)}
${table("WET", wet)}
float strokes(vec2 p,int w){float d=9.;for(int i=ZERO+INK_FROM[w];i<INK_TO[w];i++){vec4 s=INK[i];vec2 q=p-s.xy,e=s.zw-s.xy;d=min(d,length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.)));}return d;}
float runs(vec2 p,int w){float d=9.;for(int i=ZERO+WET_FROM[w];i<WET_TO[w];i++){vec4 s=WET[i];vec2 q=p-s.xy;float t=clamp(-q.y/s.z,0.,1.);d=min(d,length(vec2(q.x,q.y+t*s.z))+.0125+.004*t-.003*step(.97,t));}return d;}`;
}
