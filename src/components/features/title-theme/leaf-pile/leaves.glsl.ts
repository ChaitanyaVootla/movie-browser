/** One leaf: a small curled sheet, lit by a low sun that stands behind the pile and shines through it. */
export const VERTEX = `#version 300 es
precision highp float;
layout(location=0) in vec4 aPlace;  // x, y, half size, tile (-1: dark ground, -2: glow)
layout(location=1) in vec4 aTurn;
layout(location=2) in vec4 aForm;   // cup, bend, shade, sun from behind
layout(location=3) in vec4 aMood;   // warmth, shadow, opacity, light from inside
layout(location=4) in vec2 aAt;     // -1..1
uniform vec2 uSize;
out vec2 vUv;
out vec2 vShade;
out vec3 vFace;
flat out vec3 vSun;
flat out vec3 vEye;
flat out vec3 vUp;
flat out vec4 vForm;
flat out vec4 vMood;
flat out float vTile;
out float vY;
mat3 turned(vec4 q){
  vec3 a = q.xyz * 2.0; float xx = q.x*a.x, yy = q.y*a.y, zz = q.z*a.z, xy = q.x*a.y, xz = q.x*a.z, yz = q.y*a.z;
  float wx = q.w*a.x, wy = q.w*a.y, wz = q.w*a.z;
  return mat3(1.0-yy-zz, xy+wz, xz-wy, xy-wz, 1.0-xx-zz, yz+wx, xz+wy, yz-wx, 1.0-xx-yy);
}
void main(){
  vForm = aForm; vMood = aMood; vTile = aPlace.w;
  vec2 p = vec2(aAt.x, -aAt.y);
  vec2 at;
  if (aPlace.w < -0.5) {
    at = aPlace.xy + p * aPlace.z * vec2(1.0, aTurn.x);
    vUv = aAt; vShade = aAt; vFace = vec3(0.0, 0.0, 1.0); vSun = vEye = vUp = vec3(0.0);
  } else {
    mat3 m = turned(aTurn);
    float cup = aForm.x, bend = aForm.y, along = p.y + 0.1;
    // Curled across, bent along, and wavy at the rim like dry paper.
    float wave = 0.055 * sin(5.0 * p.x + cup * 40.0) * p.y;
    vec3 q = vec3(p * vec2(1.0 - 0.3 * cup * cup * p.x * p.x, 1.0 - 0.3 * bend * bend * along * along), cup * p.x * p.x + bend * along * along + wave);
    vFace = vec3(-2.0 * cup * p.x - 0.275 * cos(5.0 * p.x + cup * 40.0) * p.y, -2.0 * bend * along - 0.055 * sin(5.0 * p.x + cup * 40.0), 1.0);
    vec3 w = m * q;
    at = aPlace.xy + w.xy * aPlace.z / (1.0 - 0.09 * w.z);
    vSun = normalize(vec3(0.3, -0.84, -0.34)) * m;
    vEye = vec3(0.0, 0.0, 1.0) * m;
    vUp = vec3(0.0, -1.0, 0.0) * m;
    // The shadow falls down and towards us.
    vec2 off = (vec3(-0.02, 0.16, 0.0) * m).xy;
    vec2 cell = vec2(mod(aPlace.w, 4.0), floor(aPlace.w / 4.0));
    vUv = (cell + 0.5 + 0.5 * vec2(p.x, p.y)) / 4.0;
    vShade = (cell + 0.5 + clamp(0.5 * (vec2(p.x, p.y) - off), -0.49, 0.49)) / 4.0;
  }
  vY = at.y;
  gl_Position = vec4(at / uSize * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
}`;

export const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uColour;
uniform sampler2D uBody;
uniform vec2 uFade; // where the pile sinks into the page: from, to
in vec2 vUv;
in vec2 vShade;
in vec3 vFace;
flat in vec3 vSun;
flat in vec3 vEye;
flat in vec3 vUp;
flat in vec4 vForm;
flat in vec4 vMood;
flat in float vTile;
in float vY;
out vec4 colour;
void main(){
  float sink = 1.0 - smoothstep(uFade.x, uFade.y, vY);
  if (vTile < -0.5) {
    float r = length(vUv);
    if (vTile > -1.5) { colour = vec4(vec3(0.018, 0.010, 0.006), 1.0) * smoothstep(1.0, 0.25, r) * vMood.z; return; }
    float g = exp(-3.6 * r * r) * (1.0 - smoothstep(0.7, 1.0, r)) * vMood.w;
    colour = vec4(vec3(1.0, 0.62, 0.22) * g, g * 0.25);
    return;
  }
  vec4 skin = texture(uColour, vUv);
  vec4 body = texture(uBody, vUv);
  float dark = texture(uBody, vShade).a * vMood.y * (1.0 - skin.a);
  vec3 n = normalize(vFace + vec3((body.rg * 2.0 - 1.0) * 0.75, 0.0));
  float side = dot(n, vEye) < 0.0 ? -1.0 : 1.0;
  n *= side;
  vec3 c = skin.rgb;
  // The underside is paler and duller.
  if (side < 0.0) c = mix(c, vec3(dot(c, vec3(0.35, 0.5, 0.15))) * vec3(1.12, 0.98, 0.78) + 0.03, 0.5);
  c *= mix(vec3(0.94, 0.96, 0.86), vec3(1.2, 1.0, 0.74), vMood.x);
  float sun = dot(n, vSun);
  float front = max(0.0, sun);
  float through = max(0.0, 0.25 - sun) * body.b * (vForm.w + vMood.w);
  float up = 0.5 + 0.5 * dot(n, vUp);
  vec3 h = normalize(vSun + vEye);
  float gloss = pow(max(0.0, dot(n, h)), 14.0) * 0.16 * (1.0 - 0.5 * body.b);
  float open = vForm.z;
  vec3 lit = c * (vec3(0.20, 0.17, 0.16) + vec3(0.30, 0.26, 0.24) * up) * open;
  lit += (c * 3.1 + gloss) * front * vec3(1.0, 0.87, 0.62) * open * open;
  lit += pow(c, vec3(0.86, 0.98, 1.25)) * vec3(3.5, 2.75, 1.5) * through * open;
  lit = lit / (1.0 + 0.32 * max(lit.r, max(lit.g, lit.b)));
  // Below, the pile sinks into the dark of the page.
  colour = vec4(pow(lit * sink * sink, vec3(0.4545)) + vec3(0.03, 0.013, 0.01) * (1.0 - sink), 1.0) * skin.a + vec4(0.012, 0.006, 0.003, 1.0) * dark;
  colour *= vMood.z;
}`;
