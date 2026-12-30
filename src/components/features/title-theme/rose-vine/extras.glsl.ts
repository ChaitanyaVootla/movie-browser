/** The shade and the glow on the letters, and the small things in the air. */
import { LIGHT, SPACE } from "./light.glsl";

/** One quad exactly over the title, at the depth of the letters. */
export const LETTER_VERTEX = `${SPACE}
uniform vec4 uBox; // in the plant's space: left, top, right, bottom
out vec3 vP;
void main(){
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vP = vec3(mix(uBox.xy, uBox.zw, c), 0.0);
  gl_Position = uView * vec4(vP, 1.0);
}`;
export const LETTER_FRAGMENT = `${LIGHT}
in vec3 vP;
uniform float uWarm;
void main(){
  float a = letters(here());
  if (a < 0.004) discard;
  // What hangs in front takes the light from the metal of the letters.
  float key = keyLight(vP + vec3(0.0, 0.0, 1.5), 0.0);
  float sky = 0.0;
  for (int i = 0; i < 5; i++) sky += skyLight(i, vP + uSkyDir[i] * 1.5);
  float dark = clamp(0.4 * (1.0 - key) + 0.5 * (1.0 - sky / 5.0), 0.0, 0.62);
  vec2 g = gilded(vP, 0.5);
  vec3 glow = vec3(1.0, 0.62, 0.22) * (0.05 * uWarm + 0.16 * g.x + 0.5 * g.y);
  colour = vec4(glow * a, a * dark);
}`;

/** Specks: gold dust, dew that is shaken off, flakes of gold leaf. */
export const SPECK_VERTEX = `${SPACE}
layout(location=0) in vec4 aSpot; // place, size
layout(location=1) in vec4 aKind; // way it goes (x, y: how long the streak), strength, kind
uniform vec2 uScale; // px per css px
out vec2 vAt;
out vec3 vP;
flat out vec4 vKind;
void main(){
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  vec2 way = aKind.xy;
  float l = length(way);
  vec2 x = l > 0.01 ? way / l : vec2(1.0, 0.0);
  vec2 y = vec2(-x.y, x.x);
  float r = aSpot.w + 0.75 / uScale.x;
  vAt = c * vec2(1.0 + l / r, 1.0);
  vP = aSpot.xyz + vec3((x * c.x * (r + l) + y * c.y * r), 0.0);
  vKind = vec4(l / r, r, aKind.zw);
  gl_Position = uView * vec4(vP, 1.0);
}`;
export const SPECK_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vAt;
in vec3 vP;
flat in vec4 vKind;
uniform sampler2D uLogo;
uniform vec4 uInk;
uniform vec3 uPage;
out vec4 colour;
void main(){
  vec2 q = vec2(max(0.0, abs(vAt.x) - vKind.x), vAt.y);
  float d = length(q) * vKind.y;
  float a = smoothstep(vKind.y, max(0.0, vKind.y - 1.4), d) * vKind.z;
  if (vP.z < 0.0) {
    vec2 u = (vec2(gl_FragCoord.x, uPage.x - gl_FragCoord.y) * uPage.y - uInk.xy) / uInk.zw;
    if (all(greaterThan(u, vec2(0.0))) && all(lessThan(u, vec2(1.0)))) a *= 1.0 - texture(uLogo, u).r;
  }
  // Dust glows, dew is a drop with the light in its lower edge.
  if (vKind.w < 0.5) colour = vec4(vec3(1.0, 0.72, 0.34) * a, a * 0.35);
  else {
    float low = smoothstep(-0.2, 0.9, vAt.x * 0.6 - vAt.y * 0.8);
    colour = vec4(mix(vec3(0.16, 0.10, 0.07), vec3(1.0, 0.86, 0.6), low) * a, a * 0.8);
  }
}`;
