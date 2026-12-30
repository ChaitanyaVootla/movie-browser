/** The title in cubes: letters 6 wide and 9 high with strokes of two, and the painted egg of the finale. All in cubes. */
const SHAPES: Readonly<Record<string, string>> = {
  R: "11111. 111111 11..11 11..11 111111 11111. 11.11. 11..11 11..11",
  E: "111111 111111 11.... 11111. 11111. 11.... 11.... 111111 111111",
  A: ".1111. 111111 11..11 11..11 111111 111111 11..11 11..11 11..11",
  D: "11111. 111111 11..11 11..11 11..11 11..11 11..11 111111 11111.",
  Y: "11..11 11..11 11..11 111111 .1111. ..11.. ..11.. ..11.. ..11..",
  P: "11111. 111111 11..11 11..11 111111 11111. 11.... 11.... 11....",
  L: "11.... 11.... 11.... 11.... 11.... 11.... 11.... 111111 111111",
  O: ".1111. 111111 11..11 11..11 11..11 11..11 11..11 111111 .1111.",
  N: "11..11 111.11 111.11 111111 111111 11.111 11.111 11..11 11..11",
};
const WIDE = 6;
const TALL = 9;
const BETWEEN_ROWS = 2;
const SPACE = 3;

export interface Words {
  cols: number;
  rows: number;
  /** 1 where a letter is, row by row. */
  bits: Uint8Array;
}

const long = (row: string): number => [...row].reduce((m, c) => m + (c === " " ? SPACE - 1 : WIDE + 1), -1);

/** `shift`: how far each row begins from the left, in cubes. */
export function spell(rows: readonly string[], shift: readonly number[]): Words {
  const cols = Math.max(...rows.map((r, i) => long(r) + shift[i]));
  const high = rows.length * (TALL + BETWEEN_ROWS) - BETWEEN_ROWS;
  const bits = new Uint8Array(cols * high);
  rows.forEach((row, r) => {
    let x = shift[r];
    for (const c of row) {
      if (c === " ") {
        x += SPACE - 1;
        continue;
      }
      SHAPES[c].split(" ").forEach((line, y) => {
        for (let i = 0; i < WIDE; i++) if (line[i] === "1") bits[(r * (TALL + BETWEEN_ROWS) + y) * cols + x + i] = 1;
      });
      x += WIDE + 1;
    }
  });
  return { cols, rows: high, bits };
}

/** As the film's own title stands: three rows, the middle one the longest. */
export const TALL_TITLE = spell(["READY", "PLAYER", "ONE"], [3, 0, 10]);
export const LOW_TITLE = spell(["READY PLAYER", "ONE"], [0, 29]);

/** Colours of light: copper, jade and crystal are the three keys, gold is what they are for. */
export const COPPER = 1;
export const JADE = 2;
export const CRYSTAL = 3;
export const GOLD = 4;

/** An egg `high` cubes tall round 0,0. How round it is there (0 at the rim .. 1 in the middle) and its colour; null beside it. */
export function egg(x: number, y: number, high: number): { round: number; kind: number } | null {
  const v = (y / high) * 2;
  if (Math.abs(v) >= 1) return null;
  // Narrower above than below.
  const half = 0.385 * high * Math.sqrt(1 - v * v) * (1 + 0.17 * v);
  const u = x / half;
  if (Math.abs(u) >= 1) return null;
  const teeth = Math.abs((((x + 400) % 6) + 6) % 6 - 3) - 1.5;
  const band = (y + teeth) / high;
  const kind = Math.abs(band + 0.2) < 0.055 ? COPPER : Math.abs(band - 0.01) < 0.06 ? JADE : Math.abs(band - 0.225) < 0.055 ? CRYSTAL : GOLD;
  return { round: Math.sqrt(1 - Math.min(1, u * u * (1 - v * v) + v * v)), kind };
}
