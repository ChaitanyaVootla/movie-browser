/** Draws what flies in front of the page. Knows nothing of the story: it is handed bodies, blades, glows and sparks. */
import type { PictureView, Rect } from "../kit";
import { bulletMesh } from "./bullet";
import { SIZE } from "./figure";
import { createGpu } from "./gl";
import * as S from "./shaders-air";
import { BLADE_FLOATS, bladeNow, STEPS, type Slash } from "./slash";
import type { Camera, V3 } from "./space";
import { MAX_SPARKS, SPARK_FLOATS, type Sparks } from "./sparks";

export const MAX_BODIES = S.TILES * S.TILES;
export const BODY_FLOATS = 28;
export const MAX_GLOWS = 40;
export const GLOW_FLOATS = 12;
const BLADES = 3;

export interface AirFrame {
  cam: Camera;
  view: [number, number];
  text: readonly number[];
  picture: PictureView;
  /** BODY_FLOATS each: x y z size | quaternion | cut | second cut | tile, heat, seed, gain | blur, smear x, y, alpha | behind him, in front of the blade. */
  bodies: Float32Array;
  count: number;
  /** Bodies in front of the blade. */
  glows: Float32Array;
  glowCount: number;
  /** The hairline over a bullet, one glow of its own because it lies in front of everything; null = none. */
  mark: Float32Array | null;
  slashes: readonly Slash[];
  half: number;
  sparks: Sparks;
  now: number;
  /** Where the sign stands in the air, how bright it is; how bright the still is at all. */
  neon: V3;
  sign: number;
  /** Light of the cuts: x, y, z, strength, two of them. */
  cuts: readonly number[];
  /** The title's box and up to three lights on it: x, y, radius, strength. */
  ink: Rect;
  lights: readonly number[];
}
export interface AirStage {
  readonly ready: boolean;
  setLogo: (logo: HTMLImageElement) => void;
  draw: (f: AirFrame, dpr: number) => void;
  dispose: () => void;
}

export function createAirStage(canvas: HTMLCanvasElement, photo: HTMLImageElement, mask: ImageData, lost: () => void): AirStage | null {
  const gpu = createGpu(canvas, lost);
  if (!gpu) return null;
  const { gl } = gpu;
  const instance = S.BODY_ATTRIBUTES;
  const slug = bulletMesh();
  const corners = slug.length / 6;
  const pBody = gpu.program(S.BODY_VERT, S.BODY_FRAG, ["aPos", "aNor", ...instance]);
  const pLay = gpu.program(S.LAY_VERT, S.LAY_FRAG, instance);
  const pBlade = gpu.program(S.BLADE_VERT, S.BLADE_FRAG, ["aLine", "aRun"]);
  const pSpark = gpu.program(S.SPARK_VERT, S.SPARK_FRAG, ["iFrom", "iThrow", "iKind"]);
  const pGlow = gpu.program(S.GLOW_VERT, S.GLOW_FRAG, ["iSpot", "iTint", "iForm"]);
  const pTitle = gpu.program(S.TITLE_VERT, S.TITLE_FRAG, []);
  const all = [pBody, pLay, pBlade, pSpark, pGlow, pTitle];

  const each = instance.map((name) => ({ name, size: 4, each: true }));
  const mBody = gpu.mesh([
    { attributes: [{ name: "aPos", size: 3 }, { name: "aNor", size: 3 }], floats: slug.length, data: slug },
    { attributes: each, floats: MAX_BODIES * BODY_FLOATS },
  ]);
  const mLay = gpu.mesh([{ attributes: each, floats: MAX_BODIES * BODY_FLOATS }]);
  const mBlades = Array.from({ length: BLADES }, () => gpu.mesh([{ attributes: [{ name: "aLine", size: 4 }, { name: "aRun", size: 4 }], floats: STEPS * 2 * BLADE_FLOATS }]));
  const mSpark = gpu.mesh([{ attributes: ["iFrom", "iThrow", "iKind"].map((name) => ({ name, size: 4, each: true })), floats: MAX_SPARKS * SPARK_FLOATS }]);
  const mGlow = gpu.mesh([{ attributes: ["iSpot", "iTint", "iForm"].map((name) => ({ name, size: 4, each: true })), floats: MAX_GLOWS * GLOW_FLOATS }]);
  const mMark = gpu.mesh([{ attributes: ["iSpot", "iTint", "iForm"].map((name) => ({ name, size: 4, each: true })), floats: GLOW_FLOATS }]);
  const mNone = gpu.mesh([]);

  const tPhoto = gpu.texture(photo, 0, 0, true);
  const tHim = gpu.texture(mask, 0, 0);
  const tLogo = gpu.texture(null, 4, 4);
  let logoTexel: [number, number] = [1, 1];
  let hasLogo = false;
  const owner: (Slash | null)[] = Array.from({ length: BLADES }, () => null);

  // Bodies are drawn sharp and smooth-edged into a sheet, then laid on the page out of focus or smeared.
  const side = S.TILES * S.TILE_PX;
  const sheet = gpu.texture(null, side, side);
  const flat = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, flat);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sheet, 0);
  const many = gl.createFramebuffer();
  const store = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, store);
  gl.renderbufferStorageMultisample(gl.RENDERBUFFER, Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number), gl.RGBA8, side, side);
  gl.bindFramebuffer(gl.FRAMEBUFFER, many);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, store);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  return {
    get ready() {
      return !gpu.lost && all.every((p) => p.ready);
    },
    setLogo(logo) {
      if (gpu.lost) return;
      gpu.replace(tLogo, logo);
      logoTexel = [1 / Math.max(1, logo.naturalWidth), 1 / Math.max(1, logo.naturalHeight)];
      hasLogo = true;
    },
    draw(f, dpr) {
      if (gpu.lost || !all.every((p) => p.ready)) return;
      const { cam, picture: v } = f;
      const space = { uEye: [cam.cx, cam.cy, cam.p], uView: f.view, uText: f.text, uDpr: dpr, uPic: [v.x, v.y, SIZE.width * v.scale, SIZE.height * v.scale], uPhoto: 0, uHim: 1 };
      const room = { uNeon: f.neon, uSign: f.sign, uSeen: 1, uSpark: f.cuts };
      gpu.bind(0, tPhoto);
      gpu.bind(1, tHim);
      gpu.bind(2, sheet);
      gpu.bind(3, tLogo);
      gl.disable(gl.BLEND);
      if (f.count) {
        mBody.set(1, f.bodies, f.count * BODY_FLOATS);
        mLay.set(0, f.bodies, f.count * BODY_FLOATS);
        gl.bindFramebuffer(gl.FRAMEBUFFER, many);
        gl.viewport(0, 0, side, side);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.CULL_FACE);
        gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
        gl.bindVertexArray(mBody.vao);
        // The cut face first (seen through the open side), then the outside.
        for (const inside of [1, 0]) {
          // y runs down in this space, so the slug's faces wind the other way round.
          gl.cullFace(inside ? gl.BACK : gl.FRONT);
          pBody.use({ ...space, ...room, uInside: inside });
          gl.drawArraysInstanced(gl.TRIANGLES, 0, corners, f.count);
        }
        gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
        gl.disable(gl.CULL_FACE);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, many);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, flat);
        gl.blitFramebuffer(0, 0, side, side, 0, 0, side, side, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      if (hasLogo && f.lights.some((_, i) => i % 4 === 3 && f.lights[i] > 0.01)) {
        pTitle.use({ ...space, uInk: [f.ink.left, f.ink.top, f.ink.width, f.ink.height], uLogo: 3, uLight: f.lights, uTexel: logoTexel });
        gl.bindVertexArray(mNone.vao);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      if (f.glowCount) {
        mGlow.set(0, f.glows, f.glowCount * GLOW_FLOATS);
        pGlow.use(space);
        gl.bindVertexArray(mGlow.vao);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, f.glowCount);
      }
      const lay = (near: number) => {
        if (!f.count) return;
        pLay.use({ ...space, uNear: near, uSheet: 2 });
        gl.bindVertexArray(mLay.vao);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, f.count);
      };
      lay(0);
      f.slashes.slice(-BLADES).forEach((s) => {
        const now = bladeNow(s);
        if (!now) return;
        let i = owner.indexOf(s);
        if (i < 0) {
          i = owner.findIndex((o) => !o || !f.slashes.includes(o));
          if (i < 0) return;
          owner[i] = s;
          mBlades[i].set(0, s.strip);
        }
        pBlade.use({ ...space, ...room, uTip: now.tip, uHalf: f.half, uLong: s.long, uFast: now.fast, uGain: now.gain, uSeed: s.seed });
        gl.bindVertexArray(mBlades[i].vao);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, STEPS * 2);
      });
      lay(1);
      if (f.mark) {
        mMark.set(0, f.mark);
        pGlow.use(space);
        gl.bindVertexArray(mMark.vao);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1);
      }
      if (f.now < f.sparks.until) {
        if (f.sparks.dirty) {
          mSpark.set(0, f.sparks.data);
          f.sparks.dirty = false;
        }
        pSpark.use({ ...space, uNow: f.now, uShutter: 0.026 });
        gl.bindVertexArray(mSpark.vao);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, MAX_SPARKS);
      }
      gl.bindVertexArray(null);
    },
    dispose() {
      gl.deleteFramebuffer(flat);
      gl.deleteFramebuffer(many);
      gl.deleteRenderbuffer(store);
      gpu.dispose();
    },
  };
}
