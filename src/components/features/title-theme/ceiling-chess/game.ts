/** The game on the ceiling: a Queen's Gambit accepted, White gives a rook and mates in ten (pure). */
export type Kind = "p" | "n" | "b" | "r" | "q" | "k";
export const KINDS: readonly Kind[] = ["p", "n", "b", "r", "q", "k"];

/** File 0..7 (a..h) and rank 0..7 (1..8). */
export type Square = readonly [file: number, rank: number];
export interface Man {
  kind: Kind;
  white: boolean;
  home: Square;
}
export interface Move {
  from: Square;
  to: Square;
}

/** 1. d4 d5 2. c4 dxc4 3. e3 Nc6 4. Bxc4 Nb4 5. Qf3 Nc2+ 6. Kd1 Nxa1 7. Qxf7+ Kd7 8. Qf5+ e6 9. Bxe6+ Ke8 10. Qf7 mate */
const SCORE = "d2d4 d7d5 c2c4 d5c4 e2e3 b8c6 f1c4 c6b4 d1f3 b4c2 e1d1 c2a1 f3f7 e8d7 f7f5 e7e6 c4e6 d7e8 f5f7";
const square = (s: string): Square => [s.charCodeAt(0) - 97, Number(s[1]) - 1];
export const MOVES: readonly Move[] = SCORE.split(" ").map((m) => ({ from: square(m), to: square(m.slice(2)) }));
/** So many half moves are on the board when the page opens: the third one is the move the series is named after. */
export const OPENING = 2;

const BACK: readonly Kind[] = ["r", "n", "b", "q", "k", "b", "n", "r"];
export const MEN: readonly Man[] = [true, false].flatMap((white) => [
  ...BACK.map((kind, f): Man => ({ kind, white, home: [f, white ? 0 : 7] })),
  ...BACK.map((_, f): Man => ({ kind: "p", white, home: [f, white ? 1 : 6] })),
]);

export const same = (a: Square, b: Square): boolean => a[0] === b[0] && a[1] === b[1];

/** Where everybody stands; null = taken. */
export type Position = readonly (Square | null)[];
export const START: Position = MEN.map((m) => m.home);

/** The man that moves, the man it takes (or -1), and the position after it. */
export function play(at: Position, move: Move): { who: number; taken: number; after: Position } {
  const who = at.findIndex((q) => q !== null && same(q, move.from));
  const taken = at.findIndex((q) => q !== null && same(q, move.to));
  return { who, taken, after: at.map((q, i) => (i === who ? move.to : i === taken ? null : q)) };
}
export const positionAfter = (halfMoves: number): Position => MOVES.slice(0, halfMoves).reduce<Position>((at, m) => play(at, m).after, START);
/** Black's king: he is mated at the end. */
export const MATED = MEN.findIndex((m) => m.kind === "k" && !m.white);
