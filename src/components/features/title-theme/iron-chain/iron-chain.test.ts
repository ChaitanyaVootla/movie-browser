import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { createBodies } from "./bodies";
import { createIron, type Iron } from "./iron";
import { chainLayout, pathAt, type Hero, type Layout } from "./layout";
import { seam, splitLetters, type LogoLetters } from "./letters";
import { BOW, linkMesh, PITCH, shackleMesh, STAKE, stakeMesh, WIDE } from "./meshes";
import { IRON_CHAIN_DEFAULTS } from "./params";
import { crestY, crestZ, groundDepth, groundLine, onScreen } from "./view";

/** Five block letters (the third and fourth joined, like the A and N of the real logo) over a row of small ones. */
function logo(): LogoLetters {
  const [w, h] = [260, 100];
  const alpha = new Uint8Array(w * h);
  const block = (x0: number, x1: number, y0: number, y1: number) => {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) alpha[y * w + x] = 255;
  };
  for (const x of [0, 52, 104, 158, 210]) block(x, x + 46, 0, 70);
  block(148, 160, 60, 68);
  for (let i = 0; i < 6; i++) block(4 + i * 42, 20 + i * 42, 82, 98);
  return { image: {} as HTMLImageElement, w, h, ...splitLetters(alpha, w, h) };
}
const DESK: Hero = { width: 1440, height: 540, phone: false, logo: { left: 48, top: 122, width: 457, height: 178 }, still: [480, 0, 960, 540], words: [584, 380] };
const PHONE: Hero = { width: 390, height: 467, phone: true, logo: { left: 93, top: 187, width: 204, height: 80 }, still: [0, 0, 390, 219], words: [330, 320] };
const layoutOf = (hero: Hero): Layout => {
  const l = chainLayout(hero, IRON_CHAIN_DEFAULTS, logo());
  if (!l) throw new Error("no layout");
  return l;
};
const quiet = { shed: () => {}, knock: () => {}, snapped: () => {}, tight: () => {} };
const run = (iron: Iron, seconds: number) => {
  let moving = true;
  for (let t = 0; t < seconds; t += 1 / 60) moving = iron.step(1 / 60, t * 1000);
  return moving;
};

describe("letters", () => {
  it("cuts two joined letters apart and keeps the small line loose", () => {
    const { boxes } = logo();
    expect(boxes.filter((b) => b.tall)).toHaveLength(5);
    expect(boxes.filter((b) => !b.tall)).toHaveLength(6);
  });
  it("goes down where there is least ink", () => {
    const alpha = new Uint8Array(100 * 4).fill(255);
    for (let y = 0; y < 4; y++) alpha[y * 100 + 47] = 0;
    expect(seam(alpha, 100, { x0: 0, x1: 100, y0: 0, y1: 4 })).toEqual([47, 47, 47, 47]);
  });
});

describe.each([
  ["desktop", DESK],
  ["phone", PHONE],
])("the chain on a %s", (_name, hero) => {
  const l = layoutOf(hero);
  const make = () => createIron(l, createBodies(l), createRng(3), 1, quiet);

  it("runs in front of and behind the letters to a stake on the crest, clear of the two men", () => {
    const z = l.path.points.map((p) => p.z);
    expect(Math.max(...z)).toBeGreaterThan(l.link * 0.2);
    expect(Math.min(...z)).toBeLessThan(-l.link * 0.2);
    const foot = onScreen(l.view, l.foot);
    expect(Math.abs(foot.y - crestY(l.view))).toBeLessThan(l.link * 0.4);
    expect(foot.x).toBeLessThan(l.view.still[0] + 0.6 * l.view.still[2]);
    expect(l.letters.filter((b) => b.order >= 0)).toHaveLength(5);
  });
  it("hangs in whole links, in a sag, and comes to rest", () => {
    const iron = make();
    const moving = run(iron, 4);
    const nodes = iron.chain?.nodes ?? [];
    expect(nodes).toHaveLength(l.stops.length + l.free);
    for (let i = l.stops.length; i < nodes.length - 1; i++)
      expect(Math.hypot(nodes[i + 1].x - nodes[i].x, nodes[i + 1].y - nodes[i].y, nodes[i + 1].z - nodes[i].z)).toBeCloseTo(l.link * PITCH, 0);
    const [a, b] = [nodes[l.stops.length - 1], nodes[nodes.length - 1]];
    const m = nodes[l.stops.length - 1 + Math.floor(l.free / 2)];
    const t = (m.x - a.x) / (b.x - a.x);
    if (hero === DESK) expect(m.y).toBeGreaterThan(a.y + (b.y - a.y) * t + l.link * 0.3);
    expect(moving).toBe(false);
  });
  it("breaks into pieces that keep every link, and all of it comes to rest off the words", () => {
    const iron = make();
    const links = iron.chain?.pieces.length ?? 0;
    iron.snap(Math.floor(links * 0.6), { x: 1, y: 0 });
    expect(iron.chain).toBeNull();
    expect(iron.loose.reduce((n, r) => n + r.pieces.length, 0)).toBe(links);
    const lost = iron.loose.filter((r) => r.lens).reduce((n, r) => n + r.pieces.length, 0);
    expect(run(iron, 12)).toBe(false);
    expect(iron.loose.reduce((n, r) => n + r.pieces.length, 0)).toBe(links - lost);
    for (const n of iron.loose.flatMap((r) => r.nodes)) {
      const p = onScreen(l.view, n);
      expect(Number.isFinite(p.x + p.y)).toBe(true);
      if (hero === PHONE) expect(p.y).toBeLessThan(hero.logo.top);
      else if (p.y > hero.logo.top + hero.logo.height) expect(p.x).toBeGreaterThan(l.wall - l.link);
    }
  });
  it("leaves no iron on the words, wherever it is broken", () => {
    if (hero === PHONE) return;
    for (let seed = 1; seed <= 24; seed++) {
      const iron = createIron(l, createBodies(l), createRng(seed), 1, quiet);
      iron.snap(l.stops.length + (seed % (l.free - 1)), { x: -0.8, y: -0.2 });
      run(iron, 8);
      for (const r of iron.loose)
        r.pieces.forEach((piece, i) => {
          const wide = piece.shackle ? l.shackle * (BOW.half + BOW.bar) : l.link * (WIDE / 2);
          for (const n of [r.nodes[i], r.nodes[i + 1]]) {
            const p = onScreen(l.view, n);
            if (p.y > hero.logo.top + hero.logo.height) expect(p.x - wide * p.k, `seed ${seed}`).toBeGreaterThan(hero.words[0]);
          }
        });
    }
  });
  it("gives way to a long pull, holds the piece that is in the hand, and is drawn tight again", () => {
    const iron = make();
    const index = l.stops.length + Math.floor(l.free * 0.45);
    const from = onScreen(l.view, iron.chain?.nodes[index] ?? { x: 0, y: 0, z: 0 });
    iron.grab(iron.chain ?? iron.loose[0], index, from.x, from.y);
    iron.drag(from.x, from.y + l.link * 0.5, 0, 0);
    run(iron, 0.6);
    expect(iron.chain).not.toBeNull();
    iron.drag(from.x, from.y + l.link * 9, 0, 0);
    run(iron, 1);
    expect(iron.chain).toBeNull();
    expect(iron.held && iron.loose.includes(iron.held.rope)).toBe(true);
    iron.release();
    run(iron, 3);
    iron.renew();
    run(iron, 7);
    expect(iron.chain).not.toBeNull();
    expect(iron.loose).toHaveLength(0);
    expect(iron.feeding).toBe(false);
  });
  it("finds the ground again from where it is seen", () => {
    for (const k of [0.1, 0.5, 1]) {
      const z = crestZ(l.view) + k * l.view.still[3];
      expect(groundDepth(l.view, groundLine(l.view, z))).toBeCloseTo(z, 3);
    }
    expect(pathAt(l.path, 0).z).toBe(0);
  });
});

/** The hero as measured on tablets: the photograph fills its height and hangs on the right edge. */
const tablet = (width: number, height: number, bottom: number): Hero => {
  const wide = (16 / 9) * height;
  return { width, height, phone: false, logo: { left: 32, top: bottom - 158, width: 406, height: 158 }, still: [width - wide, 0, wide, height], words: [567, bottom] };
};
const TABLETS = [768, 800, 820, 860, 900, 960].flatMap((w) => [
  [`${w} wide, short`, tablet(w, 420, 198)] as const,
  [`${w} wide, low`, tablet(w, 480, 258)] as const,
  [`${w} wide, high`, tablet(w, 614, 392)] as const,
  [`${w} wide, tall`, tablet(w, 708, 486)] as const,
]);
describe.each(TABLETS)("on a tablet %s", (_name, hero) => {
  const l = layoutOf(hero);
  /** The words under the title start this far below it. */
  const text = hero.words[1] + 22;
  const men = [0, 1].map((i) => l.view.still[0] + l.view.men[i] * l.view.still[2]);
  const clear = (iron: Iron, when: string) => {
    for (const r of [...(iron.chain ? [iron.chain] : []), ...iron.loose])
      r.pieces.forEach((piece, i) => {
        const wide = piece.shackle ? l.shackle * (BOW.half + BOW.bar) : l.link * (WIDE / 2);
        for (const n of [r.nodes[i], r.nodes[i + 1]]) {
          const p = onScreen(l.view, n);
          if (p.y + wide * 0.6 * p.k > text) expect(p.x - wide * p.k, when).toBeGreaterThan(hero.words[0]);
        }
      });
  };
  it("keeps chain and stake off the words and the two men", () => {
    const iron = createIron(l, createBodies(l), createRng(5), 1, quiet);
    expect(run(iron, 5)).toBe(false);
    clear(iron, "at rest");
    const free = iron.chain?.nodes.slice(l.stops.length) ?? [];
    for (const n of free) {
      const p = onScreen(l.view, n);
      if (p.y > l.view.still[1] + 0.2 * l.view.still[3]) expect(p.x < men[0] || p.x > men[1]).toBe(true);
    }
    if (l.hold === "sky") return expect(onScreen(l.view, l.ring).y).toBeLessThan(-l.link * 0.5);
    const [eye, foot] = [onScreen(l.view, l.eye), onScreen(l.view, l.foot)];
    const half = l.stake * (STAKE.ring + STAKE.bar) * eye.k;
    expect(eye.x + half).toBeLessThan(men[0]);
    if (foot.y > text) expect(Math.min(eye.x, foot.x) - half).toBeGreaterThan(hero.words[0]);
  });
  it("breaks anywhere and leaves the words free", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const iron = createIron(l, createBodies(l), createRng(seed), 1, quiet);
      const last = (iron.chain?.pieces.length ?? 0) - 2;
      iron.snap(1 + ((seed * 5) % last), { x: -0.8, y: -0.2 });
      expect(run(iron, 9), `seed ${seed} rests`).toBe(false);
      clear(iron, `seed ${seed}`);
      iron.renew();
      run(iron, 7);
      expect(iron.chain).not.toBeNull();
      clear(iron, `seed ${seed}, bound again`);
    }
  });
});

describe("forgings", () => {
  it("are closed, finite meshes with unit normals", () => {
    for (const m of [linkMesh(), shackleMesh(), stakeMesh()]) {
      expect(m.indices.length % 3).toBe(0);
      expect(Math.max(...m.indices) * 9 + 9).toBe(m.vertices.length);
      for (let i = 0; i < m.vertices.length; i += 9) {
        expect(Number.isFinite(m.vertices[i] + m.vertices[i + 1] + m.vertices[i + 2])).toBe(true);
        expect(Math.hypot(m.vertices[i + 3], m.vertices[i + 4], m.vertices[i + 5])).toBeCloseTo(1, 2);
      }
    }
  });
});
