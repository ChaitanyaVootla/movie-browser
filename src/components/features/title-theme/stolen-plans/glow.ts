/** What is drawn as light also shines: it is drawn once more, small, and blurred into a near and a wide glow. Shared with photon-fire. */
import type { GlTools } from "../corn-rows/gl-tools";

/** Nine taps one way; twice for a soft glow. */
export const BLUR_FRAG = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D uFrom; uniform vec2 uTo,uWay; out vec4 outColor;
void main(){
  vec2 at=gl_FragCoord.xy/uTo,d=uWay/vec2(textureSize(uFrom,0));
  vec3 c=textureLod(uFrom,at,0.).rgb*.204;
  c+=(textureLod(uFrom,at+d*1.41,0.).rgb+textureLod(uFrom,at-d*1.41,0.).rgb)*.304;
  c+=(textureLod(uFrom,at+d*3.29,0.).rgb+textureLod(uFrom,at-d*3.29,0.).rgb)*.094;
  outColor=vec4(c,1.);
}`;

interface Sheet {
  texture: WebGLTexture | null;
  frame: WebGLFramebuffer | null;
  w: number;
  h: number;
}

export interface Glow {
  size(width: number, height: number): void;
  /** Draws `light` small (blending is set to add up), blurs it and leaves it in the texture units `near` and `wide`. */
  shine(light: () => void): void;
  dispose(): void;
}

export function createGlow(gl: WebGL2RenderingContext, g: GlTools, blur: WebGLProgram, units: { near: number; wide: number; from: number }): Glow {
  // Light adds up beyond 1 where this is allowed; without it the glow is only flatter.
  const fine = gl.getExtension("EXT_color_buffer_float") !== null || gl.getExtension("EXT_color_buffer_half_float") !== null;
  let sheets: Sheet[] = [];
  const drop = () => {
    for (const s of sheets) {
      gl.deleteTexture(s.texture);
      gl.deleteFramebuffer(s.frame);
    }
    sheets = [];
  };
  const sheet = (w: number, h: number): Sheet => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + units.from);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, fine ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, fine ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { texture, frame, w, h };
  };
  const show = (unit: number, s: Sheet) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, s.texture);
  };
  const pass = (from: Sheet, to: Sheet, x: number, y: number) => {
    show(units.from, from);
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.frame);
    gl.viewport(0, 0, to.w, to.h);
    gl.uniform2f(g.at(blur, "uTo"), to.w, to.h);
    gl.uniform2f(g.at(blur, "uWay"), x, y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  return {
    size(width, height) {
      drop();
      const at = (k: number) => [Math.max(8, Math.round(width / k)), Math.max(8, Math.round(height / k))] as const;
      sheets = [sheet(...at(3)), sheet(...at(3)), sheet(...at(12)), sheet(...at(12))];
    },
    shine(light) {
      const [near, spare, wide, last] = sheets;
      if (!last) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, near.frame);
      gl.viewport(0, 0, near.w, near.h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      light();
      gl.disable(gl.BLEND);
      gl.useProgram(blur);
      pass(near, spare, 1, 0);
      pass(spare, near, 0, 1);
      pass(near, last, 2, 0);
      pass(last, wide, 0, 1);
      pass(wide, last, 1.6, 0);
      pass(last, wide, 0, 1.6);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.enable(gl.BLEND);
      show(units.near, near);
      show(units.wide, wide);
    },
    dispose: drop,
  };
}
