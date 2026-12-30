/** The Hobbit: The Battle of the Five Armies: a curtain of ring mail hangs in the open gate, the title forged onto it. */
import { smoothstep } from "../kit";
import { Cloth } from "./cloth";
import { OWN_UNIT, SCREEN_VERT } from "./gl";
import type { Body, HostSpec, Room } from "./host";
import { MAIL_FRAG, MAIL_VERT, TILE_FRAG, TITLE_FRAG, TITLE_VERT } from "./shaders";
import { SPECK_FRAG, SPECK_VERT, speckDrawer, Specks } from "./specks";

const EACH = 10;
const LETTERS = [30, 12] as const;
/** Of the title around its box, css px. */
const MARGIN = 6;
/** Rows are this much of a ring apart, as in the tile. */
const ROW = 0.48;
const [TILE, MAIL, TITLE, SPECK] = [0, 1, 2, 3];

interface Wave {
  x: number;
  y: number;
  from: number;
  much: number;
}

function build(room: Room): Body {
  const { gl, store, scene: s, time, bind, rng, now } = room;
  const size = s.phone ? 0.6 : Math.min(1.15, s.height / 540);
  const ring = s.phone ? 11 : 18 * size;
  const inkRight = s.ink.left + s.ink.width;
  const person = s.people.reduce((m, p) => Math.min(m, p.x), Infinity);
  const right = s.phone ? s.width + 30 : Math.min(person - 34 * size, inkRight + 190 * size);
  const top = s.phone ? s.still.top + s.still.height * 0.62 : -22;
  const cloth = new Cloth({ left: -34, right, top, hem: s.height - (s.phone ? 12 : 22), ground: s.height - 4, calm: { from: s.ink.left, to: inkRight }, size });
  const specks = new Specks(rng);
  const waves: Wave[] = [];
  let snow = 1;
  /** 0: the letters hang on the mail, 1: they stand by themselves. */
  let apart = 0;
  let busy = false;

  store.baked(OWN_UNIT, 512, room.programs[TILE], { uWhich: 0, uZero: 0 }, gl.REPEAT, gl.LINEAR_MIPMAP_LINEAR);
  store.baked(OWN_UNIT + 1, 512, room.programs[TILE], { uWhich: 1, uZero: 0 }, gl.REPEAT, gl.NEAREST);

  const { cols, rows } = cloth;
  const across = Math.round(cloth.wide / ring);
  const down = Math.round(cloth.high / (ring * ROW));
  const sheet = new Float32Array(cols * rows * EACH);
  const order = new Uint32Array((cols - 1) * (rows - 1) * 6);
  for (let j = 0, k = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const o = (j * cols + i) * EACH;
    const v = (j * cols + i) * 3;
    sheet[o + 6] = cloth.rest[v] + cloth.slant[v];
    sheet[o + 7] = cloth.rest[v + 1] + cloth.slant[v + 1];
    sheet[o + 8] = (i / (cols - 1)) * across;
    sheet[o + 9] = (j / (rows - 1)) * down;
    if (i === cols - 1 || j === rows - 1) continue;
    const a = j * cols + i;
    order.set([a, a + 1, a + cols, a + 1, a + cols + 1, a + cols], k);
    k += 6;
  }
  const grid = (data: Float32Array, list: Uint32Array, withUv: boolean) => {
    let points: WebGLBuffer | null = null;
    const array = store.array((attribute) => {
      points = store.buffer(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      attribute(0, 3, EACH, 0);
      attribute(1, 3, EACH, 3);
      attribute(2, 2, EACH, 6);
      if (withUv) attribute(3, 2, EACH, 8);
      store.buffer(gl.ELEMENT_ARRAY_BUFFER, list, gl.STATIC_DRAW);
    });
    return {
      send: () => {
        gl.bindBuffer(gl.ARRAY_BUFFER, points);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
      },
      draw: () => {
        gl.bindVertexArray(array);
        gl.drawElements(gl.TRIANGLES, list.length, gl.UNSIGNED_INT, 0);
      },
    };
  };
  const mail = grid(sheet, order, true);

  // The title: a sheet of its own that goes with the knots under it.
  const [lc, lr] = LETTERS;
  const title = new Float32Array((lc + 1) * (lr + 1) * EACH);
  const titleOrder = new Uint32Array(lc * lr * 6);
  const knots: { a: number; fx: number; fy: number }[] = [];
  for (let j = 0, k = 0; j <= lr; j++) for (let i = 0; i <= lc; i++) {
    const x = s.ink.left - MARGIN + ((s.ink.width + 2 * MARGIN) * i) / lc;
    const y = s.ink.top - MARGIN + ((s.ink.height + 2 * MARGIN) * j) / lr;
    title.set([x, y, 0, 0, 0, 1, x, y], (j * (lc + 1) + i) * EACH);
    let c = 0;
    while (c < cols - 2 && cloth.rest[(c + 1) * 3] < x) c++;
    const [x0, x1] = [cloth.rest[c * 3], cloth.rest[(c + 1) * 3]];
    const r = Math.min(rows - 2, Math.max(0, Math.floor(((y - top) / cloth.high) * (rows - 1))));
    knots.push({ a: r * cols + c, fx: Math.min(1, Math.max(0, (x - x0) / (x1 - x0))), fy: ((y - top) / cloth.high) * (rows - 1) - r });
    if (i === lc || j === lr) continue;
    const a = j * (lc + 1) + i;
    titleOrder.set([a, a + 1, a + lc + 1, a + 1, a + lc + 2, a + lc + 1], k);
    k += 6;
  }
  const letters = grid(title, titleOrder, false);

  const write = () => {
    const { at, slant } = cloth;
    const lie = cloth.mode === "hangs" ? 1 : 0.3;
    for (let v = 0; v < cols * rows; v++) for (let c = 0; c < 3; c++) sheet[v * EACH + c] = at[v * 3 + c] + slant[v * 3 + c] * lie;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const o = (j * cols + i) * EACH;
      const [l, r] = [i ? o - EACH : o, i < cols - 1 ? o + EACH : o];
      const [u, d] = [j ? o - EACH * cols : o, j < rows - 1 ? o + EACH * cols : o];
      const [ax, ay, az] = [sheet[r] - sheet[l], sheet[r + 1] - sheet[l + 1], sheet[r + 2] - sheet[l + 2]];
      const [bx, by, bz] = [sheet[d] - sheet[u], sheet[d + 1] - sheet[u + 1], sheet[d + 2] - sheet[u + 2]];
      let [nx, ny, nz] = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
      const long = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      const side = nz < 0 ? -1 / long : 1 / long;
      [nx, ny, nz] = [nx * side, ny * side, nz * side];
      sheet[o + 3] = nx;
      sheet[o + 4] = ny;
      sheet[o + 5] = nz;
    }
    // Heavy forged pieces: they go with the sheet, but not far.
    const goes = 1 - apart;
    const most = 26 * size;
    knots.forEach(({ a, fx, fy }, v) => {
      const o = v * EACH;
      for (let c = 0; c < 3; c++) {
        const off = (k: number) => at[k * 3 + c] - cloth.rest[k * 3 + c];
        const p = (off(a) * (1 - fx) + off(a + 1) * fx) * (1 - fy) + (off(a + cols) * (1 - fx) + off(a + cols + 1) * fx) * fy;
        title[o + c] = (c < 2 ? title[o + 6 + c] : 8) + most * Math.tanh((p * 0.8) / most) * goes;
        const n = (k: number) => sheet[k * EACH + 3 + c];
        title[o + 3 + c] = ((n(a) * (1 - fx) + n(a + 1) * fx) * (1 - fy) + (n(a + cols) * (1 - fx) + n(a + cols + 1) * fx) * fy) * goes;
      }
    });
    mail.send();
    letters.send();
  };
  const drawSpecks = speckDrawer(store);

  const ripple = (x: number, y: number, much: number) => {
    waves.push({ x, y, from: now(), much });
    if (waves.length > 3) waves.shift();
  };
  const shake = (x: number, y: number, n: number, wide: number, high = 30) => {
    specks.throw({ n, x, y, wide, high, speed: 90, angle: Math.PI / 2, spread: 1.6, size: [0.8, 2.6], color: [0.75, 0.86, 0.95], much: 0.85, life: 1.6, gravity: 260, drag: 1.6, soft: 0.3 });
    specks.throw({ n: Math.ceil(n / 7), x, y, wide, high, speed: 40, angle: Math.PI / 2, spread: 3, size: [16, 60], color: [0.5, 0.62, 0.72], much: 0.06, life: 1.5, gravity: 30, drag: 1.5, soft: 1 });
  };
  const fall = () => {
    if (busy) return;
    busy = true;
    time.over(0.16, (k) => (apart = k));
    time.after(0.1, () => {
      cloth.hold("falls");
      shake(right * 0.5, 40, 60, right, 60);
    });
    time.after(0.62, () => shake(right * 0.5, s.height - 60, 90, right, 40));
    time.over(1.5, (k) => cloth.hold("rises", k * k * (3 - 2 * k)), 1.45);
    time.after(2.98, () => {
      cloth.hold("hangs");
      cloth.blow(right * 0.6, s.height * 0.7, 420 * size, 60, 0, -220);
      ripple(right * 0.5, 0, 0.8);
      busy = false;
    });
    time.over(0.5, (k) => (apart = 1 - k), 3.1);
    snow = 0.25;
    time.over(9, (k) => (snow = 0.25 + 0.75 * k), 4);
  };

  write();
  return {
    click(go, x, y) {
      ripple(x, y, go === 1 ? 1 : 1.25);
      shake(x, y, go === 1 ? 22 : 46, go === 1 ? 90 : 260);
      if (busy) return;
      if (go === 1) cloth.blow(x, y, 200 * size, 0, 60, -1250);
      else if (go === 2) {
        // From behind, and the whole sheet lifts.
        cloth.blow(x, y, 330 * size, x < right / 2 ? 260 : -260, -90, 1150);
        cloth.blow(right, s.height, 400 * size, 420, -120, 700);
      } else fall();
    },
    stroke({ from, to, speed }) {
      if (busy) return;
      cloth.drag((from.x + to.x) / 2, (from.y + to.y) / 2, to.x - from.x, to.y - from.y, 118 * size, 7);
      if (speed > 900 && rng() < 0.3) shake(to.x, to.y, 4, 60);
    },
    hover(p) {
      const v = Math.hypot(p.vx, p.vy);
      if (busy || v < 90 || p.x > right + 40) return false;
      const k = Math.min(1, v / 1500);
      cloth.blow(p.x, p.y, 105 * size, p.vx * 0.07, p.vy * 0.03, -150 * k);
      return true;
    },
    alone() {
      if (busy) return;
      // A gust of the winter comes in through the gate and runs through the whole sheet.
      ripple(right + 40, s.height * 0.62, 0.95);
      cloth.blow(right, s.height * 0.8, 360 * size, -300, -40, 820);
      time.after(0.22, () => cloth.blow(right * 0.62, s.height * 0.7, 300 * size, -120, 0, -520));
      shake(right - 40, s.height * 0.3, 26, 130, 240);
    },
    step(dt) {
      cloth.step(dt);
      const flakes = specks.step(dt);
      const t = now();
      for (let i = waves.length - 1; i >= 0; i--) if (t - waves[i].from > 1.5) waves.splice(i, 1);
      if (cloth.moving || apart > 0) write();
      return cloth.moving || flakes || waves.length > 0;
    },
    draw() {
      const { canvas } = gl;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const t = now();
      const shared = {
        uSun: [0.66, -0.4, 0.64], uDark: [0, right * 0.8, s.phone ? top + 6 : -60, s.phone ? top + 54 : -40],
        uWave: [0, 1, 2].flatMap((i) => {
          const w = waves[i];
          const age = w ? t - w.from : 0;
          return w ? [w.x, w.y, 20 + age * 760, w.much * (1 - smoothstep(0.7, 1.5, age))] : [0, 0, 0, 0];
        }),
      };
      const own = { ...shared, uTileA: OWN_UNIT, uTileB: OWN_UNIT + 1, uMail: [across, down, ring, ring * ROW] };
      gl.disable(gl.DEPTH_TEST);
      if (!s.phone) {
        bind(MAIL, { ...own, uShift: [30 * size, 16 * size, 0], uHem: [1, 0, 0, 0] });
        mail.draw();
      }
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      bind(MAIL, { ...own, uShift: [0, 0, 1 / 400], uHem: [0, snow, 0, 0] });
      mail.draw();
      gl.disable(gl.DEPTH_TEST);
      bind(TITLE, shared);
      letters.draw();
      bind(SPECK);
      drawSpecks(specks.list);
    },
  };
}

export const RING_MAIL: HostSpec = {
  id: "ring-mail",
  picture: "3UbaCMmqOd7mca4Y5DOzY2ZVTyX",
  // The kneeling one and the sword before him.
  people: [
    [0.258, 0.4], [0.28, 0.34], [0.283, 0.2], [0.3, 0.15], [0.32, 0.25], [0.33, 0.33], [0.42, 0.29], [0.44, 0.16], [0.49, 0.09], [0.55, 0.11], [0.585, 0.2],
    [0.58, 0.3], [0.65, 0.38], [0.68, 0.55], [0.7, 0.83], [0.66, 0.93], [0.36, 0.93], [0.35, 0.62], [0.315, 0.58], [0.3, 0.88], [0.283, 0.9], [0.27, 0.6],
  ],
  letters: "mine",
  alone: [0.4, 21, 32],
  programs: [[SCREEN_VERT, TILE_FRAG], [MAIL_VERT, MAIL_FRAG], [TITLE_VERT, TITLE_FRAG], [SPECK_VERT, SPECK_FRAG]],
  area: (s) => {
    const person = s.people.reduce((m, p) => Math.min(m, p.x), Infinity);
    const width = s.phone ? s.width : Math.min(s.width, Math.max(s.ink.left + s.ink.width + 30, Math.min(person + 40, s.ink.left + s.ink.width + 320)));
    const top = s.phone ? Math.max(0, s.still.top + s.still.height * 0.5) : 0;
    return { left: 0, top, width, height: s.height - top };
  },
  build,
};
