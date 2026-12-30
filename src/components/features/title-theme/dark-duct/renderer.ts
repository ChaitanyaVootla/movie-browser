/** Draws the dark: our ducts once (in slices, so nothing waits), then the air, the light and what hangs in it. */
import { AIR_FRAG, HAZE_FRAG } from "./air.glsl";
import { FACE_FRAG, MARCH_FRAG, SKIN_FRAG } from "./ducts.glsl";
import type { Scene } from "./layout";
import { LIGHT_FRAG, MAX_ROWS } from "./light.glsl";
import { VERT } from "./space.glsl";
import { BIT_FRAG, BIT_VERT, TUBE_FRAG, TUBE_VERT } from "./things.glsl";

export const PROGRAMS = [
  [VERT, MARCH_FRAG],
  [VERT, FACE_FRAG],
  [VERT, SKIN_FRAG],
  [VERT, AIR_FRAG],
  [VERT, HAZE_FRAG],
  [VERT, LIGHT_FRAG],
  [TUBE_VERT, TUBE_FRAG],
  [BIT_VERT, BIT_FRAG],
] as const;
const [MARCH, FACE, SKIN, AIR, HAZE, LIGHT, TUBE, BIT] = [0, 1, 2, 3, 4, 5, 6, 7];

export const TUBE_FLOATS = 8;
export const MAX_TUBE = 640;
export const BIT_FLOATS = 8;
export const MAX_BITS = 96;
/** Pixels of our ducts found per slice. */
const SLICE = 150_000;

export interface Jet {
  x: number;
  y: number;
  dx: number;
  dy: number;
  strength: number;
  width: number;
  reach: number;
  speed: number;
}

export interface Moment {
  time: number;
  dt: number;
  from: readonly [number, number, number];
  aim: readonly [number, number, number];
  /** Strength, width of the beam (1 - cos), mist, how much of the corridor's cold light there is. */
  beam: readonly [number, number, number, number];
  lamp: number;
  jets: readonly Jet[];
  hand: readonly [number, number, number, number];
  handGo: readonly [number, number, number];
  /** How much of it, how far it reaches, how much dried, how far its drops ran. */
  breath: readonly [number, number, number, number];
  tubes: Float32Array;
  tubeCount: number;
  bits: Float32Array;
  bitCount: number;
  /** Whether the air has to move on. */
  airy: boolean;
}

export interface Renderer {
  place: (scene: Scene, width: number, height: number, dpr: number, done: () => void) => void;
  readonly ready: boolean;
  draw: (m: Moment) => void;
  dispose: () => void;
}

interface Target {
  tex: WebGLTexture | null;
  fbo: WebGLFramebuffer | null;
  w: number;
  h: number;
}

export function createRenderer(gl: WebGL2RenderingContext, programs: readonly WebGLProgram[], still: HTMLImageElement, sign: HTMLImageElement | null): Renderer | null {
  // Depth and part share one 32-bit number; without it the page keeps its own picture.
  if (!gl.getExtension("EXT_color_buffer_float")) return null;
  gl.getExtension("OES_texture_float_linear");
  const known = programs.map(() => new Map<string, WebGLUniformLocation | null>());
  let now = 0;
  const run = (i: number) => {
    now = i;
    gl.useProgram(programs[i]);
  };
  const at = (name: string) => {
    const m = known[now];
    if (!m.has(name)) m.set(name, gl.getUniformLocation(programs[now], name));
    return m.get(name) ?? null;
  };
  const u1 = (n: string, a: number) => gl.uniform1f(at(n), a);
  const u3 = (n: string, v: readonly number[]) => gl.uniform3f(at(n), v[0], v[1], v[2]);
  const u4 = (n: string, a: number, b: number, c: number, d: number) => gl.uniform4f(at(n), a, b, c, d);

  const texture = (filter: number, mip = false) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    return t;
  };
  const target = (): Target => ({ tex: null, fbo: gl.createFramebuffer(), w: 0, h: 0 });
  const size = (t: Target, w: number, h: number, bits: 8 | 16 | 32, filter: number) => {
    if (t.w === w && t.h === h) return;
    if (t.tex) gl.deleteTexture(t.tex);
    t.tex = texture(filter);
    if (bits === 32) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, null);
    else if (bits === 16) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
    Object.assign(t, { w, h });
  };
  const into = (t: Target | null) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fbo : null);
    gl.viewport(0, 0, t ? t.w : gl.drawingBufferWidth, t ? t.h : gl.drawingBufferHeight);
  };
  const bind = (unit: number, name: string, t: WebGLTexture | null) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.uniform1i(at(name), unit);
  };

  gl.activeTexture(gl.TEXTURE0);
  const photo = texture(gl.LINEAR, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, still);
  gl.generateMipmap(gl.TEXTURE_2D);
  const letters = texture(gl.LINEAR, true);
  if (sign) {
    const small = document.createElement("canvas");
    [small.width, small.height] = [512, Math.max(1, Math.round((512 * sign.naturalHeight) / sign.naturalWidth))];
    small.getContext("2d", { willReadFrequently: true })?.drawImage(sign, 0, 0, small.width, small.height);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, small);
  } else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  gl.generateMipmap(gl.TEXTURE_2D);

  const [meet, bare, face, skin, more, haze, hang] = [target(), target(), target(), target(), target(), target(), target()];
  let air: [Target, Target] = [target(), target()];
  const none = gl.createVertexArray();
  const strip = (floats: number, most: number, instanced: boolean) => {
    const array = gl.createVertexArray();
    const buffer = gl.createBuffer();
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, most * floats * 4, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 2; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, floats * 4, i * 16);
      if (instanced) gl.vertexAttribDivisor(i, 1);
    }
    return { array, buffer };
  };
  const tube = strip(TUBE_FLOATS, MAX_TUBE, false);
  const bit = strip(BIT_FLOATS, MAX_BITS, true);
  gl.disable(gl.DEPTH_TEST);

  let scene: Scene | null = null;
  let dpr = 1;
  let ready = false;
  let timer = 0;
  let warm = 0;

  const room = (s: Scene, time: number) => {
    u4("uView", s.room.vx, s.room.vy, s.room.f, dpr);
    u4("uHero", s.hero.width, s.hero.height, time, 0);
  };
  const still4 = (s: Scene) => u4("uPhoto", s.photo.left, s.photo.top, s.photo.width, s.photo.height);
  const breath = (s: Scene, m: Moment) => {
    u4("uBreath", s.breath.x, s.breath.y, s.breath.rx, s.breath.ry);
    u4("uBreathGo", ...m.breath);
  };
  const ours4 = (s: Scene) => u4("uOurs", ...s.ours);

  return {
    get ready() {
      return ready;
    },
    place(s, w, h, ratio, done) {
      window.clearTimeout(timer);
      scene = s;
      dpr = ratio;
      ready = false;
      gl.activeTexture(gl.TEXTURE0);
      size(meet, w, h, 32, gl.NEAREST);
      size(bare, w, h, 16, gl.NEAREST);
      size(face, w, h, 16, gl.NEAREST);
      size(skin, w, h, 8, gl.NEAREST);
      size(more, w, h, 8, gl.NEAREST);
      const cell = Math.max(3.2, Math.sqrt((s.hero.width * s.hero.height) / 60_000));
      const [aw, ah] = [Math.round(s.hero.width / cell), Math.round(s.hero.height / cell)];
      for (const a of air) {
        size(a, aw, ah, 16, gl.LINEAR);
        gl.bindFramebuffer(gl.FRAMEBUFFER, a.fbo);
        gl.clearColor(0, 0, 0, 0.5);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      warm = 1;
      const hz = Math.min(0.5, 760 / w);
      size(haze, Math.round(w * hz), Math.round(h * hz), 16, gl.LINEAR);
      size(hang, Math.round(w * 0.5), Math.round(h * 0.5), 8, gl.LINEAR);
      // One band after another: where the rays meet our ducts, then their faces and the three pictures of their surface.
      const steps: (() => void)[] = [];
      const bands = Math.max(1, Math.ceil((w * h) / SLICE));
      const band = (i: number, t: Target) => {
        into(t);
        gl.bindVertexArray(none);
        gl.disable(gl.BLEND);
        gl.enable(gl.SCISSOR_TEST);
        const [y0, y1] = [Math.floor((i * h) / bands), Math.floor(((i + 1) * h) / bands)];
        gl.scissor(0, y0, w, y1 - y0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.disable(gl.SCISSOR_TEST);
      };
      for (let i = 0; i < bands; i++)
        steps.push(() => {
          run(MARCH);
          room(s, 0);
          band(i, meet);
        });
      for (let i = 0; i < bands; i++)
        steps.push(() => {
          run(FACE);
          room(s, 0);
          bind(0, "uMeet", meet.tex);
          band(i, bare);
        });
      [face, skin, more].forEach((t, what) => {
        for (let i = 0; i < bands; i++)
          steps.push(() => {
            run(SKIN);
            room(s, 0);
            ours4(s);
            bind(0, "uMeet", meet.tex);
            bind(1, "uBare", bare.tex);
            gl.uniform1i(at("uWhat"), what);
            band(i, t);
          });
      });
      const go = () => {
        steps.shift()?.();
        gl.flush();
        if (steps.length) timer = window.setTimeout(go, 4);
        else {
          ready = true;
          done();
        }
      };
      timer = window.setTimeout(go, 0);
    },
    draw(m) {
      const s = scene;
      if (!s || !ready) return;
      gl.disable(gl.BLEND);
      gl.bindVertexArray(none);
      const torch = () => {
        u3("uFrom", m.from);
        u3("uAim", m.aim);
        u4("uBeam", ...m.beam);
      };
      if (m.airy || warm) {
        const [a, b] = air;
        run(AIR);
        room(s, m.time);
        bind(0, "uAir", a.tex);
        u1("uDt", warm ? 5 : m.dt);
        warm = 0;
        const jets = new Float32Array(12);
        const go = new Float32Array(12);
        m.jets.slice(0, 3).forEach((j, i) => {
          jets.set([j.x, j.y, j.dx, j.dy], i * 4);
          go.set([j.strength, j.width, j.reach, j.speed], i * 4);
        });
        gl.uniform4fv(at("uJet"), jets);
        gl.uniform4fv(at("uJetGo"), go);
        u4("uHand", ...m.hand);
        u4("uHandGo", m.handGo[0], m.handGo[1], m.handGo[2], 0);
        into(b);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        air = [b, a];
      }
      run(HAZE);
      room(s, m.time);
      still4(s);
      torch();
      u4("uGlow", m.lamp, 0, haze.w, haze.h);
      bind(0, "uAir", air[0].tex);
      bind(1, "uFace", face.tex);
      bind(2, "uMore", more.tex);
      into(haze);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // The cables' shape for their shadows, then the room, then the cables themselves.
      gl.bindVertexArray(tube.array);
      gl.bindBuffer(gl.ARRAY_BUFFER, tube.buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, m.tubes, 0, m.tubeCount * TUBE_FLOATS);
      run(TUBE);
      room(s, m.time);
      torch();
      bind(0, "uHaze", haze.tex);
      into(hang);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      u1("uFlat", 1);
      bind(0, "uHaze", photo);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, m.tubeCount);

      gl.bindVertexArray(none);
      run(LIGHT);
      room(s, m.time);
      still4(s);
      ours4(s);
      torch();
      const l = s.logo;
      u4("uLogo", l ? l.left : -9999, l ? l.top : 0, l ? l.width : 1, l ? l.height : 1);
      const rows = new Float32Array(MAX_ROWS * 4).fill(-9999);
      s.rows.forEach((r, i) => rows.set([r.left + r.width / 2, r.top + r.height / 2, r.width / 2, r.height / 2], i * 4));
      for (let i = s.rows.length; i < MAX_ROWS; i++) rows.set([-9999, -9999, 0, 0], i * 4);
      gl.uniform4fv(at("uRows"), rows);
      u4("uLamp", s.lamp.x, s.lamp.y, m.lamp, 0);
      breath(s, m);
      u4("uFade", ...s.fade);
      bind(0, "uFace", face.tex);
      bind(1, "uSkin", skin.tex);
      bind(2, "uMore", more.tex);
      bind(3, "uStill", photo);
      bind(4, "uHaze", haze.tex);
      bind(5, "uHang", hang.tex);
      bind(6, "uSign", letters);
      into(null);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(tube.array);
      run(TUBE);
      u1("uFlat", 0);
      breath(s, m);
      bind(0, "uHaze", haze.tex);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, m.tubeCount);
      if (!m.bitCount) return;
      gl.bindVertexArray(bit.array);
      gl.bindBuffer(gl.ARRAY_BUFFER, bit.buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, m.bits, 0, m.bitCount * BIT_FLOATS);
      run(BIT);
      room(s, m.time);
      torch();
      breath(s, m);
      bind(0, "uHaze", haze.tex);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m.bitCount);
    },
    dispose() {
      window.clearTimeout(timer);
      for (const t of [meet, bare, face, skin, more, haze, hang, ...air]) {
        gl.deleteTexture(t.tex);
        gl.deleteFramebuffer(t.fbo);
      }
      gl.deleteTexture(photo);
      gl.deleteTexture(letters);
      for (const b of [tube, bit]) {
        gl.deleteVertexArray(b.array);
        gl.deleteBuffer(b.buffer);
      }
      gl.deleteVertexArray(none);
    },
  };
}
