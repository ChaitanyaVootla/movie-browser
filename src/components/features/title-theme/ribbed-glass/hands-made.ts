/** The other five hands: typewriter, wood carver, cross-stitch, label maker, scissors and newspaper. Our own words only. */
import { each, flush, lit, mix, PAD_X, PAD_Y, put, sheet, slope, step, strength, unit, type Board, type Rgb } from "./board";
import { at } from "./noise";

/** Rows of type and of tape are this far apart, and one runs along the arms of the P, `ARM` below the top. */
const ROW = 28.4;
const ARM = 22;

const TYPED = "which one of us is typing now? it was not me. ";

/** Typed on cream paper with a worn ribbon; outside the letters one sees the carbon copy. */
export function* typewriter(b: Board): Generator<void, Uint8ClampedArray, void> {
  const { grain: g, d } = b;
  const ctx = sheet(b);
  const [cw, ch] = [21, ROW];
  ctx.font = 'bold 35px "Courier New", Courier, monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff";
  let n = 0;
  for (let y = (PAD_Y + ARM) % ch; y < b.h; y += ch) {
    for (let x = 6; x < b.w; x += cw) {
      const c = TYPED[n++ % TYPED.length];
      const drop = c === "o" || c === "t" ? 1.6 : (b.random() - 0.5) * 1.2;
      ctx.globalAlpha = 0.72 + 0.28 * b.random();
      ctx.fillText(c, x + (b.random() - 0.5) * 0.9, y + drop);
      // Now and then a key is struck twice.
      if (b.random() < 0.09) ctx.fillText(c, x + 1.3, y + drop + 0.4);
    }
    flush(ctx);
    yield;
  }
  const type = yield* strength(b, ctx);
  yield;
  const out = new Uint8ClampedArray(b.w * b.h * 4);
  yield* each(b, (x, y, i) => {
    const [sx, sy] = slope(b, type, x, y, i);
    const inside = step(-0.8, 0.8, d[i]);
    const ink = unit(type[i] * 1.25) * (0.72 + 0.28 * step(0.25, 0.6, at(g.fine, x, y)));
    const row = Math.round((y - PAD_Y - ARM) / ch);
    const colour: Rgb = row === 3 ? [196, 30, 26] : [30, 28, 32];
    const paper = mix([242, 234, 208], [255, 250, 230], at(g.soft, x, y) * 0.6 + at(g.hair, x, y) * 0.4);
    const carbon = mix([14, 17, 30], [30, 34, 54], at(g.soft, x + 30, y) * 0.7 + at(g.fine, x, y) * 0.3);
    const copy = mix(carbon, [92, 100, 136], ink * 0.4);
    const page = mix(paper, colour, ink * 0.94);
    const rim = 1 - step(0, 2.4, Math.abs(d[i] - 1.4));
    put(out, i, mix(copy, page, inside), 0.44 + 0.93 * lit(sx * 0.5, sy * 0.5) + 0.05 * rim * inside, inside);
  });
  return out;
}

/** Cut into a stained oak board with a chisel: the walls of the cut are fresh wood. */
export function* wood(b: Board): Generator<void, Uint8ClampedArray, void> {
  const { grain: g, d } = b;
  const deep = new Float32Array(b.w * b.h);
  yield* each(b, (_x, _y, i) => {
    const v = Math.max(0, d[i]);
    deep[i] = v < 15 ? v : 15 + (v - 15) * 0.12;
  });
  const out = new Uint8ClampedArray(b.w * b.h * 4);
  yield* each(b, (x, y, i) => {
    const wave = at(g.soft, x * 0.5, y) * 42 + at(g.soft, x * 0.25 + 200, y * 2) * 14;
    const ring = 0.5 + 0.5 * Math.sin((y + wave) * 0.34);
    const pore = step(0.66, 0.86, at(g.hair, x, y * 1.4 + wave * 0.6)) * (0.4 + 0.6 * ring);
    const inside = step(-0.6, 0.8, d[i]);
    const [gx, gy] = slope(b, deep, x, y, i, 2);
    // Every push of the chisel leaves its own flat.
    const cut = Math.floor((x * gy - y * gx) / 21 + at(g.soft, x, y) * 2);
    const flat = (at(g.fine, cut * 7, 31) - 0.5) * 0.34;
    const nick = (at(g.hair, y, x) - 0.5) * 0.14;
    const light = lit(-gx * (0.52 + flat) + nick, -gy * (0.52 + flat) + nick);
    const board = mix(mix([74, 42, 22], [138, 84, 46], ring * 0.7 + 0.3 * at(g.soft, x, y)), [34, 18, 10], pore * 0.8);
    const fresh = mix(mix([236, 178, 114], [255, 226, 176], ring * 0.55 + 0.45 * at(g.fine, x, y)), [132, 78, 40], pore * 0.75);
    // Dirt has gathered where the two walls meet.
    const dirt = step(12, 16, d[i]) * 0.16 * at(g.mid, x, y);
    const burr = (1 - unit(Math.abs(d[i] + 0.4) / 1.6)) * step(0.35, 0.6, at(g.mid, x + 9, y));
    const c = mix(board, fresh, inside);
    put(out, i, c, inside * (0.4 + 1.12 * light) * (1 - dirt) + (1 - inside) * (0.82 + 0.1 * at(g.fine, x, y)) + burr * 0.7, step(-2.4, 0.5, d[i]));
  });
  return out;
}

/** One stitch, across and up. */
const CELL = 22;

/** A few big cross-stitches in thick white wool on red cloth. */
export function* stitches(b: Board): Generator<void, Uint8ClampedArray, void> {
  const { grain: g, d } = b;
  const [nx, ny] = [Math.ceil(b.w / CELL) + 1, Math.ceil(b.h / CELL) + 1];
  // Three of them fill the stem of the P, two its arms.
  const [ox, oy] = [(PAD_X + 220) % CELL, (PAD_Y + 4.5) % CELL];
  const kind = new Uint8Array(nx * ny);
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const [x, y] = [(i - 0.5) * CELL + ox, (j - 0.5) * CELL + oy];
      let full = 0;
      for (let k = 0; k < 9; k++) {
        const [px, py] = [Math.round(x + ((k % 3) - 1) * 7), Math.round(y + (Math.floor(k / 3) - 1) * 7)];
        if (px >= 0 && py >= 0 && px < b.w && py < b.h && d[py * b.w + px] > 0) full++;
      }
      if (full > 4) kind[j * nx + i] = 1;
    }
  }
  yield;
  const out = new Uint8ClampedArray(b.w * b.h * 4);
  const R = 4;
  const reach = 0.66 * CELL;
  yield* each(b, (x, y, i) => {
    const [cx, cy] = [Math.floor((x - ox) / CELL) + 1, Math.floor((y - oy) / CELL) + 1];
    const id = cy * nx + cx;
    const k = kind[id];
    const [u, v] = [(((x - ox) % CELL) + CELL) % CELL - CELL / 2 + 0.5, (((y - oy) % CELL) + CELL) % CELL - CELL / 2 + 0.5];
    // The cloth: threads over and under, a hole at every corner.
    const weave = 0.5 + 0.25 * Math.cos(x * 1.4) * (Math.floor(y / 4.5) % 2 ? 1 : -1) + 0.25 * Math.cos(y * 1.4);
    const hole = step(11.5, 15, Math.hypot(u, v));
    let light = (0.62 + 0.5 * weave * at(g.fine, x, y)) * (1 - 0.72 * hole);
    let c: Rgb = [150, 30, 34];
    let thread = 0;
    if (k) {
      const wob = (at(g.fine, cx * 3, cy * 5) - 0.5) * 1.8;
      const [e2, a2] = [(u + v) / Math.SQRT2 - wob, (u - v) / Math.SQRT2];
      const [e1, a1] = [(u - v) / Math.SQRT2 + wob, (u + v) / Math.SQRT2];
      const top = Math.abs(e2) < R && Math.abs(a2) < reach;
      const under = !top && Math.abs(e1) < R && Math.abs(a1) < reach;
      if (top || under) {
        const [e, a] = top ? [e2, a2] : [e1, a1];
        const bow = Math.sqrt(1 - (e / R) ** 2);
        // Two plies twisted round each other.
        const ply = 0.84 + 0.16 * Math.sin(a * 1.05 + e * 0.9 + cx * 2);
        const side = top ? lit((-e / R) * 0.62, (-e / R) * 0.62) : lit((-e / R) * 0.62, (e / R) * 0.62);
        const shade = under ? step(R - 0.6, R + 3, Math.abs(e2)) * 0.3 + 0.7 : 1;
        light = (0.62 + 0.95 * side) * (0.55 + 0.45 * bow) * ply * shade * (1 - 0.35 * step(0.7 * reach, reach, Math.abs(a)));
        light *= 0.92 + 0.16 * at(g.fine, cx * 11, cy * 7) + 0.12 * (at(g.fine, x, y) - 0.5);
        c = [255, 250, 236];
        thread = 1;
      } else light *= 0.6;
    }
    put(out, i, c, light * 1.12, thread);
  });
  return out;
}

/** Strips of embossed plastic tape, stuck down one under the other. */
export function* tape(b: Board): Generator<void, Uint8ClampedArray, void> {
  const { grain: g, d } = b;
  const [body, text, tone] = [sheet(b), sheet(b), sheet(b)];
  const high = ROW;
  text.font = "bold 23px Arial, Helvetica, sans-serif";
  text.textBaseline = "middle";
  let n = 0;
  for (let y = PAD_Y + ARM - ROW / 2; y < PAD_Y + b.inkH - 8; y += high) {
    const mid = Math.min(b.h - 1, Math.round(y + high / 2)) * b.w;
    for (let x = 0; x < b.w; x++) {
      if (d[mid + x] < 0) continue;
      let e = x;
      while (e < b.w && d[mid + e] >= 0) e++;
      const [from, long, lean] = [x - 1 - 4 * b.random(), e - x + 4 + 6 * b.random(), (b.random() - 0.5) * 0.022];
      x = e;
      if (long < 14) continue;
      const colour = [[232, 58, 44], [222, 50, 40], [240, 68, 50]][n % 3];
      for (const c of [body, text, tone]) {
        c.save();
        c.translate(from + long / 2, y + high / 2);
        c.rotate(lean);
        c.beginPath();
        c.rect(-long / 2, -high / 2 + 0.7, long, high - 1.4);
        if (c !== text) {
          c.fillStyle = c === body ? "#fff" : `rgb(${colour.join()})`;
          c.fill();
        }
        c.clip();
        if (c === text) {
          c.fillStyle = "#fff";
          for (let q = -long / 2 - ((n * 23) % 40), k = n * 3; q < long / 2; q += 21, k++) c.fillText("NOT ME · "[k % 9], q, 1);
        }
        c.restore();
      }
      n++;
    }
    [body, text, tone].forEach(flush);
    yield;
  }
  const strip = yield* strength(b, body);
  const raised = yield* strength(b, text);
  const px = tone.getImageData(0, 0, b.w, b.h).data;
  yield;
  // The punch stretches the plastic: white, with soft shoulders.
  const relief = new Float32Array(b.w * b.h);
  yield* each(b, (x, y, i) => {
    if (x < 2 || y < 2 || x > b.w - 3 || y > b.h - 3) return;
    relief[i] = (raised[i] * 2 + raised[i - 1] + raised[i + 1] + raised[i - b.w] + raised[i + b.w] + 0.5 * (raised[i - 2] + raised[i + 2])) / 7;
  });
  const out = new Uint8ClampedArray(b.w * b.h * 4);
  yield* each(b, (x, y, i) => {
    const [sx, sy] = slope(b, relief, x, y, i);
    const [ex, ey] = slope(b, strip, x, y, i);
    const light = lit(sx * 2.6 + ex * 2, sy * 2.6 + ey * 2);
    const shadow = x > 3 && y > 4 ? strip[i - 3 - 4 * b.w] : 0;
    const wall = mix([26, 27, 28], [42, 43, 43], at(g.soft, x, y) * 0.6 + at(g.fine, x, y) * 0.4);
    const white = step(0.35, 0.85, relief[i]);
    const plastic: Rgb = [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]];
    const row = (((y - PAD_Y - ARM + ROW / 2) % high) + high) % high;
    // A lamp lies along the upper edge of every strip.
    const gloss = (Math.exp(-(((row - 5 - 2 * at(g.soft, x * 2, y)) / 2.1) ** 2)) * 0.5 + 60 * step(0.9, 1, light) * 0.01) * (0.6 + 0.4 * at(g.hair, x, y));
    const c = mix(mix(plastic, [232, 240, 238], white * 0.92), [225, 240, 240], unit(gloss));
    const t = strip[i];
    put(out, i, mix(wall, c, t), t * (0.42 + 1.02 * light) + (1 - t) * (1 - 0.6 * shadow), t);
  });
  return out;
}

const HEADS = ["WHO", "SEEN", "LATE", "NO ONE", "FOUND"];
const PRINT = "he was seen at the door and again at the window at the same hour said a neighbour who asked not to be named nobody had come in and nobody had gone out ";

/** Letters cut out of yesterday's newspaper with blunt scissors. */
export function* news(b: Board): Generator<void, Uint8ClampedArray, void> {
  const { grain: g, d } = b;
  const ctx = sheet(b);
  for (const [k, [x0, x1]] of b.letters.entries()) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(PAD_X + x0 - 8, 0, x1 - x0 + 16, b.h);
    ctx.clip();
    ctx.translate(PAD_X + (x0 + x1) / 2, PAD_Y + b.inkH / 2);
    ctx.rotate([-0.07, 0.05, 1.5, -0.04, 0.09][k % 5]);
    ctx.fillStyle = "#fff";
    ctx.textBaseline = "alphabetic";
    const reach = 150;
    const head = -58 + 34 * k - 60 * (k % 2);
    ctx.font = 'bold 92px Georgia, "Times New Roman", serif';
    ctx.globalAlpha = 0.95;
    ctx.fillText(HEADS[k % HEADS.length], -reach + 14 * k, head);
    ctx.font = 'bold 21px Georgia, "Times New Roman", serif';
    ctx.globalAlpha = 0.86;
    for (let y = -reach; y < reach; y += 22) {
      if (y > head - 78 && y < head + 20) continue;
      for (let col = 0; col < 3; col++) ctx.fillText(PRINT.repeat(2).slice(((y + 200) * 3 + col * 41) % 140 | 0, (((y + 200) * 3 + col * 41) % 140 | 0) + 14), -reach + col * 156, y, 146);
    }
    ctx.restore();
    flush(ctx);
    yield;
  }
  const print = yield* strength(b, ctx);
  yield;
  const out = new Uint8ClampedArray(b.w * b.h * 4);
  // Straight snips, never quite on the line.
  const edge = (x: number, y: number, i: number) => d[i] + 3.4 + (at(g.soft, (x >> 1) + 40, (y >> 1) + 90) - 0.5) * 9;
  yield* each(b, (x, y, i) => {
    const e = edge(x, y, i);
    const t = step(-0.7, 0.7, e);
    const back = x > 4 && y > 6 ? step(-7, 5, edge(x - 4, y - 6, i - 4 - 6 * b.w)) : 0;
    const card = mix([28, 34, 32], [44, 52, 48], at(g.soft, x, y) * 0.6 + at(g.fine, x, y) * 0.4);
    const paper = mix([222, 214, 190], [246, 240, 220], at(g.soft, x + 70, y) * 0.55 + at(g.fine, x, y) * 0.45);
    // A picture was printed there: dots.
    const photo = step(0.62, 0.66, at(g.soft, x + 300, y + 130));
    const dot = step(0.1, 0.5, 0.5 + 0.5 * Math.sin((x + y) * 0.6) * Math.sin((x - y) * 0.6) - 0.62 * at(g.soft, x * 2, y * 2 + 60));
    const ink = Math.max(print[i] * (1 - photo), photo * (1 - dot) * 0.8) * (0.74 + 0.26 * at(g.fine, x + 5, y));
    const torn = 1 - step(0.4, 2.2, e);
    const c = mix(mix(paper, [40, 38, 40], ink * 0.84), [255, 253, 246], torn * 0.85);
    // The paper bulges off its glue.
    const bulge = 0.9 + 0.2 * at(g.soft, x * 2 + 11, y * 2);
    put(out, i, mix(card, c, t), t * bulge + (1 - t) * (1 - 0.72 * back), t);
  });
  return out;
}
