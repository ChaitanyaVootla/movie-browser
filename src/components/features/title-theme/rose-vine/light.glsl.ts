/**
 * Shared by everything that grows: the way into space, and the light. The light is the still's: the bright window to the
 * right and a hall of candles, as one key light and eight dimmer ones round about, every one of them with its own shadows.
 * That is what makes the depth between petals dark.
 */
export const SKIES = 8;

export const SPACE = `#version 300 es
precision highp float;
precision highp int;
uniform mat4 uView;
vec3 turn(vec4 q, vec3 v){ vec3 t = 2.0 * cross(q.xyz, v); return v + q.w * t + cross(q.xyz, t); }
float hash(float n){ return fract(sin(n * 91.3458) * 47453.5453); }
`;

/** For the passes that only write how far away things are. */
export const DEPTH_ONLY = `#version 300 es
precision mediump float;
out vec4 colour;
void main(){ colour = vec4(0.0); }`;

export const LIGHT = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DShadow;
uniform sampler2DShadow uShade;
uniform mat4 uKeyM;
uniform mat4 uSkyM[${SKIES}];
uniform vec3 uSkyDir[${SKIES}];
uniform vec3 uSkyCol[${SKIES}];
uniform vec3 uKeyDir;
uniform vec3 uKeyCol;
uniform vec3 uEye;
uniform vec4 uFall;     // the light fades to the left (from, to) and towards the ground (from, to)
uniform sampler2D uLogo;
uniform vec4 uInk;      // the letters: left, top, width, height in css px
uniform vec3 uPage;     // height of the canvas in px, css px per px, unused
uniform sampler2D uHall; // the still, very small: what gold mirrors
uniform sampler2D uGrain; // four kinds of noise
uniform vec4 uGold;     // where gold spreads from, how far it is
uniform vec2 uGoldOff;  // how far it has gone again, its glow
out vec4 colour;

float letters(vec2 css){
  vec2 u = (css - uInk.xy) / uInk.zw;
  if (any(lessThan(u, vec2(0.0))) || any(greaterThan(u, vec2(1.0)))) return 0.0;
  return texture(uLogo, u).r;
}
vec2 here(){ return vec2(gl_FragCoord.x, uPage.x - gl_FragCoord.y) * uPage.y; }

float keyLight(vec3 p, float jitter){
  vec3 q = (uKeyM * vec4(p, 1.0)).xyz;
  if (any(lessThan(q.xy, vec2(0.004))) || any(greaterThan(q.xy, vec2(0.996)))) return 1.0;
  vec2 u = q.xy * vec2(1.0, 0.5);
  float s = 0.0;
  const vec2 at[6] = vec2[6](vec2(0.0, 0.35), vec2(0.95, 0.2), vec2(-0.75, 0.65), vec2(-0.5, -0.85), vec2(0.6, -0.8), vec2(0.1, 1.2));
  for (int i = 0; i < 6; i++) s += texture(uShade, vec3(u + at[i] * vec2(1.7, 1.7) / 2048.0, q.z - 0.0012));
  return s / 6.0;
}
float skyLight(int i, vec3 p){
  vec3 q = (uSkyM[i] * vec4(p, 1.0)).xyz;
  if (any(lessThan(q.xy, vec2(0.006))) || any(greaterThan(q.xy, vec2(0.994)))) return 1.0;
  vec2 u = (vec2(float(i % 4), float(i / 4)) + q.xy) * 0.25 + vec2(0.0, 0.5);
  float e = 0.8 / 2048.0;
  return 0.5 * (texture(uShade, vec3(u + vec2(e, e * 0.4), q.z - 0.002)) + texture(uShade, vec3(u - vec2(e, e * 0.4), q.z - 0.002)));
}
/** Darker to the left, away from the window, and where the stem goes down into the dark. */
float falloff(vec3 p){
  return mix(0.34, 1.0, smoothstep(uFall.x, uFall.y, p.x));
}
float ground(vec3 p){ return smoothstep(uFall.z, uFall.w, p.y); }
/** What light arrives on this side and on the other side of a thin sheet. */
void lightOn(vec3 p, vec3 n, float off, out vec3 front, out vec3 behind){
  front = vec3(0.0); behind = vec3(0.0);
  for (int i = 0; i < ${SKIES}; i++) {
    float d = dot(n, uSkyDir[i]);
    float s = skyLight(i, p + n * (d < 0.0 ? -off : off));
    front += uSkyCol[i] * max(0.0, d * 0.88 + 0.12) * s;
    behind += uSkyCol[i] * max(0.0, -d) * s;
  }
}
vec3 film(vec3 c){
  c = max(vec3(0.0), c);
  c = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14);
  return pow(clamp(c, 0.0, 1.0), vec3(0.4545));
}
vec3 hall(vec3 r, float rough){
  // Ahead of the gold is the room we stand in, to the side the window and the candles.
  vec2 u = vec2(0.5 + 0.42 * r.x - 0.1 * r.z, 0.42 - 0.4 * r.y);
  vec3 c = textureLod(uHall, u, rough * 5.0).rgb;
  return c * c * vec3(1.5, 1.25, 1.0);
}
/** 1 where the gold is, and (y) the thin bright seam where it is just arriving. */
vec2 gilded(vec3 p, float grain){
  if (uGold.w < 1.0) return vec2(0.0);
  float d = length(p - uGold.xyz) + (grain - 0.5) * 46.0;
  float on = smoothstep(0.0, 9.0, uGold.w - d);
  float seam = on * (1.0 - smoothstep(2.0, 30.0, uGold.w - d));
  float off = smoothstep(0.0, 12.0, uGoldOff.x - d);
  return vec2(on * (1.0 - off), (seam + off * (1.0 - smoothstep(2.0, 24.0, uGoldOff.x - d)) * step(1.0, uGoldOff.x)) * uGoldOff.y);
}
/** Beaten gold: it has no colour of its own, only what it mirrors. */
vec3 goldOf(vec3 p, vec3 n, vec3 v, vec3 front, float key, float dents){
  vec3 r = reflect(-v, n);
  float f = pow(1.0 - max(0.0, dot(n, v)), 5.0);
  vec3 tint = mix(vec3(1.0, 0.63, 0.22), vec3(1.0, 0.92, 0.75), f);
  vec3 h = normalize(uKeyDir + v);
  float glint = pow(max(0.0, dot(n, h)), 90.0) * 5.0 + pow(max(0.0, dot(n, h)), 12.0) * 0.7;
  float open = clamp(dot(front, vec3(0.8)), 0.05, 1.3);
  return tint * (hall(r, 0.28 + dents) * 1.5 * open + front * 0.24 + uKeyCol * key * glint);
}
/** Dew: round drops, dark where the light enters, bright where it gathers below. \`sheet\`: css px along the surface. */
vec3 dewed(vec3 c, vec3 p, vec3 n, vec3 v, vec2 sheet, float seed, float key, vec3 front){
  vec2 cell = floor(sheet / 13.0);
  vec3 h = fract(sin(vec3(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)), dot(cell, vec2(419.2, 371.9))) + seed * 97.0) * 43758.5453);
  vec2 dx = dFdx(sheet), dy = dFdy(sheet);
  if (h.z > 0.16) return c;
  float r = 0.9 + 1.7 * h.z * h.z * 39.0;
  vec2 q = (sheet - (cell + 0.25 + 0.5 * h.xy) * 13.0);
  vec3 px = dFdx(p), py = dFdy(p);
  vec3 t = normalize(px * dy.y - py * dx.y + vec3(1e-6)), b = normalize(py * dx.x - px * dy.x + vec3(1e-6));
  float side = dx.x * dy.y - dx.y * dy.x < 0.0 ? -1.0 : 1.0;
  t *= side; b *= side;
  vec2 down = -vec2(dot(uKeyDir, t), dot(uKeyDir, b));
  float d = length(q), aa = max(0.35, length(dx) * 0.7);
  float in1 = 1.0 - smoothstep(r - aa, r + aa * 0.5, d);
  float shade = (1.0 - smoothstep(r * 0.6, r * 1.7, length(q - down * r * 0.9))) * (1.0 - in1);
  vec3 m = normalize(n * sqrt(max(0.02, 1.0 - min(1.0, d * d / (r * r)))) * 1.0 + (t * q.x + b * q.y) / r);
  float glint = pow(max(0.0, dot(m, normalize(uKeyDir + v))), 60.0);
  float pool = max(0.0, dot(q / r, normalize(down + vec2(1e-4))));
  c *= 1.0 - 0.45 * shade * key;
  return mix(c, c * (0.55 + 2.6 * pool * pool * (0.3 + key)) + glint * uKeyCol * (0.1 + key) * 0.7 + front * 0.05 * (1.0 - pool), in1);
}
/** What lies behind the letters shows only between them. */
vec4 laid(vec3 c, vec3 p){
  float a = 1.0;
  if (p.z < 0.0) {
    vec2 at = here();
    a = 1.0 - letters(at);
    // The letters' own shadow on it.
    c *= 1.0 - 0.6 * letters(at + vec2(0.55, -0.4) * min(16.0, -p.z));
  }
  return vec4(film(c * ground(p)) * a, a);
}
`;
