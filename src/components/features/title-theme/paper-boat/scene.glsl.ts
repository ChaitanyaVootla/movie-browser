/** What every shader of the rain shares: the one camera, the masks of the letters and the people, the light. */
export const HEAD = `#version 300 es
precision highp float;
precision highp int;
uniform vec4 uCam;    // centre x, horizon y, height over the water, distance of the letters
uniform vec2 uView;   // css px
uniform float uDpr;
uniform float uTime;
uniform float uUnit;
uniform float uFoot;
`;

export const SCREEN = `
uniform sampler2D uLogo; uniform vec4 uInk; uniform float uHasLogo;
uniform sampler2D uFigures; uniform vec4 uPic;
uniform vec3 uLamp;   // px, px, size
const vec3 LAMP = vec3(1.0, 0.70, 0.40);
const vec3 MIST = vec3(0.36, 0.47, 0.60);
vec2 screen(){ return vec2(gl_FragCoord.x, 0.) / uDpr + vec2(0., uView.y - gl_FragCoord.y / uDpr); }
float within(vec2 p){ vec2 a = step(vec2(0.), p) * step(p, vec2(1.)); return a.x * a.y; }
float letters(vec2 q){ vec2 p = (q - uInk.xy) / uInk.zw; return texture(uLogo, p).a * within(p) * uHasLogo; }
float people(vec2 q){ vec2 p = (q - uPic.xy) / max(uPic.zw, vec2(1.)); return texture(uFigures, p).r * within(p); }
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// 0 where the water ends towards the viewer, 1 well inside it.
float inland(vec2 q, vec4 bank, float soft){
  float t = clamp((q.x - bank.y) / (bank.z - bank.y), 0., 1.), y = mix(bank.x, bank.w, t * t * (3. - 2. * t));
  float slope = (bank.w - bank.x) * 6. * t * (1. - t) / (bank.z - bank.y);
  return smoothstep(0., mix(20., soft, smoothstep(0., .35, t)), (y - q.y) / sqrt(1. + slope * slope));
}
vec3 shown(vec3 c){ return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }
`;

export const PLACE = `
vec4 clip(vec3 w){ // world X, h, d
  float k = (uCam.w - w.z) / uCam.w;
  vec2 q = vec2(uCam.x * k + w.x - uCam.x, uCam.y * k + uCam.z - w.y);
  return vec4(q.x / uView.x * 2. - k, k - q.y / uView.y * 2., k * .9 - .02, k);
}
`;

export const FULL_VERT = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
