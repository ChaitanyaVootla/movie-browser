/** Draws the field: ground, every match with its smoke in one instanced call, the fire, the matches in front of it, the glow over it, small lights and loose sparks. */
import { FRESH, SPENT } from "./crowd";
import { createFire, type Fire } from "./fire";
import { FLOW_UNIT, HEAT_UNIT } from "./gas";
import type { FieldScene } from "./layout";
import { MOST } from "./layout";
import { NET } from "./light";
import { NOISE } from "./noise";
import type { Play } from "./play";
import { GROUND_FRAG, GROUND_VERT, SPARK_FRAG, SPARK_VERT, STEPS, THINGS_FRAG, THINGS_VERT } from "./things.glsl";
import { uniformsOf } from "./uniforms";

export const PROGRAMS = [
  [THINGS_VERT, THINGS_FRAG],
  [GROUND_VERT, GROUND_FRAG],
  [SPARK_VERT, SPARK_FRAG],
] as const;

const STATE_W = 96;
const STATE_H = Math.ceil((MOST * 3) / STATE_W);
const FLOATS = 12;
export const MOST_SPARKS = 90;

export interface Renderer {
  /** A new crowd stands. */
  place: (p: Play) => void;
  /** The fire's own programs have come: from now on it can burn. */
  kindle: (programs: readonly WebGLProgram[], p: Play | null) => void;
  readonly burns: boolean;
  draw: (p: Play) => void;
  dispose: () => void;
}

/** The gas is reckoned at most this often (s): every other picture. */
const REST = 0.021;

export function createRenderer(gl: WebGL2RenderingContext, programs: readonly WebGLProgram[], tile: Uint8Array): Renderer {
  const [things, ground, sparks] = programs;
  const set = uniformsOf(gl, programs);
  const texture = (unit: number, wrap: number, min: number, mag: number) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag);
    return t;
  };
  const textures = [
    texture(0, gl.CLAMP_TO_EDGE, gl.NEAREST, gl.NEAREST),
    texture(1, gl.CLAMP_TO_EDGE, gl.LINEAR, gl.LINEAR),
    texture(2, gl.REPEAT, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR),
    texture(3, gl.CLAMP_TO_EDGE, gl.LINEAR, gl.LINEAR),
  ];
  gl.activeTexture(gl.TEXTURE0);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, STATE_W, STATE_H);
  gl.activeTexture(gl.TEXTURE1);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R16F, NET.w, NET.h);
  gl.activeTexture(gl.TEXTURE2);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, NOISE, NOISE, 0, gl.RGBA, gl.UNSIGNED_BYTE, tile);
  gl.generateMipmap(gl.TEXTURE_2D);
  const units: [string, number][] = [["uState", 0], ["uNet", 1], ["uNoise", 2], ["uCrowd", 3], ["uHeat", HEAT_UNIT], ["uFlow", FLOW_UNIT]];
  for (const p of [things, ground]) {
    gl.useProgram(p);
    for (const [name, unit] of units) gl.uniform1i(gl.getUniformLocation(p, name), unit);
  }
  // Taken up once here: the first spark then finds it ready.
  gl.useProgram(sparks);
  const pass = gl.getUniformLocation(ground, "uPass");
  const night = gl.getUniformLocation(ground, "uNight");
  const grain = gl.getUniformLocation(things, "uGrain");

  const attributes = (vao: WebGLVertexArrayObject | null, buffer: WebGLBuffer | null, vectors: number, every = 1, from = 0) => {
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (let i = 0; i < vectors; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, vectors * 16 * every, (from * vectors + i) * 16);
      gl.vertexAttribDivisor(i, 1);
    }
  };
  const bare = gl.createVertexArray();
  const thingArray = gl.createVertexArray();
  const thingBuffer = gl.createBuffer();
  attributes(thingArray, thingBuffer, 3);
  // The matches alone, without their smoke: the second of every two.
  const stickArray = gl.createVertexArray();
  attributes(stickArray, thingBuffer, 3, 2, 1);
  const sparkArray = gl.createVertexArray();
  const sparkBuffer = gl.createBuffer();
  attributes(sparkArray, sparkBuffer, 2);
  gl.bufferData(gl.ARRAY_BUFFER, MOST_SPARKS * 32, gl.DYNAMIC_DRAW);
  gl.bindVertexArray(null);
  gl.disable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const state = new Float32Array(STATE_W * STATE_H * 4);
  const spark = new Float32Array(MOST_SPARKS * 8);
  let count = 0;
  let fire: Fire | null = null;
  /** Up to when the gas has moved on. */
  let then = 0;
  let told = false;
  let sent = -1;
  const each = () => {
    gl.bindVertexArray(stickArray);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
  };

  const tell = (p: Play) => {
    const c = p.crowd;
    const { front, flame, flare, glow, lean, curl, rise, smoke, gust, fall, hiss, ash, mode, sticks } = c;
    const small = 1 - 0.62 * p.tall.hush;
    for (let i = 0; i < c.n; i++) {
      const o = i * FLOATS;
      state[o] = front[i];
      state[o + 1] = flame[i];
      state[o + 2] = flare[i];
      state[o + 3] = glow[i];
      state[o + 4] = lean[i];
      state[o + 5] = curl[i];
      state[o + 6] = rise[i];
      state[o + 7] = smoke[i];
      state[o + 8] = gust[i];
      // The tall one has a flame of its own: no gas from it.
      state[o + 9] = mode[i] === FRESH || i === p.tall.at ? 0 : (0.72 + sticks[i].seed * 0.56) * small;
      state[o + 10] = mode[i] === SPENT ? ash[i] : flare[i] > 0 ? hiss[i] : 0;
      state[o + 11] = fall[i];
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, STATE_W, Math.ceil((c.n * 3) / STATE_W), gl.RGBA, gl.FLOAT, state);
    // The light was not reckoned anew for this picture.
    if (p.dark > 0 && p.crowd.burning > 0 && p.time - sent < 0.1 && p.time >= sent) return;
    sent = p.time;
    gl.activeTexture(gl.TEXTURE1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NET.w, NET.h, gl.RED, gl.FLOAT, p.net.now);
  };

  return {
    place(p) {
      const { scene: l, crowd: c } = p;
      const data = new Float32Array(c.n * 2 * FLOATS);
      const crowd = new Float32Array(NET.w * NET.h);
      const high = netHeight(l);
      c.sticks.forEach((k, i) => {
        // Smoke behind its match.
        [2, 0].forEach((kind, j) => data.set([k.x, k.y, k.s, k.up, k.tall, k.thick, k.slant, k.turn, i * 4 + kind, k.seed, k.lit, k.open], (i * 2 + j) * FLOATS));
        const [u, v] = [(k.x / l.width) * NET.w, (k.y / high) * NET.h];
        const area = ((k.s * 0.3) / (l.width / NET.w)) * ((k.s * 0.14) / (high / NET.h));
        for (let y = Math.max(0, Math.floor(v) - 4); y <= Math.min(NET.h - 1, Math.floor(v) + 4); y++)
          for (let x = Math.max(0, Math.floor(u) - 4); x <= Math.min(NET.w - 1, Math.floor(u) + 4); x++) crowd[y * NET.w + x] += area * 0.084 * Math.exp(-((x + 0.5 - u) ** 2 + (y + 0.5 - v) ** 2) / 5.3);
      });
      gl.bindBuffer(gl.ARRAY_BUFFER, thingBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      count = c.n;
      gl.activeTexture(gl.TEXTURE3);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, NET.w, NET.h, 0, gl.RED, gl.FLOAT, crowd);
      then = p.time;
      told = false;
      sent = -1;
      fire?.place(p);
    },
    kindle(own, p) {
      fire = createFire(gl, own, each);
      if (p) fire.place(p);
    },
    get burns() {
      return fire !== null;
    },
    draw(p) {
      const l = p.scene;
      // Fire alone changes slowly; whatever leans or grows is told in every picture.
      if (p.crowd.stir + p.crowd.moving > 0 || p.dark === 0 || (told = !told)) tell(p);
      if (fire) {
        // Asked for a picture out of the middle of a fire: the gas catches up first.
        const gap = p.time - then;
        if (gap > 0.5 || gap < 0) for (let k = 60; k > 0; k--) fire.step(p, 0.02);
        else if (gap > REST) fire.step(p, Math.min(0.045, gap));
        if (gap > REST || gap < 0) then = p.time;
      }
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const high = netHeight(l);
      const top = Math.max(0, (p.crowd.sticks[0]?.y ?? 0) - 60);
      gl.useProgram(ground);
      set(1, "uView", l.width, l.height, high, p.time % 400);
      set(1, "uFire", l.fire.x, l.fire.y, count, l.s);
      set(1, "uRect", 0, top, l.width, l.height - top);
      gl.uniform1f(pass, 0);
      gl.uniform1f(night, p.night);
      gl.bindVertexArray(bare);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (p.net.all > 0.001) {
        set(1, "uRect", 0, 0, l.width, l.height);
        gl.uniform1f(pass, 1);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      const matches = (what: number) => {
        gl.useProgram(things);
        set(0, "uOver", what, p.night, 0, 0);
        gl.bindVertexArray(what ? stickArray : thingArray);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, STEPS * 2 + 2, what ? count : count * 2);
      };
      gl.useProgram(things);
      set(0, "uView", l.width, l.height, high, p.time % 400);
      set(0, "uFire", l.fire.x, l.fire.y, count, l.s);
      set(0, "uFace", l.face.x, l.face.y, l.face.r, 0);
      gl.uniform2f(grain, l.width / gl.drawingBufferWidth, 0);
      matches(0);
      if (fire && (p.crowd.burning > 0 || fire.alive)) {
        fire.show(p, p.time - then);
        const a = fire.area;
        gl.useProgram(things);
        if (a) {
          set(0, "uArea", a.x, a.y, a.w, a.h);
          set(0, "uLate", (p.time - then) / a.w, (p.time - then) / a.h, 0, 0);
        }
        matches(1);
        fire.candle(p);
      }
      if (p.crowd.burning + p.crowd.glowing > 0) matches(2);
      const n = Math.min(MOST_SPARKS, p.sparks.length);
      if (!n) return;
      for (let i = 0; i < n; i++) {
        const k = p.sparks[i];
        const heat = Math.min(1, k.life / k.lasts);
        spark.set([k.x, k.y, k.vx * 0.007, k.vy * 0.007, k.r, Math.min(1, heat * 3) * (0.55 + 0.45 * heat), heat * heat, 0], i * 8);
      }
      gl.useProgram(sparks);
      set(2, "uView", l.width, l.height, 0, 0);
      gl.bindVertexArray(sparkArray);
      gl.bindBuffer(gl.ARRAY_BUFFER, sparkBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, spark, 0, n * 8);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    },
    dispose() {
      fire?.dispose();
      textures.forEach((t) => gl.deleteTexture(t));
      [bare, thingArray, stickArray, sparkArray].forEach((a) => gl.deleteVertexArray(a));
      [thingBuffer, sparkBuffer].forEach((b) => gl.deleteBuffer(b));
    },
  };
}

/** The net reaches below the page: the nearest matches have their feet there. */
export const netHeight = (l: FieldScene): number => l.height + l.s * 1.5;
