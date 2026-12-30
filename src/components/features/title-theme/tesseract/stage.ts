/** The graphics card's side: pictures in, uniforms, and the order things are drawn in. No state of the play. */
import { PAINTED_ONCE, type Rect } from "../kit";
import { CUBE_FRAG, SPARKS } from "./cube.glsl";
import { CORNER, FLOATS as FOUR_FLOATS, writeFaces } from "./four";
import type { Scene } from "./layout";
import { RING_LIFE, type Bolt, type Ring, type Unfolding } from "./mood";
import { NOISE_SIZE } from "./noise";
import { PANE_FRAG, PANE_VERT } from "./pane.glsl";
import { FULL_VERT, QUAD_VERT, SHARED_FLOATS } from "./scene.glsl";
import { SKY, SKY_FRAG, SPACE_FRAG } from "./space.glsl";

export const PAIRS = [[FULL_VERT, SPACE_FRAG], [QUAD_VERT, CUBE_FRAG], [PANE_VERT, PANE_FRAG], [FULL_VERT, SKY_FRAG]] as const;
/** Clear rim round the title's picture, css px. */
const PAD = 8;
const UNITS = ["uStill", "uNoise", "uLogo", "uRift", "uSky", "uScene"] as const;

export interface View extends Unfolding {
  scene: Scene;
  /** Where its middle is and how much bigger it is than at rest. */
  x: number;
  y: number;
  size: number;
  turn: number[];
  clock: number;
  glow: number;
  charge: number;
  frost: number;
  bend: number;
  bolts: readonly Bolt[];
  rings: readonly Ring[];
  swell: number;
  /** How far space has slid by its turning. */
  slide: { x: number; y: number };
  /** Nothing moves: this picture stays, so it is worth more work. */
  calm: boolean;
}
export interface Stage {
  /** The title's pixels for the size it is drawn at. */
  setTitle: (logo: HTMLImageElement | null, ink: Rect | null, dpr: number) => void;
  /** The cells of rift.ts. */
  setRift: (cells: Float32Array, cols: number, rows: number) => void;
  draw: (v: View, dpr: number) => void;
  dispose: () => void;
}

type Uniforms = (name: string) => WebGLUniformLocation | null;

export function createStage(gl: WebGL2RenderingContext, programs: readonly WebGLProgram[], still: TexImageSource, volume: Uint8Array): Stage {
  const uniforms = programs.map((p): Uniforms => {
    const known = new Map<string, WebGLUniformLocation | null>();
    return (name) => {
      if (!known.has(name)) known.set(name, gl.getUniformLocation(p, name));
      return known.get(name) ?? null;
    };
  });
  const [space, cube, pane, sky] = programs;
  const textures = UNITS.map(() => gl.createTexture());
  const target = (unit: number) => (unit === 1 ? gl.TEXTURE_3D : gl.TEXTURE_2D);
  const bindTo = (name: (typeof UNITS)[number]) => {
    const unit = UNITS.indexOf(name);
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(target(unit), textures[unit]);
  };
  const smooth = (kind: number, min: number, wrap: number) => {
    gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(kind, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(kind, gl.TEXTURE_WRAP_T, wrap);
  };
  bindTo("uStill");
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, still);
  gl.generateMipmap(gl.TEXTURE_2D);
  smooth(gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE);
  bindTo("uNoise");
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, NOISE_SIZE, NOISE_SIZE, NOISE_SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, volume);
  smooth(gl.TEXTURE_3D, gl.LINEAR, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.REPEAT);
  bindTo("uLogo");
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  smooth(gl.TEXTURE_2D, gl.LINEAR, gl.CLAMP_TO_EDGE);
  bindTo("uRift");
  smooth(gl.TEXTURE_2D, gl.LINEAR, gl.CLAMP_TO_EDGE);
  bindTo("uSky");
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGB10_A2, ...SKY);
  smooth(gl.TEXTURE_2D, gl.LINEAR, gl.MIRRORED_REPEAT);

  const shared = new Float32Array(SHARED_FLOATS);
  const sharedBuf = gl.createBuffer();
  gl.bindBuffer(gl.UNIFORM_BUFFER, sharedBuf);
  gl.bufferData(gl.UNIFORM_BUFFER, shared.byteLength, gl.DYNAMIC_DRAW);
  gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, sharedBuf);
  programs.forEach((p, i) => {
    gl.useProgram(p);
    const block = gl.getUniformBlockIndex(p, "Scene");
    if (block !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, block, 0);
    UNITS.forEach((n, unit) => gl.uniform1i(uniforms[i](n), unit));
  });

  const empty = gl.createVertexArray();
  const four = new Float32Array(FOUR_FLOATS);
  const [fourVao, fourBuf, fourIdx] = [gl.createVertexArray(), gl.createBuffer(), gl.createBuffer()];
  gl.bindVertexArray(fourVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, fourBuf);
  gl.bufferData(gl.ARRAY_BUFFER, four.byteLength, gl.DYNAMIC_DRAW);
  [[3, 0], [2, 3], [3, 5], [3, 8]].forEach(([size, offset], at) => {
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, size, gl.FLOAT, false, CORNER * 4, offset * 4);
  });
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, fourIdx);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(Array.from({ length: 24 }, (_, f) => [0, 1, 2, 2, 1, 3].map((k) => f * 4 + k)).flat()), gl.STATIC_DRAW);
  gl.bindVertexArray(empty);

  // The finished picture at half size: the glass looks through it.
  const small = gl.createFramebuffer();
  let [halfW, halfH] = [0, 0];
  const halfSize = (w: number, h: number) => {
    if (w === halfW && h === halfH) return;
    [halfW, halfH] = [w, h];
    bindTo("uScene");
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    smooth(gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, small);
    gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, textures[UNITS.indexOf("uScene")], 0);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
  };

  // Far space, once.
  const far = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, far);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, textures[UNITS.indexOf("uSky")], 0);
  gl.viewport(0, 0, ...SKY);
  gl.useProgram(sky);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(far);

  let titled: Rect | null = null;
  const boltAt = new Float32Array(8);
  const boltPlane = new Float32Array(8);
  const rings = new Float32Array(8);
  const sparks = new Float32Array(SPARKS * 4);

  return {
    setTitle(logo, ink, dpr) {
      titled = null;
      if (!logo || !ink) return;
      const c = document.createElement("canvas");
      Object.assign(c, { width: Math.round((ink.width + 2 * PAD) * dpr), height: Math.round((ink.height + 2 * PAD) * dpr) });
      const g = c.getContext("2d", PAINTED_ONCE);
      if (!g) return;
      g.imageSmoothingQuality = "high";
      g.drawImage(logo, PAD * dpr, PAD * dpr, ink.width * dpr, ink.height * dpr);
      bindTo("uLogo");
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D);
      smooth(gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE);
      titled = ink;
    },
    setRift(cells, cols, rows) {
      bindTo("uRift");
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, cols, rows, 0, gl.RGBA, gl.FLOAT, cells);
      gl.useProgram(space);
      gl.uniform2f(uniforms[0]("uGrid"), cols, rows);
    },

    draw(v, dpr) {
      const { scene } = v;
      const { photo, shown } = scene;
      const [half, reach] = [(scene.edge / 2) * v.size, scene.reach * v.size];
      const [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
      const m = v.turn;
      shared.set([0, 0, scene.width, scene.height, photo.left, photo.top, photo.width, photo.height, shown.left, shown.top, shown.width, shown.height]);
      shared.set([v.x, v.y, half, reach, scene.fade, scene.phone ? 1 : 0, 0, dpr, m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, v.clock, v.glow], 12);
      gl.bindBuffer(gl.UNIFORM_BUFFER, sharedBuf);
      gl.bufferSubData(gl.UNIFORM_BUFFER, 0, shared);
      halfSize(w >> 1, h >> 1);

      // The picture, space and the title.
      gl.viewport(0, 0, w, h);
      gl.disable(gl.BLEND);
      gl.useProgram(space);
      let u = uniforms[0];
      gl.uniform4f(u("uInk"), titled?.left ?? 0, titled?.top ?? 0, titled?.width ?? 0, titled?.height ?? 0);
      gl.uniform1f(u("uPad"), PAD);
      rings.fill(0);
      v.rings.forEach((r, i) => {
        const t = r.age / RING_LIFE;
        const out = 1 - (1 - t) ** 2.2;
        rings.set([r.x, r.y, scene.reach * (0.5 + 4.2 * out), r.power * (1 - t) ** 1.4 * Math.min(1, r.age * 14)], i * 4);
      });
      gl.uniform4fv(u("uRing"), rings);
      gl.uniform4f(u("uState"), v.charge, v.open, v.bend, (scene.phone ? 2.4 : 2.1) / Math.sqrt(v.size));
      gl.uniform3f(u("uSlide"), v.slide.x, v.slide.y, 9 * v.swell + 12 * v.charge);
      gl.uniform4f(u("uOpen"), v.x, v.y, reach, v.panes);
      gl.uniform2f(u("uFour"), v.xw, v.yw);
      gl.bindVertexArray(empty);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, small);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, halfW, halfH, gl.COLOR_BUFFER_BIT, gl.LINEAR);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      bindTo("uScene");
      gl.generateMipmap(gl.TEXTURE_2D);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (v.solid > 0.003) {
        gl.useProgram(cube);
        u = uniforms[1];
        const r = half * 2.02;
        gl.uniform4f(u("uRect"), v.x - r, v.y - r, 2 * r, 2 * r);
        boltAt.fill(0);
        boltPlane.fill(0);
        v.bolts.forEach((b, i) => {
          boltAt.set([...b.at, 0.15 + 2.9 * (1 - Math.exp(-b.age * 7))], i * 4);
          boltPlane.set([...b.plane, b.power * Math.exp(-b.age * 2.6) * Math.min(1, (1.5 - b.age) * 3)], i * 4);
        });
        gl.uniform4fv(u("uBoltAt"), boltAt);
        gl.uniform4fv(u("uBoltPlane"), boltPlane);
        for (let i = 0; i < SPARKS; i++) {
          const [a, k] = [v.clock * (0.22 + 0.07 * (i % 4)) * (i % 2 ? 1 : -1) + i * 2.4, i * 1.7];
          const r3 = 0.34 + 0.5 * ((i * 0.618) % 1);
          const z = Math.sin(a * 0.7 + k) * 0.8;
          sparks.set([Math.cos(a) * r3, z * r3, Math.sin(a) * r3, 0.35 + 0.65 * Math.max(0, Math.sin(v.clock * 0.9 + k * 3)) ** 2], i * 4);
        }
        gl.uniform4fv(u("uSpark"), sparks);
        gl.uniform4f(u("uHeart"), v.charge, v.frost, v.solid, v.swell);
        gl.uniform1f(u("uSamples"), v.calm || dpr < 1.5 ? 4 : 2);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      if (v.panes > 0.003) {
        gl.useProgram(pane);
        u = uniforms[2];
        gl.bindVertexArray(fourVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, fourBuf);
        type Figure = readonly [xw: number, yw: number, size: number, share: number];
        const figure = ([xw, yw, size, share]: Figure, from: number, to: number) => {
          writeFaces(four, v.turn, xw, yw, size);
          gl.uniform1f(u("uShare"), share);
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, four);
          gl.drawElements(gl.TRIANGLES, (to - from) * 6, gl.UNSIGNED_SHORT, from * 12);
        };
        // Two of them, one in the other, turning against each other; the bigger one closes round the smaller.
        const twin: Figure = [v.yw, -v.xw, v.twin, v.panes * v.open * 0.8];
        const main: Figure = [v.xw, v.yw, 1, v.panes];
        const [outer, inner] = v.twin > 1 ? [twin, main] : [main, twin];
        figure(outer, 0, 12);
        figure(inner, 0, 24);
        figure(outer, 12, 24);
        gl.bindVertexArray(empty);
      }
    },
    dispose() {
      textures.forEach((t) => gl.deleteTexture(t));
      gl.deleteFramebuffer(small);
      [empty, fourVao].forEach((a) => gl.deleteVertexArray(a));
      [fourBuf, fourIdx, sharedBuf].forEach((b) => gl.deleteBuffer(b));
    },
  };
}
