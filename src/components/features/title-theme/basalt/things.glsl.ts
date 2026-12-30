/** The title's letters, which stand on the stone, and what flies out of the cracks. */
import { VIEW } from "./stone.glsl";

export const LETTER_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aBox;  // left, low, right, high
layout(location = 1) in vec4 aAt;
layout(location = 2) in vec4 aRide; // up, turned, stands
${VIEW}
out vec2 vAt;
out vec2 vH;
void main() {
  vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec2 p = mix(aBox.xy, aBox.zw, k);
  vec2 foot = vec2((aBox.x + aBox.z) * .5, aBox.y);
  vec2 d = p - foot;
  p = foot + vec2(d.x + d.y * aRide.y, d.y - d.x * aRide.y);
  vAt = vec2(mix(aAt.x, aAt.z, k.x), mix(aAt.w, aAt.y, k.y));
  vH = vec2(p.y, aRide.z);
  gl_Position = seen(vec3(p.x, p.y + aRide.x, .5));
}`;
export const LETTER_FRAG = `#version 300 es
precision mediump float;
uniform sampler2D uSheet;
in vec2 vAt;
in vec2 vH;
out vec4 color;
void main() {
  vec4 c = texture(uSheet, vAt);
  c.rgb *= mix(1., mix(.8, 1., smoothstep(-1., 5., vH.x)), vH.y);
  color = c;
}`;

export const BIT_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aPlace; // x, h, z, half size
layout(location = 1) in vec4 aLook;  // kind, how much, seed, age 0..1
layout(location = 2) in vec4 aWay;   // where it flies, across and up
${VIEW}
uniform sampler2D uMask;
out vec2 vK;
out vec4 vLook;
out float vDim;
void main() {
  vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  vec2 way = aWay.xy;
  float fast = length(way);
  vec2 along = fast > 1. ? way / fast : vec2(0., 1.);
  float long1 = aLook.x == 1. ? aPlace.w + min(9., fast * .017) : aPlace.w;
  vec2 d = aLook.x == 0. ? k * aPlace.w : along * k.y * long1 + vec2(along.y, -along.x) * k.x * aPlace.w;
  vK = k;
  vLook = aLook;
  gl_Position = seen(aPlace.xyz + vec3(d, 0.));
  vec4 mid = seen(aPlace.xyz);
  vec2 on = mid.xy / mid.w * vec2(.5, -.5) + .5;
  vec4 m = textureLod(uMask, on, 0.);
  vDim = m.r * m.g;
}`;
export const BIT_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uStone;
in vec2 vK;
in vec4 vLook;
in float vDim;
out vec4 color;
void main() {
  float r = dot(vK, vK);
  if (vLook.x == 0.) {
    float t = texture(uStone, vK * .11 + vLook.z * vec2(7.1, 3.3)).a * .65 + texture(uStone, vK * .3 + vLook.z * vec2(3.1, 9.7) - vLook.w * .05).a * .35;
    float a = smoothstep(1., .05, r) * smoothstep(.3, .75, t + .12) * vLook.y * .46 * smoothstep(0., .06, vLook.w) * pow(1. - vLook.w, 1.5) * vDim;
    color = vec4(vec3(.60, .70, .78) * a, a);
  } else if (vLook.x == 1.) {
    float a = smoothstep(1., .2, r) * vLook.y * .72 * (1. - vLook.w * .6) * vDim;
    color = vec4(vec3(.72, .82, .9) * a, a);
  } else {
    float a = smoothstep(1., .6, max(abs(vK.x + vK.y * .4), abs(vK.y))) * vDim;
    color = vec4(vec3(.05, .058, .066) * a, a);
  }
}`;
