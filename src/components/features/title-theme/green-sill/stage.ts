/** Green sill: puts room, pot, leaves and drops on one WebGL2 canvas. The leaves are first drawn as the light sees them: that gives their shadows. */
import { endWithHero, sizeGlCanvas } from "../kit";
import { whenLinked } from "../kit/link";
import { bakeRoom, TILE } from "../kit/surface/bake";
import type { SillScene } from "./layout";
import { LEAF_FLOATS, LEAVES, type Drop, type Plant } from "./plant";
import { BIT_FRAG, BIT_VERT, LEAF_FRAG, LEAF_VERT, POT_FRAG, POT_VERT, ROOM_FRAG, SCREEN_VERT, SHADE_FRAG } from "./shaders";

const MAP = 768;
const MOST_BITS = 220;
const UNITS = { uRelief: 0, uRoom: 1, uLogo: 2, uStill: 3, uShade: 4 } as const;

function leafMesh(): { points: Float32Array<ArrayBuffer>; order: Uint16Array<ArrayBuffer> } {
  const points: number[] = [];
  const order: number[] = [];
  const sheet = (along: number, across: number, part: number) => {
    const first = points.length / 3;
    for (let i = 0; i <= along; i++) for (let j = 0; j <= across; j++) points.push(i / along, (j / across) * 2 - 1, part);
    const n = across + 1;
    for (let i = 0; i < along; i++) for (let j = 0; j < across; j++) {
      const a = first + i * n + j;
      order.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
    }
  };
  sheet(12, 4, 0);
  sheet(20, 10, 1);
  return { points: new Float32Array(points), order: new Uint16Array(order) };
}

/** Radius and height of the pot, from the foot over the rim down to the earth; a doubled point is a sharp edge. */
const PROFILE = [[0, 0], [41, 0], [41, 0], [43, 3], [58.5, 77], [58.5, 77], [64, 78], [65.5, 80.5], [66.5, 97], [65, 100], [62, 101], [59.5, 99.5], [57, 88], [57, 88], [40, 90], [0, 92]] as const;
function potMesh(): { points: Float32Array<ArrayBuffer>; order: Uint16Array<ArrayBuffer> } {
  const around = 56;
  const points: number[] = [];
  const order: number[] = [];
  PROFILE.forEach(([r, y], i) => {
    const flat = (a: number, b: number) => PROFILE[a][0] === PROFILE[b][0] && PROFILE[a][1] === PROFILE[b][1];
    const before = i > 0 && !flat(i, i - 1) ? i - 1 : i;
    const after = i < PROFILE.length - 1 && !flat(i, i + 1) ? i + 1 : i;
    const [dr, dy] = [PROFILE[after][0] - PROFILE[before][0], PROFILE[after][1] - PROFILE[before][1]];
    const l = Math.hypot(dr, dy) || 1;
    for (let j = 0; j <= around; j++) {
      const a = (j / around) * Math.PI * 2;
      points.push(Math.cos(a) * r, y, Math.sin(a) * r, (Math.cos(a) * dy) / l, -dr / l, (Math.sin(a) * dy) / l);
      if (j < around && i < PROFILE.length - 1) {
        const p = i * (around + 1) + j;
        order.push(p, p + 1, p + around + 1, p + 1, p + around + 2, p + around + 1);
      }
    }
  });
  return { points: new Float32Array(points), order: new Uint16Array(order) };
}

export interface Pictures {
  still: ImageBitmap;
  logo: ImageBitmap;
  relief: Uint8Array<ArrayBuffer>;
}
export interface Mote {
  x: number;
  y: number;
  r: number;
  a: number;
}

/** What the sun does at this hour: 0 and 1 the evening of the picture, dark in between. */
export function sunAt(day: number): { sun: [number, number, number]; color: [number, number, number]; air: [number, number, number]; way: number; night: number } {
  const way = day < 0.5 ? day * 2 : (day - 1) * 2;
  const much = Math.abs(Math.cos(Math.PI * day)) ** 0.8;
  const night = 1 - much;
  const az = Math.atan2(-0.64, 0.62) - way * 1.15;
  const up = 0.45 - 0.26 * night;
  const flat = Math.sqrt(1 - up * up);
  const red = Math.min(1, night * 1.5);
  return {
    sun: [Math.cos(az) * flat, up, Math.sin(az) * flat],
    color: [1.0 * much, (0.68 - 0.34 * red) * much, (0.34 - 0.2 * red) * much],
    air: [0.62 - 0.36 * night, 0.6 - 0.2 * night, 0.62 + 0.16 * night],
    way, night,
  };
}

export interface Stage {
  resize: (s: SillScene, dpr: number) => void;
  pictures: (p: Pictures) => void;
  /** False while something is still missing. */
  draw: (p: Plant, motes: readonly Mote[]) => boolean;
  dispose: () => void;
}

export function createStage(canvas: HTMLCanvasElement, ready: () => void): Stage {
  let scene: SillScene | null = null;
  let pics: Pictures | null = null;
  let px = 1;
  let fresh = { scene: true, pictures: true };
  let paint: ((p: Plant, motes: readonly Mote[]) => boolean) | null = null;
  const programs = [[LEAF_VERT, SHADE_FRAG], [POT_VERT, SHADE_FRAG], [SCREEN_VERT, ROOM_FRAG], [POT_VERT, POT_FRAG], [LEAF_VERT, LEAF_FRAG], [BIT_VERT, BIT_FRAG]] as const;
  const stop = whenLinked(canvas, { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, preserveDrawingBuffer: true, powerPreference: "low-power" }, programs, "green-sill", (gl, ...linked) => {
    const [leafShade, potShade, roomIn, potIn, leafIn, bitIn] = linked;
    const known = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
    const at = (p: WebGLProgram, name: string) => {
      const m = known.get(p) ?? new Map<string, WebGLUniformLocation | null>();
      known.set(p, m);
      if (!m.has(name)) m.set(name, gl.getUniformLocation(p, name));
      return m.get(name) ?? null;
    };
    const buffers: (WebGLBuffer | null)[] = [];
    const arrays: (WebGLVertexArrayObject | null)[] = [];
    const buffer = (kind: number, data: AllowSharedBufferSource | number, use: number) => {
      const b = gl.createBuffer();
      buffers.push(b);
      gl.bindBuffer(kind, b);
      if (typeof data === "number") gl.bufferData(kind, data, use);
      else gl.bufferData(kind, data, use);
      return b;
    };
    const array = () => {
      const a = gl.createVertexArray();
      arrays.push(a);
      gl.bindVertexArray(a);
      return a;
    };
    const attribute = (i: number, n: number, stride: number, offset: number, each = 0) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, offset);
      gl.vertexAttribDivisor(i, each);
    };
    const [leaf, pot] = [leafMesh(), potMesh()];
    const leafData = new Float32Array(LEAVES * LEAF_FLOATS);
    const bitData = new Float32Array(MOST_BITS * 6);
    const leafArray = array();
    buffer(gl.ARRAY_BUFFER, leaf.points, gl.STATIC_DRAW);
    attribute(0, 3, 0, 0);
    buffer(gl.ELEMENT_ARRAY_BUFFER, leaf.order, gl.STATIC_DRAW);
    const leafBuffer = buffer(gl.ARRAY_BUFFER, leafData.byteLength, gl.DYNAMIC_DRAW);
    [0, 1, 2, 3].forEach((i) => attribute(1 + i, 4, LEAF_FLOATS * 4, i * 16, 1));
    const potArray = array();
    buffer(gl.ARRAY_BUFFER, pot.points, gl.STATIC_DRAW);
    attribute(0, 3, 24, 0);
    attribute(1, 3, 24, 12);
    buffer(gl.ELEMENT_ARRAY_BUFFER, pot.order, gl.STATIC_DRAW);
    const bitArray = array();
    const bitBuffer = buffer(gl.ARRAY_BUFFER, bitData.byteLength, gl.DYNAMIC_DRAW);
    attribute(0, 4, 24, 0, 1);
    attribute(1, 2, 24, 16, 1);
    const plain = array();
    gl.bindVertexArray(null);

    const textures = Object.values(UNITS).map(() => gl.createTexture());
    const pick = (unit: number, least: number, wrap: number) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, textures[unit]);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, least], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    };
    pick(UNITS.uShade, gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, MAP, MAP, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const [frame, depth] = [gl.createFramebuffer(), gl.createRenderbuffer()];
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, textures[UNITS.uShade], 0);
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, MAP, MAP);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    for (const p of linked) {
      gl.useProgram(p);
      for (const [name, unit] of Object.entries(UNITS)) gl.uniform1i(at(p, name), unit);
    }
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const load = (s: SillScene, p: Pictures) => {
      if (fresh.pictures) {
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        pick(UNITS.uRelief, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, TILE, TILE, 0, gl.RGBA, gl.UNSIGNED_BYTE, p.relief);
        gl.generateMipmap(gl.TEXTURE_2D);
        for (const [unit, image] of [[UNITS.uStill, p.still], [UNITS.uLogo, p.logo]] as const) {
          pick(unit, gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
          gl.generateMipmap(gl.TEXTURE_2D);
        }
      }
      if (fresh.scene) {
        const room = bakeRoom(s.width, s.height, s.texts, s.people);
        pick(UNITS.uRoom, gl.LINEAR, gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, room.w, room.h, 0, gl.RG, gl.FLOAT, room.data);
      }
      fresh = { scene: false, pictures: false };
    };

    paint = (plant, motes) => {
      if (!scene || !pics) return false;
      const s = scene;
      load(s, pics);
      const light = sunAt(plant.day);
      const wide = 235 + 300 * plant.more;
      const map = [175 + 85 * plant.more, wide, 0, 0];
      plant.write(leafData);
      gl.bindBuffer(gl.ARRAY_BUFFER, leafBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, leafData);
      const begin = (p: WebGLProgram, shading: number) => {
        gl.useProgram(p);
        gl.uniform2f(at(p, "uSize"), s.width, s.height);
        gl.uniform4f(at(p, "uFoot"), s.foot.x, s.foot.y, s.k, shading);
        gl.uniform3fv(at(p, "uSun"), light.sun);
        gl.uniform4fv(at(p, "uMap"), map);
        gl.uniform3fv(at(p, "uSunCol"), light.color);
        gl.uniform3fv(at(p, "uAir"), light.air);
        gl.uniform1f(at(p, "uPx"), px);
        gl.uniform1f(at(p, "uHeight"), canvas.height);
        gl.uniform1f(at(p, "uTurn"), plant.turn);
        gl.uniform4f(at(p, "uInk"), s.ink.left, s.ink.top, s.ink.width, s.ink.height);
      };
      const leaves = (p: WebGLProgram, shading: number) => {
        begin(p, shading);
        gl.bindVertexArray(leafArray);
        gl.drawElementsInstanced(gl.TRIANGLES, leaf.order.length, gl.UNSIGNED_SHORT, 0, LEAVES);
      };
      const clay = (p: WebGLProgram, shading: number) => {
        begin(p, shading);
        gl.uniform1f(at(p, "uSoil"), plant.soil);
        gl.bindVertexArray(potArray);
        gl.drawElements(gl.TRIANGLES, pot.order.length, gl.UNSIGNED_SHORT, 0);
      };
      gl.activeTexture(gl.TEXTURE0 + UNITS.uShade);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.viewport(0, 0, MAP, MAP);
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(true);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      leaves(leafShade, 1);
      clay(potShade, 1);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, textures[UNITS.uShade]);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      begin(roomIn, 0);
      const { patch, shade } = s;
      gl.uniform4f(at(roomIn, "uStillAt"), s.still.left, s.still.top, s.still.width, s.still.height);
      gl.uniform4f(at(roomIn, "uPatch"), patch.left - light.way * patch.width * 1.5, patch.top - light.night * patch.height * 0.25, patch.width * (1 + 0.35 * light.night), patch.height);
      gl.uniform4f(at(roomIn, "uShadeAt"), shade.x - light.way * patch.width * 1.1, shade.y, shade.k, 0);
      gl.uniform3f(at(roomIn, "uWhere"), s.jamb, s.jamb < -900 ? 1 : 0, light.night);
      gl.depthMask(false);
      gl.bindVertexArray(plain);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.depthMask(true);
      gl.enable(gl.BLEND);
      clay(potIn, 0);
      leaves(leafIn, 0);
      const n = bits(plant.drops, motes, bitData);
      if (n) {
        begin(bitIn, 0);
        gl.depthMask(false);
        gl.bindVertexArray(bitArray);
        gl.bindBuffer(gl.ARRAY_BUFFER, bitBuffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, bitData, 0, n * 6);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
        gl.depthMask(true);
      }
      gl.bindVertexArray(null);
      return true;
    };
    ready();
    return () => {
      paint = null;
      buffers.forEach((b) => gl.deleteBuffer(b));
      arrays.forEach((a) => gl.deleteVertexArray(a));
      textures.forEach((t) => gl.deleteTexture(t));
      gl.deleteFramebuffer(frame);
      gl.deleteRenderbuffer(depth);
    };
  });
  return {
    resize(s, dpr) {
      scene = s;
      px = sizeGlCanvas(canvas, s.width, s.height, dpr, 2_200_000);
      endWithHero(canvas, s.height);
      fresh.scene = true;
    },
    pictures(p) {
      pics = p;
      fresh.pictures = true;
    },
    draw: (p, motes) => paint?.(p, motes) ?? false,
    dispose: stop,
  };
}

function bits(drops: readonly Drop[], motes: readonly Mote[], out: Float32Array): number {
  let n = 0;
  for (const d of drops) if (n < MOST_BITS) out.set([d.x, d.y, d.r, 1 + Math.min(3.2, Math.abs(d.vy) / 260), 0, 1], n++ * 6);
  for (const m of motes) if (n < MOST_BITS && m.a > 0.01) out.set([m.x, m.y, m.r, 1, 1, m.a], n++ * 6);
  return n;
}
