/** Now You See Me: a wall of playing cards goes on from the picture's wall of bulbs. The title lies over its cards; they turn, and it is still there. Or is it? */
import { clamp } from "../kit/geometry";
import type { Play, Stage, SurfaceSpec } from "../kit/surface";
import { Cards, GONE, MOST_CARDS, type Grid } from "./cards";
import { CARD_VECS, MATERIAL } from "./material";

/** Two whole rows and some columns are the title's. */
function gridOf(s: Stage["scene"]): { grid: Grid; title: [number, number, number, number] } {
  const { ink } = s;
  const py = clamp(ink.height * 0.82, 44, 112);
  const across = ink.width + py * 0.42;
  const many = Math.max(4, Math.round(across / (py * 0.715)));
  const px = across / many;
  const before = Math.ceil((ink.left - py * 0.21) / px);
  // The two rows lie round the letters, but never under the first line of text.
  const first = Math.min(s.height, ...s.texts.filter((r) => r.top > ink.top + ink.height * 0.8).map((r) => r.top));
  const upper = Math.min(ink.top + ink.height / 2 - py, first - 5 - py * 2);
  const above = Math.ceil(upper / py);
  const left = ink.left - py * 0.21 - before * px;
  const top = upper - above * py;
  const wide = s.phone ? s.width : Math.max(ink.left + ink.width + px, s.still.left + s.still.width * 0.4);
  const cols = Math.min(Math.ceil((wide - left) / px), 26);
  const rows = Math.min(Math.ceil((s.height - top) / py), Math.floor(MOST_CARDS / cols));
  return { grid: { left, top, px, py, cols, rows }, title: [before, above, before + many, above + 2] };
}

function play({ scene: s, time, rng, toPeople, now }: Stage): Play {
  const { grid, title } = gridOf(s);
  const { ink, still, phone } = s;
  const mine = (c: number, r: number) => c >= title[0] && c < title[2] && r >= title[1] && r < title[3];
  const from = still.left + 0.03 * still.width;
  const to = still.left + 0.36 * still.width;
  const below = s.texts.filter((r) => r.top > ink.top + ink.height * 0.8);
  const textTop = Math.min(s.height, ...below.map((r) => r.top));
  const cards = new Cards(grid, (c, r) => {
    if (mine(c, r)) return 0;
    const [x, y] = [grid.left + (c + 0.5) * grid.px, grid.top + (r + 0.5) * grid.py];
    const [falls, shows] = [rng(), rng()];
    if (toPeople(x, y) < grid.px * 0.75) return GONE;
    if (phone && y <= still.top + still.height - grid.py * 0.3) return GONE;
    // The wall gets thinner towards the picture's own bulbs; a few holes in it let a lamp through.
    const thin = phone ? 0 : clamp((x - from) / (to - from), 0, 1);
    if (falls < thin * 1.02 + 0.035) return GONE;
    // Some lie with their faces up, more of them towards the light.
    return y < textTop - grid.py * 0.4 && shows < 0.07 + 0.4 * thin ? 1 : 0;
  });
  const all = Array.from(cards.at.keys()).filter((i) => cards.isCard(i));
  const isMine = (i: number) => mine(i % grid.cols, Math.floor(i / grid.cols));
  const edge = [
    phone ? 0 : Math.max(still.left + 0.1 * still.width, title[2] * grid.px + grid.left), still.top + still.height,
    textTop, Math.max(ink.left + ink.width * 0.6, ...below.map((r) => r.left + r.width)),
  ];
  let blaze = 0;
  let same = -1;
  let shiver = 0;
  let shows = 0;
  const pick = { i: 0, much: 0 };
  let picked = 0;
  const flippedAt = new Map<number, number>();

  /** All cards round a point turn over, the nearest first, and later back. */
  const wave = (x: number, y: number, r: number, speed: number, stay: number) => {
    for (const i of all) {
      const c = cards.center(i);
      const far = Math.hypot(c.x - x, c.y - y);
      if (far > r) continue;
      cards.flip(i, c.x < x ? -1 : 1, far / speed, isMine(i) ? Math.min(stay, 1.5) : stay, rng);
    }
  };
  const near = (x: number, y: number) => {
    const i = cards.near(x, y);
    return { i, ...cards.center(i) };
  };
  /** Which of the twelve the shader draws there. */
  const faceOf = (i: number) => Math.floor(hash(i % grid.cols + 7.3, Math.floor(i / grid.cols) + 7.3) * 12);

  return {
    stroke: ({ from: a, to: b }) => {
      for (const i of cards.under(a, b, grid.px * 0.62)) {
        if (now() - (flippedAt.get(i) ?? -9) < 0.6 || cards.busy(i)) continue;
        flippedAt.set(i, now());
        cards.flip(i, b.x >= a.x ? 1 : -1, 0, isMine(i) ? 0.9 : 2.2, rng);
      }
    },
    click: (go, x, y) => {
      const at = near(x, y);
      const mineNow = ++shows;
      if (go === 1) {
        // Take a card: the nearest one that is not the title's.
        let far = Infinity;
        for (const i of all) {
          const c = cards.center(i);
          const d = Math.hypot(c.x - x, c.y - y);
          if (!isMine(i) && d < far) [pick.i, far] = [i, d];
        }
        picked = faceOf(pick.i);
        same = -1;
        time.over(0.25, (t) => (pick.much = t));
        time.over(0.6, (t) => (pick.much = 1 - t), 5);
        wave(at.x, at.y, grid.py * 2.6, 900, 2.6);
      } else if (go === 2) {
        // Is this your card? All of them are.
        same = picked;
        for (const i of all) {
          const c = cards.center(i);
          const wait = Math.abs(c.x - at.x) / 1500 + Math.abs(c.y - at.y) / 900;
          const way = c.y < at.y ? 1 : -1;
          cards.turn(i, cards.isTurned(i) ? way * 2 : way, wait, 0.4, true);
          cards.turn(i, way * 2, (isMine(i) ? 1.2 : 2.6) + 0.25 * wait, 0.5);
        }
        time.after(5, () => {
          if (mineNow === shows) same = -1;
        });
      } else {
        // Now you don't: every card turns until only its edge is left, the lamps behind stand alone, then all is back.
        for (const i of all) {
          const c = cards.center(i);
          const far = Math.hypot(c.x - at.x, c.y - at.y);
          const way = c.x < at.x ? -1 : 1;
          cards.turn(i, way * (isMine(i) ? 2 + GONE : 1 + GONE), far / 1900, 0.62, true);
          cards.turn(i, way * (isMine(i) ? 4 : 4), 0.42 + rng() * 0.1 - (isMine(i) ? 0.1 : 0) + far / 2600, 0.6);
        }
        time.over(0.5, (t) => (blaze = t * t), 0.3);
        time.over(1.6, (t) => (blaze = (1 - t) ** 2), 1.35);
        time.after(1.2, () => (same = -1));
      }
    },
    alone: (n) => {
      // One hand's breadth of cards after the other turns once round, along the wall; the title stays.
      const row = n % 2 ? title[1] - 1 : title[3];
      const down = n % 2 ? 1 : -1;
      for (const i of all) {
        const c = i % grid.cols;
        const r = Math.floor(i / grid.cols);
        if (Math.abs(r - row) > (n % 2 ? 1 : 0) || isMine(i)) continue;
        cards.flip(i, down, c * 0.055 + Math.abs(r - row) * 0.1, 0.9, rng);
      }
      time.over(1.6, (t) => (shiver = Math.sin(Math.PI * t) * (t >= 1 ? 0 : 1)));
    },
    step: (dt) => cards.step(dt),
    values: () => ({
      uGrid: [grid.left, grid.top, grid.px, grid.py], uCols: [grid.cols, grid.rows], uTitle: title, uCard: cards.numbers(),
      uBulb: [still.left + 0.035 * still.width - 0.0474 * still.width, still.top + 0.087 * still.height - 0.0843 * still.height, 0.1686 * still.height],
      uEdge: edge, uLampAt: [still.left + 0.3 * still.width, still.top + 0.2 * still.height, phone ? 300 : still.width * 0.62],
      uBlaze: blaze, uSame: same, uShiver: shiver, uPick: [pick.i % grid.cols, Math.floor(pick.i / grid.cols), pick.much],
    }),
  };
}

const fract = (v: number) => v - Math.floor(v);
/** The shader's own hash, near enough to tell which card lies where. */
function hash(x: number, y: number): number {
  let [a, b, c] = [fract(x * 0.1031), fract(y * 0.1031), fract(x * 0.1031)];
  const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
  [a, b, c] = [a + d, b + d, c + d];
  return fract((a + b) * c);
}

export const CARD_WALL: SurfaceSpec = {
  id: "card-wall", picture: "zFiUfDYCevV6ilJL26ehcnc0e3c",
  people: [[0.4, 1.02], [0.39, 0.9], [0.35, 0.7], [0.328, 0.6], [0.33, 0.42], [0.36, 0.36], [0.42, 0.3], [0.408, 0.14], [0.45, 0.08], [0.5, 0.13], [0.52, 0.03], [0.6, 0.02], [0.64, 0.12], [0.75, 0.05], [0.84, 0.3], [0.88, 0.1], [0.92, 0], [1.02, 0], [1.02, 1.02]],
  material: MATERIAL,
  uniforms: {
    uGrid: "vec4", uCols: "vec2", uTitle: "vec4", uCard: `vec4[${CARD_VECS}]`, uBulb: "vec3", uEdge: "vec4", uLampAt: "vec3", uBlaze: "float",
    uSame: "float", uShiver: "float", uPick: "vec3",
  },
  letters: "mine", heal: 1, rim: 0, alone: [0.6, 8, 18], follow: true, play,
};
