/** The cloth. LIE is painted once per layout: how it lies and where it ends. CLOTH is a frame: yarns, chalk, silk, light. */
export const FULL_VERTEX = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

const NOISE = `
#define ZERO min(int(uZero), 0)
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
`;

/** r: beyond the cloth's end, g: inside the lapel, b: inside its collar, a: height of the cloth, all css px. */
export const LIE_FRAGMENT = `#version 300 es
precision highp float;
uniform float uZero;
uniform vec4 uSheet;
uniform vec2 uSize;
uniform vec4 uEnd;       // a, b, c, side
uniform vec2 uLapel[12];
uniform int uCorners;    // 0 = no lapel
uniform vec4 uGorge;     // from the notch to the fold
uniform vec4 uCalm;      // the title: left, top, right, bottom
uniform float uU;
out vec4 lie;
${NOISE}
float outline(vec2 p) {
  float d = 1e9, s = 1.; int j = uCorners - 1;
  for (int i = ZERO; i < uCorners; i++) {
    vec2 a = uLapel[i], b = uLapel[j], e = b - a, w = p - a;
    vec2 q = w - e * clamp(dot(w, e) / dot(e, e), 0., 1.);
    d = min(d, dot(q, q));
    bvec3 c = bvec3(p.y >= a.y, p.y < b.y, e.x * w.y > e.y * w.x);
    if (all(c) || all(not(c))) s = -s;
    j = i;
  }
  return -s * sqrt(d);
}
float folds(vec2 p) {
  // From the button the cloth is drawn up to the shoulder in long soft folds; the chest is round.
  vec2 from = uEnd.w > .5 ? vec2(uEnd.x + uEnd.y * uSize.y * 1.2 + 40., uSize.y * 1.34) : vec2(uSize.x * 1.15, uSize.y * 1.2);
  vec2 w = p - from; float r = length(w), a = atan(w.x, -w.y);
  float warp = vn(p / 210.) * .5 + vn(p / 90. + 7.) * .14;
  float n = vn(vec2(a * 5.2 + warp * 1.5, r / 900.));
  float h = (n * 44. + vn(vec2(a * 11. + warp * 2., r / 420. + 3.)) * 11.) * smoothstep(60., 460., r);
  vec2 c = (p - uSize * vec2(.3, .42)) / (uSize.y * vec2(.95, .8));
  h += 34. * exp(-dot(c, c) * 1.3);
  vec2 mid = (uCalm.xy + uCalm.zw) * .5, half2 = (uCalm.zw - uCalm.xy) * .5;
  vec2 o = max(abs(p - mid) - half2, 0.);
  return h * mix(.62, 1., smoothstep(0., 90., length(o)));
}
void main() {
  vec2 p = uSheet.xy + gl_FragCoord.xy;
  float t = uEnd.w > .5 ? p.y : p.x;
  float at = uEnd.x + uEnd.y * t + uEnd.z * t * t, k = uEnd.y + 2. * uEnd.z * t;
  float beyond = (uEnd.w > .5 ? p.x - at : at - p.y) / sqrt(1. + k * k);
  float lapel = -200., collar = -200., h = folds(p);
  if (uCorners > 0) {
    lapel = outline(p);
    vec2 g = uGorge.zw - uGorge.xy, n = normalize(vec2(g.y, -g.x));
    collar = dot(p - uGorge.xy, n) + 5. * sin(clamp(dot(p - uGorge.xy, g) / dot(g, g), 0., 1.) * 3.1416);
    // The lapel is turned over: it swells from its edge and sinks into the fold.
    float in1 = max(lapel, 0.);
    float own = 15. * uU * (1. - exp(-in1 / (34. * uU))) - 26. * uU * smoothstep(-95. * uU, 0., beyond) + 6. * vn(vec2(p.y / 170., beyond / 120.));
    h = lapel > 0. ? own : h - 5. * exp(lapel / 26.);
  }
  lie = vec4(clamp(beyond, -200., 200.), clamp(lapel, -200., 200.), clamp(collar, -200., 200.), h);
}`;

/** How far the picture of the cloth moves where it is pulled out of its plane: css px per slope of 1. */
export const REACH = 15;

/** How steep the moving cloth is at a place of the sheet. */
export const SWING = `
uniform float uCell;     // 1 / (2 cells)
vec2 swing(vec2 s) {
  vec2 e = 1. / vec2(textureSize(uWave, 0)), at = s * uSheet.zw * uCell * 2. * e;
  return vec2(texture(uWave, at + vec2(e.x, 0.)).r - texture(uWave, at - vec2(e.x, 0.)).r, texture(uWave, at + vec2(0., e.y)).r - texture(uWave, at - vec2(0., e.y)).r) * uCell;
}
`;

export const CLOTH_FRAGMENT = `#version 300 es
precision highp float;
uniform float uZero;
uniform sampler2D uLie, uLogo, uDeep, uWave, uPucker, uChalk;
uniform vec4 uSheet;     // left, top, width, height in css px
uniform vec2 uPx;        // size of the canvas
uniform float uDpr, uYarn, uStripe, uU, uSide;
uniform vec4 uTilt;      // which way the stripes run: on the front, on the lapel, on the collar, slant of the silk
uniform vec4 uLogoBox;   // left, top, 1 / width, 1 / height
uniform vec4 uWords;     // the text under the title: left, top, right, bottom
uniform vec4 uHole;      // the buttonhole: middle, direction
float uLoud = 1.;        // how plain the stripes show here
uniform vec4 uMark[3];   // where a shot was stopped: x, y, radius, how fresh
uniform vec4 uDent[3];   // where one pulls the cloth in now: x, y, reach, how much
out vec4 color;
${NOISE}
const vec3 KEY = vec3(.47, -.56, .68);          // the grey daylight of the street, from the upper right
const vec3 DAY = vec3(.93, .98, 1.08);
const vec3 LAMP = vec3(1.0, .62, .27);          // the lit shop window behind the fold

${SWING}
vec2 share(vec2 p) { return (p - uSheet.xy) / uSheet.zw; }
mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

struct Yarn { float h; vec2 g; vec3 dye; float stripe; };
/** Two over, two under: worsted twill. c in yarns. */
Yarn weave(vec2 c) {
  vec2 i = floor(c), f = c - i;
  float m = mod(i.x + i.y, 4.);
  bool warp = m < 1.5;
  float along = warp ? (m + f.y) * .5 : (m - 2. + f.x) * .5;
  float a = (warp ? f.x : f.y) * 2. - 1.;
  float arch = sin(3.1416 * along), round1 = sqrt(max(1. - a * a * .9, 0.));
  float ga = -a / (round1 + .22) * .9, gl = cos(3.1416 * along) * .75;
  float one = warp ? hash(vec2(i.x, 3.)) : hash(vec2(7., i.y));
  float bit = hash(i + (warp ? 0. : 51.));
  // Every yarn is spun of darker and lighter wool.
  float spun = vn(warp ? vec2(c.x * 3.1, c.y * .42) : vec2(c.x * .42, c.y * 3.1));
  vec3 dye = mix(vec3(.0150, .0160, .0200), vec3(.0370, .0390, .0470), .30 * one + .20 * bit + .50 * spun);
  if (!warp) dye *= .74;
  dye += vec3(.010) * step(.97, hash(i * 1.7 + 9.));
  float s = mod(i.x, uStripe);
  // One light yarn and a fainter one beside it: between them the twill leaves a fine line and no row of dashes.
  float line = s < 1. ? (warp ? 1. : .22) : s < 2. ? (warp ? .5 : .10) : 0.;
  dye = mix(dye, vec3(.165, .168, .172) * (.62 + .7 * spun), line * uLoud);
  Yarn y; y.h = round1 * (.3 + .7 * arch); y.g = warp ? vec2(ga, gl) : vec2(gl, ga); y.dye = dye; y.stripe = line;
  return y;
}
float ring(vec2 p, vec4 hole, float len) { vec2 q = p - hole.xy; float a = clamp(dot(q, hole.zw), -len, len); return length(q - hole.zw * a); }

/** Creases that run into a dent, all round, no two alike. */
vec2 creases(vec2 p) {
  vec2 g = vec2(0.);
  for (int k = ZERO; k < 3; k++) {
    if (uDent[k].w < .01) continue;
    vec2 d = p - uDent[k].xy; float r = max(length(d), 2.), a = atan(d.y, d.x), R = uDent[k].z;
    float e = exp(-r / R) * smoothstep(.10, .55, r / R) * uDent[k].w, w = a * 7. + 1.7 * sin(a * 2. + uDent[k].x) + .9 * sin(a * 3. + uDent[k].y);
    float dw = 7. + 3.4 * cos(a * 2. + uDent[k].x) + 2.7 * cos(a * 3. + uDent[k].y);
    vec2 u = d / r; g += (vec2(-u.y, u.x) * cos(w) * dw / r - u * sin(w) / R) * e;
  }
  return g;
}
void main() {
  vec2 p = uSheet.xy + vec2(gl_FragCoord.x, uPx.y - gl_FragCoord.y) / uDpr;
  vec2 wave = swing(share(p));
  vec4 tight = texture(uPucker, share(p));
  vec2 crease = creases(p), pull = wave + tight.xy + crease, off = wave + tight.xy * .62 + crease * .3;
  vec2 q = p + off / (1. + .55 * dot(off, off)) * ${REACH.toFixed(1)};
  vec4 lie = texture(uLie, share(q));
  float end = lie.r;
  float shade = end > 0. ? .74 * exp(-end / (30. * uU)) * smoothstep(92., 60., end) : 0.;
  if (end * uDpr > 1.6) { color = vec4(0., 0., 0., shade); return; }
  vec4 dx = (texture(uLie, share(q + vec2(1.5, 0.))) - lie) / 1.5, dy = (texture(uLie, share(q + vec2(0., 1.5))) - lie) / 1.5;
  vec2 slope = vec2(dx.a, dy.a) + pull * 1.25;
  bool lapel = lie.g > 0., collar = lapel && lie.b > 0.;
  float soft = 0.;

  // Where the cloth folds away from us.
  float R = (uSide > .5 ? 30. : 11.) * uU;
  float t = clamp((end + R) / R, 0., .985);
  slope += vec2(dx.r, dy.r) * -t / sqrt(1. - t * t);
  // The lapel has a thickness and lies on the front.
  vec2 rim = vec2(dx.g, dy.g);
  if (lapel) { float e = clamp(1. - lie.g / (5.5 * uU), 0., .97); slope += rim * e / sqrt(1. - e * e) * .8; }
  float under = 1. - .62 * smoothstep(.55, 1., t);
  if (!lapel && uSide > .5) {
    float over = texture(uLie, share(q + vec2(10., -11.) * uU)).g;
    under *= (1. - .72 * smoothstep(-9. * uU, 7. * uU, over)) * (1. - .55 * exp(lie.g / (4. * uU)));
  }
  if (lapel) {
    // The seam between collar and lapel.
    float s = lie.b / (1.7 * uU); vec2 gs = vec2(dx.b, dy.b);
    slope += gs * s * exp(-s * s * .5) * .95; under *= 1. - .6 * exp(-s * s * 1.6);
    if (!collar) {
      // Hand-made pick stitches along the edge.
      float l = abs(rim.x) > abs(rim.y) ? q.y : q.x, d1 = (lie.g - 7.5 * uU) / (1.5 * uU), n1 = fract(l / (13. * uU) + .3);
      float dot1 = exp(-d1 * d1) * smoothstep(.0, .12, n1) * smoothstep(.42, .30, n1);
      under *= 1. - .62 * dot1; slope += rim * d1 * exp(-d1 * d1) * .5;
    }
  } else if (uSide < .5) {
    float l = q.x, d1 = (-end - 8. * uU) / (1.5 * uU), n1 = fract(l / (13. * uU) + .3);
    under *= 1. - .6 * exp(-d1 * d1) * smoothstep(.0, .12, n1) * smoothstep(.42, .30, n1);
  }

  float tilt = collar ? uTilt.z : lapel ? uTilt.y : uTilt.x;
  mat2 M = turn(tilt);
  vec2 c = M * q / uYarn + (collar ? vec2(5.3, 2.1) : lapel ? vec2(11.4, 7.7) : vec2(0.));
  float chalk = texture(uChalk, share(p + wave * ${REACH.toFixed(1)})).r;
  float dust = vn(q * .55) * .5 + vn(q * 1.7 + 5.) * .5;
  float fuzz = vn(turn(.7) * q * vec2(.16, 1.1)) * vn(turn(-.4) * q * vec2(1.0, .13) + 9.);

  vec3 key = normalize(KEY), half1 = normalize(key + vec3(0, 0, 1));
  float lampNear = uSide > .5 ? exp(end / (46. * uU)) + .10 * exp(end / (190. * uU)) : .35 * exp(end / (60. * uU));
  vec3 lamp = normalize(vec3(uSide > .5 ? vec2(1., -.12) : vec2(.1, -1.), .34));
  vec3 sum = vec3(0.);
  vec2 w1 = max(max(uWords.xy - p, p - uWords.zw), 0.);
  // Quieter behind the title and the text.
  vec2 w2 = max(abs((p - uLogoBox.xy) * uLogoBox.zw - .5) - .5, 0.) / uLogoBox.zw;
  uLoud = mix(.42, 1., smoothstep(0., 70., length(w1))) * mix(.5, 1., smoothstep(0., 46., length(w2)));
  float marks = 0.;
  for (int k = ZERO; k < 3; k++) {
    float d1 = length(q - uMark[k].xy) / max(uMark[k].z, 1.);
    marks += uMark[k].w * exp(-pow(d1 * 1.35, 4.)) * (.55 + .45 * smoothstep(.35, .8, d1));
  }
  int fine = uDpr < 1.5 ? 2 : 1;
  for (int j = ZERO; j < fine; j++) for (int i = ZERO; i < fine; i++) {
    vec2 o = (vec2(i, j) + .5) / float(fine) - .5;
    Yarn y = weave(c + M * o / uDpr / uYarn);
    vec2 g = slope - (y.g * M) * -.46;
    vec3 n = normalize(vec3(-g, 1.));
    vec3 dye = mix(y.dye, vec3(.012), clamp(marks, 0., 1.) * .8);
    // Chalk stays on what stands out.
    float dusty = clamp((chalk * 1.55 - .30) * (.14 + 1.15 * y.h) * (.42 + 1.15 * dust), 0., 1.);
    dye = mix(dye, vec3(.80, .82, .80), dusty);
    float l = max(dot(n, key), 0.), wrap = max((dot(n, key) + .35) / 1.35, 0.);
    float deep = mix(.34, 1., y.h);
    vec3 lit1 = dye * (DAY * (l * .75 + wrap * .45) * 2.35 + vec3(.20, .23, .29)) * deep * under;
    lit1 += LAMP * (dye * 3.2 + .010) * pow(max(dot(n, lamp), 0.), 1.4) * lampNear * deep * mix(under, 1., .5);
    // The down of the wool takes light where the cloth turns away.
    lit1 += DAY * .020 * pow(1. - n.z, 1.6) * deep * under;
    sum += lit1;
  }
  vec3 c1 = sum / float(fine * fine);
  c1 += DAY * .020 * smoothstep(.30, .62, fuzz) * under;

  // The buttonhole, worked in gold silk.
  if (uSide > .5) {
    float len = 13. * uU, w = 4.6 * uU, d1 = ring(q, uHole, len) - w;
    if (d1 < 5. * uU) {
      vec2 a = q - uHole.xy; float l = dot(a, uHole.zw);
      float th = fract(l / (2.1 * uU)) * 2. - 1.;
      float body = smoothstep(.6, -.6, abs(d1 + 1.2 * uU) - 2.3 * uU), slit = smoothstep(.7, -.7, d1 + 3.6 * uU);
      vec3 silk = vec3(.42, .27, .10) * (.35 + .75 * sqrt(1. - th * th * .85)) * (1.15 - .32 * abs(d1 + 1.2 * uU) / uU);
      c1 *= 1. - .5 * smoothstep(4. * uU, 0., d1);
      c1 = mix(c1, silk * under * 1.15, body); c1 = mix(c1, vec3(.004), slit);
    }
  }

  // The title, in satin stitch: every thread lies across the letter and dives into the cloth at its edge.
  vec2 at = (q - uLogoBox.xy) * uLogoBox.zw;
  if (at.x > 0. && at.x < 1. && at.y > 0. && at.y < 1.) {
    vec2 far = (q + vec2(3.4, -3.8) * uU - uLogoBox.xy) * uLogoBox.zw;
    vec2 near = texture(uDeep, at).rg, fallen = texture(uDeep, far).rg;
    float inside = near.r * 14. - near.g * 14.;
    float shadow = smoothstep(-3.2, 1.2, (fallen.r - fallen.g) * 14.);
    c1 *= (1. - .66 * shadow) * (1. - .5 * smoothstep(-3.6, 0., inside));
    float s1 = sin(uTilt.w), c2 = cos(uTilt.w);
    vec2 T = vec2(c2, s1), N = vec2(-s1, c2);
    float pitch = 2.45 * uU, ph = dot(q, N) / pitch + (vn(q * vec2(.05, .11)) - .5) * .7, id = floor(ph), a = (ph - id) * 2. - 1.;
    float odd = hash(vec2(id, 5.)), jump = (odd - .5) * 1.5 * uU;
    vec4 silk = texture(uLogo, at + T * jump * uLogoBox.zw);
    if (silk.a > .003) {
      const float W = 6.; float E = 1.;
      float x0 = near.r * 14., x1 = texture(uDeep, at + vec2(E, 0.) * uLogoBox.zw).r * 14., x2 = texture(uDeep, at + vec2(0., E) * uLogoBox.zw).r * 14.;
      float m0 = 1. - min(x0 / W, 1.);
      vec2 up = vec2(x1 - x0, x2 - x0) / E * m0 / sqrt(1.04 - m0 * m0) * .92;
      vec2 bend = up + pull * 1.25 + vec2(dx.a, dy.a);
      vec3 tan1 = normalize(vec3(T, dot(bend, T)));
      vec3 nor = normalize(vec3(-bend - N * a * .85, 1.));
      float tl = dot(tan1, key), th = dot(tan1, half1);
      float shine = pow(sqrt(max(1. - th * th, 0.)), 34.) * max(dot(nor, half1), 0.);
      float glint = pow(sqrt(max(1. - th * th, 0.)), 190.);
      float body = sqrt(max(1. - tl * tl, 0.)) * .5 + max(dot(nor, key), 0.) * .5;
      vec3 dye = silk.rgb / max(silk.a, .02); dye = dye * dye * (.86 + .28 * odd);
      float groove = mix(.52, 1., sqrt(max(1. - a * a, 0.))) * mix(.62, 1., smoothstep(0., 2.2, x0));
      vec3 lit1 = dye * (DAY * body * .92 + .11) * groove + (dye * .55 + .07) * DAY * (shine * .55 + glint * .5) * groove;
      c1 = mix(c1, lit1, smoothstep(.25, .75, silk.a));
    }
  }

  // Quiet under the words, and night towards the far corner.
  c1 *= mix(.58, 1., smoothstep(0., 110., length(w1)));
  c1 *= uSide > .5 ? mix(.42, 1.12, smoothstep(-.05, .80, share(p).x + .26 * (1. - share(p).y))) : mix(1.1, .60, smoothstep(.12, .62, share(p).y));
  c1 = c1 * (2.51 * c1 + .03) / (c1 * (2.43 * c1 + .59) + .14);
  c1 = pow(clamp(c1, 0., 1.), vec3(1. / 2.2));
  c1 += (hash(gl_FragCoord.xy) - .5) / 255.;
  // A little wool stands off the fold.
  float hairy = end + (vn(q * vec2(.9, 1.3)) - .5) * 1.5;
  float cover = clamp(.5 - hairy * uDpr, 0., 1.);
  color = vec4(c1 * cover, cover + shade * (1. - cover));
}`;
