import { describe, expect, it } from "vitest";
import { MATED, MEN, MOVES, play, positionAfter, same, START, type Position, type Square } from "./game";
import { EACH, HEIGHT, meshOf, profiles } from "./pieces";
import { KINDS } from "./game";
import { cameraOf, viewOf } from "./view";

const at = (p: Position, q: Square) => p.findIndex((s) => s !== null && same(s, q));
/** Whether `who` reaches `to` in one move, by the rules but without looking at checks. */
function reaches(p: Position, who: number, to: Square): boolean {
  const from = p[who];
  if (!from || same(from, to)) return false;
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const [ax, ay] = [Math.abs(dx), Math.abs(dy)];
  const { kind, white } = MEN[who];
  const free = () => {
    const n = Math.max(ax, ay);
    for (let i = 1; i < n; i++) if (at(p, [from[0] + Math.sign(dx) * i, from[1] + Math.sign(dy) * i]) >= 0) return false;
    return true;
  };
  if (kind === "n") return ax * ay === 2;
  if (kind === "k") return Math.max(ax, ay) === 1;
  if (kind === "p") {
    const up = white ? 1 : -1;
    if (dx === 0) return at(p, to) < 0 && (dy === up || (dy === 2 * up && from[1] === (white ? 1 : 6) && free()));
    return ax === 1 && dy === up && at(p, to) >= 0;
  }
  if (kind === "r" && ax * ay !== 0) return false;
  if (kind === "b" && ax !== ay) return false;
  if (kind === "q" && ax * ay !== 0 && ax !== ay) return false;
  return free();
}
const inCheck = (p: Position, white: boolean) => {
  const king = p[MEN.findIndex((m) => m.kind === "k" && m.white === white)];
  return king !== null && MEN.some((m, i) => m.white !== white && reaches(p, i, king));
};

describe("ceiling-chess", () => {
  it("plays a real game: every move is legal, White and Black in turn", () => {
    let p: Position = START;
    MOVES.forEach((m, i) => {
      const { who, taken, after } = play(p, m);
      expect(who, `move ${i}`).toBeGreaterThanOrEqual(0);
      expect(MEN[who].white, `move ${i}`).toBe(i % 2 === 0);
      expect(reaches(p, who, m.to), `move ${i}`).toBe(true);
      if (taken >= 0) expect(MEN[taken].white).not.toBe(MEN[who].white);
      expect(inCheck(after, MEN[who].white), `move ${i} leaves the king in check`).toBe(false);
      p = after;
    });
  });

  it("ends in mate", () => {
    const p = positionAfter(MOVES.length);
    expect(inCheck(p, false)).toBe(true);
    const ways = MEN.flatMap((m, who) => (m.white ? [] : Array.from({ length: 64 }, (_, i): Square => [i % 8, Math.floor(i / 8)]).filter((to) => {
      const other = at(p, to);
      return reaches(p, who, to) && (other < 0 || MEN[other].white) && !inCheck(play(p, { from: p[who] ?? [0, 0], to }).after, false);
    })));
    expect(ways).toEqual([]);
    expect(p[MATED]).toEqual([4, 7]);
  });

  it("makes whole meshes with unit normals", () => {
    for (const kind of KINDS) {
      const { data, list } = meshOf(kind);
      expect(Math.max(...list)).toBeLessThan(data.length / EACH);
      expect(data.every(Number.isFinite)).toBe(true);
      expect(Math.hypot(data[3], data[4], data[5])).toBeCloseTo(1, 3);
      let top = 0;
      for (let i = 1; i < data.length; i += EACH) top = Math.max(top, data[i]);
      expect(Math.abs(top - HEIGHT[kind])).toBeLessThan(0.04);
    }
    expect(profiles().every((r) => r > 0 && r < 0.4)).toBe(true);
  });

  it("keeps the men between the title and her", () => {
    const people = [{ x: 980, y: 40 }, { x: 1300, y: 200 }, { x: 600, y: 520 }];
    const s = { width: 1440, height: 540, phone: false, ink: { left: 48, top: 90, width: 484, height: 234 }, texts: [], still: { left: 475, top: 0, width: 960, height: 540 }, people, corner: { x: 0, y: 0 } };
    const view = viewOf(cameraOf(s), 0);
    const [queen] = view.project(0.5, 0.8, -3.5);
    const [knight] = view.project(2.5, 0.8, -3.5);
    expect(queen).toBeGreaterThan(532);
    expect(knight).toBeLessThan(980);
  });
});
