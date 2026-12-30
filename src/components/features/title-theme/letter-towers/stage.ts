/** The drawing side: textures, the two meshes and one draw of everything. Nothing here knows why. */
import { whenLinked } from "../kit";
import { crossing, PER_BUILDING, PER_FRONT } from "./city";
import { FRONT_H, FRONT_W, ROOF, ROOFS, STYLES, type Fronts } from "./facades";
import { MAN_H, MAN_W } from "./him";
import type { Room } from "./layout";
import { SHEET } from "./noise";
import type { Shade } from "./shade";
import { GROUND_FRAG, GROUND_VERT, SOLID_FRAG, SOLID_VERT, TITLE_FRAG, TITLE_VERT, TOWERS } from "./shaders";
import type { Story } from "./story";

const UNIT = { uLight: 0, uSkin: 1, uRoofs: 2, uNoise: 3, uMan: 4, uShadow: 5, uLogo: 6 } as const;
type Slot = keyof typeof UNIT;

export interface View {
  nadir: { x: number; y: number };
  eye: number;
  time: number;
  traffic: number;
  /** How bright the two red lamps are. */
  mast: number;
}

interface Pass {
  program: WebGLProgram;
  at: (name: string) => WebGLUniformLocation | null;
}

export interface Stage {
  readonly ready: boolean;
  logo: (image: TexImageSource) => void;
  fronts: (f: Fronts, layer: number) => void;
  sheets: (noise: Uint8Array, roofs: Uint8Array, man: Uint8Array | null) => void;
  shade: (s: Shade) => void;
  build: (room: Room, scale: number, fronts: Float32Array, city: Float32Array, things: Float32Array) => void;
  draw: (view: View, story: Story) => void;
  dispose: () => void;
}

export function createStage(canvas: HTMLCanvasElement, onReady: () => void): Stage {
  let gl: WebGL2RenderingContext | null = null;
  let [solid, ground, title]: (Pass | null)[] = [null, null, null];
  const textures = new Map<Slot, WebGLTexture>();
  const meshes: { vao: WebGLVertexArrayObject; buffer: WebGLBuffer; count: number }[] = [];
  let room: Room | null = null;
  let scale = 1;
  let shade: Shade | null = null;
  const towers = new Float32Array(TOWERS * 4);

  const pass = (g: WebGL2RenderingContext, program: WebGLProgram): Pass => {
    const known = new Map<string, WebGLUniformLocation | null>();
    return {
      program,
      at: (name) => {
        let l = known.get(name);
        if (l === undefined) known.set(name, (l = g.getUniformLocation(program, name)));
        return l;
      },
    };
  };

  function texture(slot: Slot, target: number, set: (g: WebGL2RenderingContext) => void, wrap: number, mips: boolean): void {
    if (!gl) return;
    const old = textures.get(slot);
    if (old) gl.deleteTexture(old);
    const t = gl.createTexture();
    textures.set(slot, t);
    gl.activeTexture(gl.TEXTURE0 + UNIT[slot]);
    gl.bindTexture(target, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texParameteri(target, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(target, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    set(gl);
  }
  const sharp = (g: WebGL2RenderingContext, target: number) => {
    const far = g.getExtension("EXT_texture_filter_anisotropic");
    if (far) g.texParameterf(target, far.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  };

  const stop = whenLinked(
    canvas,
    { alpha: true, antialias: true, premultipliedAlpha: true, depth: true, powerPreference: "low-power" },
    [
      [SOLID_VERT, SOLID_FRAG],
      [GROUND_VERT, GROUND_FRAG],
      [TITLE_VERT, TITLE_FRAG],
    ],
    "letter-towers",
    (g, a, b, c) => {
      gl = g;
      [solid, ground, title] = [pass(g, a), pass(g, b), pass(g, c)];
      for (let i = 0; i < 3; i++) {
        const [vao, buffer] = [g.createVertexArray(), g.createBuffer()];
        g.bindVertexArray(vao);
        g.bindBuffer(g.ARRAY_BUFFER, buffer);
        for (const at of [0, 1]) {
          g.enableVertexAttribArray(at);
          g.vertexAttribPointer(at, 4, g.FLOAT, false, PER_FRONT * 4, at * 16);
          g.vertexAttribDivisor(at, 1);
        }
        meshes.push({ vao, buffer, count: 0 });
      }
      for (const p of [solid, ground, title]) {
        g.useProgram(p.program);
        for (const slot of Object.keys(UNIT) as Slot[]) g.uniform1i(p.at(slot), UNIT[slot]);
      }
      onReady();
      return () => {
        meshes.forEach((m) => (g.deleteVertexArray(m.vao), g.deleteBuffer(m.buffer)));
        textures.forEach((t) => g.deleteTexture(t));
        textures.clear();
        meshes.length = 0;
        gl = null;
      };
    },
  );

  const shared = (g: WebGL2RenderingContext, p: Pass, r: Room, v: View, s: Story) => {
    g.useProgram(p.program);
    const o = crossing(r);
    g.uniform2f(p.at("uRes"), canvas.width, canvas.height);
    g.uniform2f(p.at("uV"), v.nadir.x, v.nadir.y);
    g.uniform2f(p.at("uO"), o.x, o.y);
    g.uniform1f(p.at("uScale"), scale);
    g.uniform1f(p.at("uU"), r.u);
    g.uniform1f(p.at("uEye"), v.eye);
    g.uniform1f(p.at("uDeep"), r.deep);
    g.uniform1f(p.at("uTime"), v.time);
    g.uniform4f(p.at("uSide"), r.side[0], r.side[1], r.brow[0], r.brow[1]);
    g.uniform4f(p.at("uWords"), r.words.left, r.words.top, r.words.left + r.words.width, r.words.top + r.words.height);
    g.uniform4f(p.at("uPic"), r.picture.left, r.picture.top, 1 / r.picture.width, 1 / r.picture.height);
    g.uniform4f(p.at("uTitle"), r.ink.left, r.ink.top, r.ink.left + r.ink.width, r.ink.top + r.ink.height);
    g.uniform4f(p.at("uWisp"), s.wisp.on, s.wisp.deep, s.wisp.x, s.wisp.y);
    // Under the street at first; just below the roofs when it is up.
    g.uniform3f(p.at("uSea"), r.deep * (1.25 - 1.16 * s.sea), Math.min(1, s.sea * 6), 0);
    g.uniform2f(p.at("uSun"), s.sun, 135 * r.u);
    if (shade) g.uniform4f(p.at("uShade"), shade.box.left, shade.box.top, 1 / shade.box.width, 1 / shade.box.height);
  };

  return {
    get ready() {
      return gl !== null && !gl.isContextLost();
    },
    logo: (image) =>
      texture("uLogo", WebGL2RenderingContext.TEXTURE_2D, (g) => {
        g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, image);
        g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        g.generateMipmap(g.TEXTURE_2D);
        sharp(g, g.TEXTURE_2D);
      }, WebGL2RenderingContext.CLAMP_TO_EDGE, true),
    fronts: (f, layer) => {
      const target = WebGL2RenderingContext.TEXTURE_2D_ARRAY;
      const levels = 8;
      if (layer === 0) {
        texture("uLight", target, (g) => (g.texStorage3D(target, levels, g.RGBA8, FRONT_W, FRONT_H, STYLES), sharp(g, target)), WebGL2RenderingContext.REPEAT, true);
        texture("uSkin", target, (g) => (g.texStorage3D(target, levels, g.RG8, FRONT_W, FRONT_H, STYLES), sharp(g, target)), WebGL2RenderingContext.REPEAT, true);
      }
      if (!gl) return;
      const n = FRONT_W * FRONT_H;
      gl.activeTexture(gl.TEXTURE0 + UNIT.uLight);
      gl.texSubImage3D(target, 0, 0, 0, layer, FRONT_W, FRONT_H, 1, gl.RGBA, gl.UNSIGNED_BYTE, f.light, layer * n * 4);
      if (layer === STYLES - 1) gl.generateMipmap(target);
      gl.activeTexture(gl.TEXTURE0 + UNIT.uSkin);
      gl.texSubImage3D(target, 0, 0, 0, layer, FRONT_W, FRONT_H, 1, gl.RG, gl.UNSIGNED_BYTE, f.skin, layer * n * 2);
      if (layer === STYLES - 1) gl.generateMipmap(target);
    },
    sheets: (noise, roofs, man) => {
      const G = WebGL2RenderingContext;
      texture("uNoise", G.TEXTURE_2D, (g) => (g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, SHEET, SHEET, 0, g.RGBA, g.UNSIGNED_BYTE, noise), g.generateMipmap(g.TEXTURE_2D)), G.REPEAT, true);
      texture("uRoofs", G.TEXTURE_2D_ARRAY, (g) => (g.texImage3D(g.TEXTURE_2D_ARRAY, 0, g.RGBA, ROOF, ROOF, ROOFS, 0, g.RGBA, g.UNSIGNED_BYTE, roofs), g.generateMipmap(g.TEXTURE_2D_ARRAY), sharp(g, g.TEXTURE_2D_ARRAY)), G.CLAMP_TO_EDGE, true);
      texture("uMan", G.TEXTURE_2D, (g) => g.texImage2D(g.TEXTURE_2D, 0, g.R8, MAN_W, MAN_H, 0, g.RED, g.UNSIGNED_BYTE, man ?? new Uint8Array(MAN_W * MAN_H)), G.CLAMP_TO_EDGE, false);
    },
    shade: (s) => {
      shade = s;
      texture("uShadow", WebGL2RenderingContext.TEXTURE_2D, (g) => g.texImage2D(g.TEXTURE_2D, 0, g.R8, s.width, s.height, 0, g.RED, g.UNSIGNED_BYTE, s.data), WebGL2RenderingContext.CLAMP_TO_EDGE, false);
    },
    build: (r, k, ...data) => {
      [room, scale] = [r, k];
      data.forEach((d, i) => {
        const m = meshes[i];
        if (!gl || !m) return;
        gl.bindBuffer(gl.ARRAY_BUFFER, m.buffer);
        gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
        m.count = d.length / PER_BUILDING;
      });
    },
    draw: (v, s) => {
      if (!gl || !room || !solid || !ground || !title || gl.isContextLost()) return;
      const [g, r] = [gl, room];
      g.viewport(0, 0, canvas.width, canvas.height);
      g.disable(g.SCISSOR_TEST);
      g.clearColor(0, 0, 0, 0);
      g.depthMask(true);
      g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
      // Without clouds there is nothing to draw past the city.
      if (s.sea <= 0 && r.far < r.width) {
        g.enable(g.SCISSOR_TEST);
        g.scissor(0, 0, Math.ceil(r.far * scale), canvas.height);
      }
      g.disable(g.BLEND);
      g.enable(g.DEPTH_TEST);
      g.depthFunc(g.LEQUAL);
      shared(g, solid, r, v, s);
      s.houses.forEach((h, i) => i < TOWERS && towers.set([h.down, h.up, h.back, h.more], i * 4));
      g.uniform1f(solid.at("uPast"), r.far);
      g.uniform4fv(solid.at("uTower"), towers);
      g.uniform4fv(solid.at("uBlink"), s.blinks.flatMap((b) => [b.tower, b.bay, b.floor, b.on]));
      const mesh = (i: number, corners: number) => {
        g.uniform1i(solid?.at("uKind") ?? null, i);
        g.bindVertexArray(meshes[i].vao);
        g.drawArraysInstanced(g.TRIANGLES, 0, corners, meshes[i].count);
      };
      mesh(0, 6);
      mesh(1, 30);
      shared(g, ground, r, v, s);
      g.uniform1f(ground.at("uTraffic"), v.traffic);
      g.drawArrays(g.TRIANGLES, 0, 3);
      g.enable(g.BLEND);
      g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
      g.disable(g.DEPTH_TEST);
      g.useProgram(title.program);
      g.uniform2f(title.at("uRes"), canvas.width, canvas.height);
      g.uniform1f(title.at("uScale"), scale);
      g.uniform1f(title.at("uU"), r.u);
      g.uniform4f(title.at("uInk"), r.ink.left, r.ink.top, r.ink.width, r.ink.height);
      g.uniform2f(title.at("uV"), v.nadir.x, v.nadir.y);
      g.uniform2f(title.at("uSun"), s.sun, 0);
      g.drawArrays(g.TRIANGLES, 0, 6);
      g.enable(g.DEPTH_TEST);
      g.useProgram(solid.program);
      mesh(2, 30);
    },
    dispose: stop,
  };
}

