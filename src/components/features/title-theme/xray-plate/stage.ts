/** X-ray plate: draws the three pictures once into textures and then the whole wall with one full-screen triangle. */
import { sizeGlCanvas } from "../kit";
import { whenLinked } from "../kit/link";
import { bakeRoom } from "../kit/surface/bake";
import { BAKE_FRAGS, SCREEN_VERT } from "./anatomy.glsl";
import { DROPS, type Films } from "./films";
import type { PlateScene } from "./layout";
import { MAIN_FRAG } from "./shaders";
import { drawVessels, REACH } from "./vessels";

const UNITS = { uChest: 0, uHead: 1, uHand: 2, uVessels: 3, uLogo: 4, uRoom: 5 } as const;
const CHEST = { w: 1280, h: Math.round((1280 * REACH.y) / REACH.x) };
const SIZES = [[CHEST.w, CHEST.h], [840, 1428], [512, 778]] as const;

export interface Stage {
  resize: (s: PlateScene, dpr: number) => void;
  letters: (logo: ImageBitmap) => void;
  /** False while something is still missing. */
  draw: (f: Films, seconds: number) => boolean;
  dispose: () => void;
}

export function createStage(canvas: HTMLCanvasElement, ready: () => void): Stage {
  let scene: PlateScene | null = null;
  let logo: ImageBitmap | null = null;
  let px = 1;
  let fresh = { scene: true, logo: true };
  let paint: ((f: Films, seconds: number) => boolean) | null = null;
  const stop = whenLinked(canvas, { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, preserveDrawingBuffer: true, powerPreference: "low-power" }, [[SCREEN_VERT, MAIN_FRAG], ...BAKE_FRAGS.map((f) => [SCREEN_VERT, f] as const)], "xray-plate", (gl, main, ...bakes) => {
    const known = new Map<string, WebGLUniformLocation | null>();
    const at = (name: string) => {
      if (!known.has(name)) known.set(name, gl.getUniformLocation(main, name));
      return known.get(name) ?? null;
    };
    const plain = gl.createVertexArray();
    const textures = Object.values(UNITS).map(() => gl.createTexture());
    const pick = (unit: number, least: number) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, textures[unit]);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, least], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    };
    gl.bindVertexArray(plain);
    // The pictures never change: drawn once, with smaller copies for small films.
    const frame = gl.createFramebuffer();
    SIZES.forEach(([w, h], i) => {
      pick(i, gl.LINEAR_MIPMAP_LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, textures[i], 0);
      gl.viewport(0, 0, w, h);
      gl.useProgram(bakes[i]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.generateMipmap(gl.TEXTURE_2D);
    });
    gl.deleteFramebuffer(frame);
    const vessels = drawVessels(CHEST);
    pick(UNITS.uVessels, gl.LINEAR_MIPMAP_LINEAR);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    if (vessels) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, vessels);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.useProgram(main);
    for (const [name, unit] of Object.entries(UNITS)) gl.uniform1i(at(name), unit);
    gl.disable(gl.BLEND);

    const three = (rows: readonly (readonly number[])[]) => new Float32Array(rows.flatMap((r) => [...r]));
    paint = (films, seconds) => {
      if (!scene || !logo) return false;
      const s = scene;
      if (fresh.logo) {
        pick(UNITS.uLogo, gl.LINEAR_MIPMAP_LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, logo);
        gl.generateMipmap(gl.TEXTURE_2D);
      }
      if (fresh.scene) {
        const room = bakeRoom(s.width, s.height, s.texts, s.people);
        pick(UNITS.uRoom, gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, room.w, room.h, 0, gl.RG, gl.FLOAT, room.data);
        gl.uniform2f(at("uSize"), s.width, s.height);
        // On the phone he ends with the still, and the big film hangs below.
        gl.uniform2f(at("uFoot"), s.still.top + s.still.height, s.phone ? 1 : 0);
        gl.uniform1f(at("uPx"), px);
        gl.uniform1f(at("uHeight"), canvas.height);
        gl.uniform4f(at("uInk"), s.ink.left, s.ink.top, s.ink.width, s.ink.height);
        gl.uniform4fv(at("uBox[0]"), three([0, 1, 2].map((i) => s.boxes[i] ?? [0, 0, 0, 0])));
      }
      fresh = { scene: false, logo: false };
      const life = films.life();
      gl.uniform4fv(at("uFilm[0]"), three(s.films.map((f, i) => [f.x + films.loose[i].x, f.y + films.loose[i].y, f.hx, f.hy])));
      gl.uniform4fv(at("uPose[0]"), three(s.films.map((f, i) => [f.tilt + films.loose[i].tilt, films.loose[i].lift, 0, 0])));
      gl.uniform3fv(at("uDrop[0]"), three(Array.from({ length: DROPS }, (_, i) => { const d = films.drops[i]; return d ? [d.x, d.y, d.s] : [0, 0, 0]; })));
      gl.uniform1fv(at("uFlush[0]"), films.flushes);
      gl.uniform4f(at("uLife"), life.much, life.breath, life.beat, life.t);
      gl.uniform1f(at("uPower"), films.power());
      gl.uniform1f(at("uTime"), seconds % 1000);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    };
    ready();
    return () => {
      paint = null;
      gl.deleteVertexArray(plain);
      textures.forEach((t) => gl.deleteTexture(t));
    };
  });
  return {
    resize(s, dpr) {
      scene = s;
      px = sizeGlCanvas(canvas, s.width, s.height, dpr, 2_400_000);
      fresh.scene = true;
    },
    letters(l) {
      logo = l;
      fresh.logo = true;
    },
    draw: (f, seconds) => paint?.(f, seconds) ?? false,
    dispose: stop,
  };
}
