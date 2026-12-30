/** Drawing in the dirt: you draw a line, and somebody one does not see draws one to it. */
import { between, clamp, type Point, type Rect, type Rng } from "../kit";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { bakeGround, packBodies, type Body } from "../grave-earth/ground/bake-ground";
import { Loose } from "../grave-earth/ground/loose";
import { aside, FIRST_UNIT, give, programOf, type OwnGl } from "../grave-earth/ground/own-gl";
import { BODIES, CRUMB, FLYING, GRASS, HIGH, LINE_FRAGMENT, LINE_VERTEX, MOSS, NEEDLE, STICK, STICK_GROUND, TONES } from "./ground.glsl";
import { answer, curl, even, garland, lengthOf, Lines, SMOOTHING, wreath } from "./lines";

const MOST = 4000;
const STRIDE = 6;
const toneOf = (kind: number, k: number) => TONES[kind] + 0.13 * clamp(k, 0, 1) * (kind === CRUMB ? 2 : 1);

const away = (r: Rect, x: number, y: number) => Math.hypot(Math.max(r.left - x, 0, x - r.left - r.width), Math.max(r.top - y, 0, y - r.top - r.height));

/** Where there is no room beside the title: a row of texts with room on both sides, else the one with the longest free piece. */
export function gapsOf(s: SurfaceScene): { y: number; left: readonly [number, number]; right: readonly [number, number] } | null {
  const end = s.phone ? s.width - 14 : s.ink.left + 330;
  const start = s.phone ? 14 : s.ink.left;
  let best: ReturnType<typeof gapsOf> = null;
  let most = 70;
  for (const t of s.texts) {
    const y = t.top + t.height / 2;
    const row = s.texts.filter((o) => o.top < y && o.top + o.height > y);
    const [a, b] = [Math.min(...row.map((o) => o.left)), Math.max(...row.map((o) => o.left + o.width))];
    const free = Math.max(a - start, end - b) + 2 * Math.max(0, Math.min(a - start, end - b));
    if (free > most) [most, best] = [free, { y, left: [start, a - 14], right: [b + 14, end] }];
  }
  return best;
}

/** Wide pages: how much further the ground goes on, css px at the top and at the foot, to lie under the still's left edge as it does at 1440. */
export function further(s: SurfaceScene): readonly [number, number] {
  const much = s.phone ? 0 : clamp((s.still.left - 500) / 100, 0, 1);
  const right = s.ink.left + s.ink.width;
  return [much * Math.max(0, s.still.left + 0.06 * s.still.width - right - 120), much * Math.max(0, s.still.left + 0.36 * s.still.width - right - 390)];
}

export function areaOf(s: SurfaceScene): Rect {
  if (!s.phone) return { left: 0, top: 0, width: Math.min(s.width, Math.max(s.ink.left + s.ink.width + 420 + further(s)[1], s.width * 0.62)), height: s.height };
  const top = Math.max(0, s.ink.top - 70);
  return { left: 0, top, width: s.width, height: s.height - top };
}

/** Where the ground ends: a point and the direction into it. */
export function edgeOf(s: SurfaceScene): readonly [number, number, number, number] {
  if (s.phone) return [0, s.ink.top - 46, 0, 2.4];
  const right = s.ink.left + s.ink.width;
  const [top, foot] = further(s);
  const [ax, bx] = [right + 120 + top, right + 390 + foot];
  const long = Math.hypot(bx - ax, s.height);
  return [ax, 0, -s.height / long, (bx - ax) / long];
}

/** Pebbles, needles, moss in cushions (more to the edges), and the stick somebody left. */
export function litter(rng: Rng, area: Rect, s: SurfaceScene, size: number, stick: Point | null): Body[] {
  const out: Body[] = [];
  const at = () => ({ x: area.left + rng() * area.width, y: area.top + rng() * area.height });
  const share = (area.width * area.height) / 500_000;
  for (let i = 0; i < 5200 * share; i++) {
    const r = (0.8 + 4.6 * rng() ** 5) * size;
    const p = at();
    out.push([p.x, p.y, r, rng() * 6.3, rng(), CRUMB, -r * 0.25, 0.7, toneOf(CRUMB, 0.25 + 0.75 * rng()), between(rng, 0.9, 1.3)]);
  }
  const near = (p: Point) => Math.max(0, Math.hypot(Math.max(s.ink.left - p.x, 0, p.x - s.ink.left - s.ink.width), Math.max(s.ink.top - p.y, 0, p.y - s.ink.top - s.ink.height)));
  for (let i = 0; i < 60 * share; i++) {
    const p = at();
    if (near(p) < 46 * size) continue;
    const wide = between(rng, 14, 58) * size;
    const n = Math.round(wide * wide * 0.055);
    for (let k = 0; k < n; k++) {
      const [a, d] = [rng() * 6.283, Math.sqrt(rng())];
      const r = between(rng, 2.6, 5.4) * size;
      out.push([p.x + Math.cos(a) * d * wide, p.y + Math.sin(a) * d * wide * 0.72, r, rng() * 6.3, rng(), MOSS, 5.5 * size * (1 - d * d), 0.75, toneOf(MOSS, 0.15 + 0.5 * (1 - d) + 0.35 * rng()), 1]);
    }
  }
  for (let i = 0; i < 230 * share; i++) {
    const p = at();
    if (near(p) < 12 * size && rng() < 0.7) continue;
    out.push([p.x, p.y, between(rng, 0.7, 1.15) * size, rng() * 6.3, rng(), NEEDLE, 1, 1.2, toneOf(NEEDLE, rng()), between(rng, 9, 17)]);
  }
  for (let i = 0; i < 30 * share; i++) {
    const p = at();
    if (near(p) < 30 * size) continue;
    const n = 7 + Math.floor(rng() * 12);
    const lean = rng() * 6.283;
    for (let k = 0; k < n; k++) {
      const turn = lean + (rng() - 0.5) * 3.4;
      const long = between(rng, 9, 21) * size;
      const thin = between(rng, 1.5, 2.3) * size;
      out.push([p.x + Math.cos(turn) * long * 0.8 + (rng() - 0.5) * 9, p.y + Math.sin(turn) * long * 0.8 + (rng() - 0.5) * 9, thin, turn, rng(), GRASS, 3 + 3 * rng(), 1.7, toneOf(GRASS, 0.45 + 0.55 * rng()), long / thin]);
    }
  }
  if (stick) {
    const turn = -0.62;
    out.push([stick.x, stick.y, 5.4 * size, turn, 0.83, STICK, 3, 1.5, toneOf(STICK, 0.6), 13]);
    out.push([stick.x + 22 * size, stick.y - 26 * size, 3 * size, turn - 0.75, 0.71, STICK, 4, 1.5, toneOf(STICK, 0.5), 8]);
  }
  return out;
}

function lineLayer(own: OwnGl | null, area: Rect, lines: Lines, unit: number) {
  if (!own) return () => undefined;
  const { gl } = own;
  const ratio = Math.min(2, own.ratio(area.width));
  const size = [Math.max(1, Math.round(area.width * ratio)), Math.max(1, Math.round(area.height * ratio))] as const;
  const data = new Float32Array(MOST * STRIDE);
  const made = aside(own, () => {
    const program = programOf(gl, LINE_VERTEX, LINE_FRAGMENT, "stick-lines lines");
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, ...size);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const target = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    const [vao, buffer] = [gl.createVertexArray(), gl.createBuffer()];
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    [4, 2].forEach((n, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE * 4, i * 16);
      gl.vertexAttribDivisor(i, 1);
    });
    if (texture) give(own, "uLines", unit, texture);
    return { program, target, vao, buffer };
  });
  return (now: number) => {
    const { program } = made;
    if (!program || !lines.changed) return;
    lines.changed = false;
    const list = lines.list.slice(-MOST);
    list.forEach((p, i) => data.set([p.ax, p.ay, p.bx, p.by, p.w, clamp((p.until - now) / SMOOTHING, 0, 1)], i * STRIDE));
    aside(own, () => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, made.target);
      gl.viewport(0, 0, ...size);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (!list.length) return;
      gl.useProgram(program);
      gl.uniform4f(gl.getUniformLocation(program, "uAt"), area.left, area.top, area.width, area.height);
      gl.enable(gl.BLEND);
      // Where two cross, the nearer middle counts.
      gl.blendEquation(gl.MAX);
      gl.bindVertexArray(made.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, made.buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, list.length * STRIDE);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, list.length);
    });
  };
}

function play({ scene: s, bits, time, rng, now, toLetters, toPeople }: Stage, own: OwnGl | null): Play {
  const size = s.phone ? 0.62 : clamp(s.height / 540, 0.85, 1.3);
  const area = areaOf(s);
  const { ink } = s;
  const right = ink.left + ink.width;
  const at = (dx: number, share: number): Point => ({ x: right + dx * size, y: ink.top + ink.height * share });
  const edge = edgeOf(s);
  const room = (p: Point) => Math.min((p.x - edge[0]) * edge[2] + (p.y - edge[1]) * edge[3], s.phone ? 999 : toPeople(p.x, p.y) - 16);
  const wide = !s.phone && room(at(130, 0.5)) > 30;
  /** The line somebody drew before you came, with the stick beside its end. */
  const gaps = wide ? null : gapsOf(s);
  const fine = 3.3 * (s.phone ? 1 : size);
  /** A small wave with a curl at its end, from `x0` to `x1`. */
  const wave = (x0: number, x1: number, y: number, side: 1 | -1): Point[] => {
    const way = Math.sign(x1 - x0);
    const long = Math.abs(x1 - x0) - 14;
    const p = Array.from({ length: 24 }, (_, i) => ({ x: x0 + (way * long * i) / 23, y: y + 6 + 5 * Math.sin((i / 23) * 9.4 * side) }));
    return even([...p, ...curl(p[23], way > 0 ? -0.2 : Math.PI + 0.2, 13, way > 0 ? -1 : 1, 1.15).slice(1)], 3);
  };
  // Left and right of what stands there, or both on one side.
  const pair = !!gaps && gaps.left[1] - gaps.left[0] > 60 && gaps.right[1] - gaps.right[0] > 60;
  const ours = wide
    ? even([at(14, 1.02), at(48, 0.86), at(84, 0.94), at(122, 1.04), at(160, 0.92), at(186, 0.7), at(178, 0.46)])
    : !gaps ? [] : pair ? wave(gaps.left[1], gaps.left[0], gaps.y, 1) : wave(gaps.right[0], gaps.right[1] - (s.phone ? 26 : 40), gaps.y - 3, 1);
  if (own) bakeGround(own, area, { high: HIGH, glsl: BODIES, bodies: packBodies(litter(rng, area, s, size, wide ? at(98, 0.42) : null)) }, FIRST_UNIT, "stick-lines");
  const loose = new Loose(own, area, rng, { fall: 0, back: 760, drag: 1.4, rub: 7, glsl: FLYING, sun: [0.6, -0.55, 0.58], light: [1.02, 1, 1.04], shade: [0.16, 0.16, 0.19] }, BODIES, FIRST_UNIT + 1, "stick-lines");
  const lines = new Lines();
  const paint = lineLayer(own, area, lines, FIRST_UNIT + 2);
  const thin = Math.max(6.8 * size, 4.4);
  const always = wide ? thin : fine;
  lines.whole(ours, always, Infinity);
  let drawn: Point[] = [];
  let lastAt = -9;
  let replied = true;
  let windUntil = -1;

  const crumbs = (a: Point, b: Point, w: number, n = 2, speed = 90) =>
    loose.fling({ n, x: b.x, y: b.y, wide: w * 0.9, r: [0.6 * size, 2.6 * size], speed: speed * size, angle: Math.atan2(b.y - a.y, b.x - a.x), spread: 1.9, out: speed * 0.9, tone: [0, 0.8], life: 1.1 });
  /** The small row over the large letters. */
  const row: Rect = { left: ink.left + ink.width * 0.17, top: ink.top - 2, width: ink.width * 0.65, height: ink.height * 0.27 };
  const gap = s.phone ? 3.5 : 6 * size;
  const roomAt = (p: Point) => Math.min(toLetters(p.x, p.y), away(row, p.x, p.y), room(p), p.x, s.width - p.x, s.height - p.y, p.y - (s.phone ? ink.top - 8 : area.top), ...s.texts.map((t) => away(t, p.x, p.y)));
  /** Where nothing stands: near the point, and with as much room as one can have there. */
  const spot = (x: number, y: number, r: number): Point & { r: number } => {
    let best = { x, y, r: 0 };
    let least = Infinity;
    for (let py = area.top + 10; py < s.height; py += 12) {
      for (let px = 10; px < area.left + area.width; px += 12) {
        const free_ = Math.min(r, roomAt({ x: px, y: py }) - gap);
        const cost = Math.hypot(px - x, py - y) + (r - free_) * 6;
        if (free_ > 0 && cost < least) [least, best] = [cost, { x: px, y: py, r: free_ }];
      }
    }
    return best;
  };
  /** The nearest place that is ground. */
  const onGround = (p: Point): Point => {
    const q = { ...p };
    for (let i = 0; i < 90 && room(q) < 46; i++) [q.x, q.y] = [q.x - (s.phone ? 0 : 9), Math.min(s.height - 20, q.y + (s.phone ? 6 : 3))];
    return q;
  };
  /** It lifts its stick over the title. */
  const free = (p: Point) => toLetters(p.x, p.y) > gap && away(row, p.x, p.y) > gap;
  const inGround = (path: Point[]) => path.filter((p) => room(p) > 8);
  const reply = (path: readonly Point[], after: number, stay: number, w = thin * 0.92) => {
    const own_ = inGround(answer(path, rng, size));
    const seconds = clamp(lengthOf(own_) / (430 * size), 0.8, 2.3);
    lines.draw(own_, w, now() + after, seconds, stay === Infinity ? Infinity : now() + after + seconds + stay);
  };
  /** To a line one can see it draws along; to one that went under the title it draws a curl beside its end. */
  const answerTo = (path: Point[]) => {
    const end = path[path.length - 1];
    if (path.filter(free).length > path.length * 0.35) return reply(path, 0, 3.4);
    const p = spot(end.x, end.y, 44 * size);
    if (p.r > 8) lines.draw(inGround(curl({ x: p.x - p.r, y: p.y }, -Math.PI / 2, p.r, 1, 1.9)).reverse(), Math.min(thin, p.r * 0.24 + 1), now(), 1.1, now() + 4.6);
  };
  /** The other one's line to the one that is always there. */
  let theirs = 0;
  const visit = () => {
    const mine = ++theirs;
    lines.smooth((p) => (p.until === Infinity && p.w !== always && mine > 1 ? now() + SMOOTHING : null));
    if (wide) return reply(ours, 0, Infinity, thin * 0.9 + 0.001 * mine);
    if (!gaps) return;
    const beside = pair ? wave(gaps.right[0], gaps.right[1], gaps.y, rng() < 0.5 ? 1 : -1) : even(answer(ours, rng, 0.42), 3);
    lines.draw(beside, fine * 0.92 + 0.001 * mine, now(), 2.6, Infinity);
  };

  const pattern = () => {
    const t = now();
    lines.smooth((p) => (p.until === Infinity ? null : t + SMOOTHING), true);
    drawn = [];
    replied = true;
    // The wind comes from the left, when it has been looked at.
    const gone = (path: Point[], w: number, from: number, seconds: number) => lines.draw(path, w, t + from, seconds, t + 6.4);
    if (s.phone) {
      const frame = { left: 15, top: ink.top - 17, width: s.width - 30, height: s.height - ink.top + 1 };
      gone(wreath(frame, [34, 34, 30, 30], (p) => clamp(Math.min(p.x, s.width - p.x, s.height - p.y) * 0.62, 7.5, 10)), 4.3, 0.05, 3.5);
    } else {
      const frame = { left: 27, top: Math.max(38, ink.top - 74 * size), width: right + 104 * size - 27, height: 0 };
      frame.height = s.height - 23 - frame.top;
      gone(inGround(wreath(frame, [80 * size, 200 * size, 90 * size, 40], (p) => clamp(Math.min(p.x - 5, s.height - p.y - 4) * 0.66, 11, 27 * size))), thin * 0.98, 0.05, 3.3);
      // And, where there is room beside the texts, two curls that lean to each other.
      const foot = { x: right - 42 * size, y: s.height - 52 * size };
      if (roomAt({ x: foot.x, y: foot.y - 46 * size }) > 28 * size) {
        gone(curl(foot, -1.95, 33 * size, 1, 1.6), thin * 0.9, 2.5, 0.9);
        gone(curl({ x: foot.x + 5, y: foot.y }, -1.05, 23 * size, -1, 1.5), thin * 0.9, 2.9, 0.9);
      }
    }
    time.after(5, () => {
      windUntil = now() + 2.2;
      lines.smooth((p) => (p.until === Infinity ? null : now() + 0.3 + SMOOTHING * 0.8 + (1.5 * Math.min(p.ax, p.bx)) / area.width));
    });
    for (let k = 5; k < 6.6; k += 0.05) time.after(k, () => {
      const x = area.left - 10 + ((k - 5) / 1.6) * area.width;
      loose.fling({ n: 9, x, y: area.top + area.height * rng(), wide: 90, tall: area.height * 0.5, r: [0.5, 1.5 * size], speed: 520, angle: 0.05, spread: 0.2, out: 60, tone: [0.3, 1], life: 0.7 });
      if (rng() < 0.4) bits.throw({ kind: "puff", n: 1, x, y: area.top + area.height * (0.1 + 0.4 * rng()), wide: 40, size: [16 * size, 60 * size], speed: 260, angle: 0, spread: 0.2, color: [0.5, 0.42, 0.34], life: 1 });
    });
  };

  return {
    stroke: ({ from, to, speed, way }) => {
      const fast = Math.min(1, speed / 1900);
      const t = now();
      if (t - lastAt > 0.45 || !drawn.length) drawn = [from];
      lastAt = t;
      replied = false;
      drawn.push(to);
      if (drawn.length > 160) drawn.shift();
      lines.add(from, to, (7 + 3.4 * fast) * size, t + 4.6);
      // Over the letters the stick finds no hold: it only rubs off crumbs.
      if (!free(to)) loose.fling({ n: 5, x: to.x, y: to.y, wide: 12 * size, r: [0.7 * size, 2.2 * size], speed: (90 + 200 * fast) * size, angle: Math.atan2(to.y - from.y, to.x - from.x), spread: 1.2, out: 120, tone: [0.7, 1], life: 1 });
      crumbs(from, to, 9 * size, way % 20 < 10 ? 3 + Math.round(5 * fast) : 1, 90 + 190 * fast);
      // Only the last bit of a long scribble stays.
      let long = 0;
      for (let i = lines.list.length - 1; i >= 0; i--) {
        const p = lines.list[i];
        if (p.until === Infinity) continue;
        long += Math.hypot(p.bx - p.ax, p.by - p.ay);
        if (long > 1500 * size) p.until = Math.min(p.until, t + SMOOTHING);
      }
    },
    click: (go, x, y) => {
      if (go === 3) return pattern();
      const t = now();
      const p = spot(x, y, 47 * size);
      const r = Math.max(p.r / 1.15, 9);
      const w = Math.min(thin, r * 0.24 + 1);
      crumbs({ x, y: y + 1 }, { x, y }, 8 * size, 34, 230);
      if (roomAt({ x, y }) > gap) lines.add({ x, y }, { x: x + 0.5, y }, 11 * size, t + 5);
      replied = true;
      drawn = [];
      // It answers at once, close by: a curl; the second time two, and a ring of loops round them.
      const turn = rng() * 6.28;
      const round = (a: number, side: 1 | -1, big: number) => inGround(even(curl({ x: p.x + Math.cos(a) * big, y: p.y + Math.sin(a) * big }, a + (side * Math.PI) / 2, big, side, 1.75).reverse()));
      lines.draw(round(turn, 1, go === 1 ? r * 1.15 : r), w, t + 0.12, 0.95, t + 5.6);
      if (go === 2) lines.draw(inGround(garland(p, r * 1.95, r * 1.95, turn, turn + 6.3, 7, r * 0.38)), w * 0.9, t + 0.45, 1.6, t + 6);
    },
    alone: () => visit(),
    step: (dt) => {
      const t = now();
      if (!replied && t - lastAt > 0.5) {
        replied = true;
        if (lengthOf(drawn) > 6) answerTo(drawn.map(onGround));
      }
      const busy = lines.step(t, dt, (a, b, w) => crumbs(a, b, w, 2, 80), free);
      return loose.step(dt) || busy || lines.drawing || !replied || t < windUntil;
    },
    values: () => {
      loose.draw();
      paint(now());
      return {
        uEdge: edge, uPool: s.phone ? [s.width / 2, ink.top + ink.height * 0.5, s.width * 0.75, 190] : [right - ink.width * 0.36, ink.top + ink.height * 0.42, ink.width * 0.86, s.height * 0.5],
        uSmall: [row.left, row.top, row.width, row.height], uGap: gap, uShade: [right + 30 * size, right + 190 * size],
      };
    },
  };
}

export const stickLines = (own: () => OwnGl | null): SurfaceSpec => ({
  id: "stick-lines",
  picture: "25pgiBaB0wjtrqLbckOKFYIwnz1",
  letters: "mine",
  people: [[0.14, 0], [0.224, 0.24], [0.345, 0.348], [0.466, 0.443], [0.506, 0.468], [0.526, 0.604], [0.616, 0.83], [0.706, 0.952], [0.706, 1], [1, 1], [1, 0]],
  material: STICK_GROUND,
  uniforms: { uEdge: "vec4", uPool: "vec4", uShade: "vec2", uSmall: "vec4", uGap: "float" },
  heal: 6,
  rim: 0.3,
  alone: [0.4, 21, 32],
  area: areaOf,
  play: (stage) => play(stage, own()),
});
