/**
 * The columns: one prism, drawn once for every column. Its corners and its height come out of two small textures,
 * so a frame sends nothing but the heights. The stone itself is worked out per pixel: wet tops that mirror a cold
 * sky, standing water, flanks with cross cracks, lichen, water running down.
 */
export const RINGS = 9;
export const SIDES = 8;
export const SUBS = 4;
/** Texels a column takes in the two textures, and columns to a row. */
export const FORM = SIDES + 2;
export const PER_ROW = 96;

export const VIEW = `
uniform vec4 uCam;  // axis and horizon from the canvas's corner, eye height, focal length
uniform vec4 uView; // width, height, time, units to a device pixel
vec4 seen(vec3 p) {
  float w = (uCam.w - p.z) / uCam.w;
  return vec4((uCam.x * w + p.x) * 2. / uView.x - w, w - (uCam.y * w + uCam.z - p.y) * 2. / uView.y, 1.6667 * w - 1.1111, w);
}`;

export const STONE_VERT = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D uForm;
uniform sampler2D uNow;
${VIEW}
out vec3 vP;
out vec3 vN;
out vec4 vA; // 0 middle .. 1 rim, along the side, below the top, which side
out vec4 vB; // seed, pool, lichen, length of the side
out vec4 vC; // storm light, stir, water, neighbour's top from here
out vec4 vD; // head and tail of the water, walls that stand over this rim, own height
out vec2 vE;
const float OUT[9] = float[9](0., .6, .93, .98, 1., 1., 1., 1., 1.);
const float LOW[9] = float[9](1.2, .9, .3, .35, 1.7, 4.6, 80., 190., 760.);
const float FLAT[9] = float[9](1., 1., .998, .95, .5, 0., 0., 0., 0.);
vec4 form(int i, int k) { return texelFetch(uForm, ivec2((i % ${PER_ROW}) * ${FORM} + k, i / ${PER_ROW}), 0); }
vec4 now(int i, int k) { return texelFetch(uNow, ivec2((i % ${PER_ROW}) * 2 + k, i / ${PER_ROW}), 0); }
vec2 outward(vec2 a, vec2 b, vec2 c) {
  vec2 n = normalize(vec2(b.y - a.y, a.x - b.x) + 1e-5);
  return dot(n, (a + b) * .5 - c) < 0. ? -n : n;
}
float over(float other, float own) { return other < 0. ? 0. : clamp((now(int(other), 0).x - own) / 34., 0., 1.); }
void main() {
  int i = gl_InstanceID;
  int ring = gl_VertexID / ${SIDES * SUBS};
  int side = (gl_VertexID % ${SIDES * SUBS}) / ${SUBS};
  int sub = gl_VertexID % ${SUBS};
  vec4 mid = form(i, ${SIDES});
  vec4 own = form(i, ${SIDES + 1});
  vec4 a0 = now(i, 0);
  vec4 a1 = now(i, 1);
  int n = int(mid.w);
  if (side >= n) { side = 0; sub = 0; }
  vec4 p = form(i, side);
  vec4 q = form(i, (side + 1) % n);
  vec4 o = form(i, (side + n - 1) % n);
  float t = sub == 0 ? 0. : sub == 1 ? .13 : sub == 2 ? .87 : 1.;
  vec2 c = mid.xy;
  vec2 here = outward(p.xy, q.xy, c);
  vec2 edge = here;
  vec2 at = mix(p.xy, q.xy, t);
  float corner = 0.;
  float wall = over(p.z, a0.x);
  float walls = wall;
  if (sub == 0) { edge = normalize(here + outward(o.xy, p.xy, c)); walls = max(wall, over(o.z, a0.x)); corner = 1.; }
  if (sub == 3) { vec4 r = form(i, (side + 2) % n); edge = normalize(here + outward(q.xy, r.xy, c)); walls = max(wall, over(q.z, a0.x)); corner = 1.; }
  float s = OUT[ring];
  float low = LOW[ring];
  // Rims are worn, and here and there a corner has gone.
  float worn = fract(mid.z * 57.3 + float(sub == 3 ? (side + 1) % n : side) * .377);
  float chip = corner * smoothstep(.62, 1., worn);
  if (ring >= 3 && ring <= 5) { low += chip * (ring == 3 ? 2.5 : ring == 4 ? 6. : 9.); s -= chip * (ring == 3 ? .1 : ring == 4 ? .07 : .02); }
  s -= corner * .022;
  at = c + (at - c) * s;
  float h = a0.x - low + dot(at - c, own.xy) * step(float(ring), 5.5);
  // The cracks that parted them ran a little crooked.
  float bend = 3.2 * (sin(h * .0125 + at.x * .004) - sin(at.x * .004));
  vP = vec3(at.x + bend, h, at.y + bend * .4);
  vN = normalize(vec3(edge.x * (1. - FLAT[ring]) - own.x * FLAT[ring], FLAT[ring], edge.y * (1. - FLAT[ring]) - own.y * FLAT[ring]) + vec3(0., 1e-4, 0.));
  vA = vec4(ring == 0 ? 0. : s, (t - .5) * p.w, low, float(side));
  vB = vec4(mid.z, own.z, own.w, p.w);
  vC = vec4(a0.y, a0.z, a0.w, p.z < 0. ? -400. : now(int(p.z), 0).x - a0.x);
  vD = vec4(a1.x, a1.y, ring == 0 ? 0. : walls, a0.x);
  vE = at - c;
  gl_Position = seen(vP);
}`;

export const STONE_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uStone;
uniform sampler2D uMask;
uniform sampler2D uLogo;
${VIEW}
uniform vec4 uHand; // x, z, how much, how wide
uniform vec4 uLamp; // x, h, z, how much
uniform vec4 uTitle; // left, width, height, share of the height where the feet are
in vec3 vP;
in vec3 vN;
in vec4 vA;
in vec4 vB;
in vec4 vC;
in vec4 vD;
in vec2 vE;
out vec4 color;
float dice(vec3 p) { p = fract(p * vec3(.1031, .11369, .13787)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
const vec2 STORM = vec2(.841, -.541);
/** What a wet face sees: night, low torn clouds, and one cold gap in them behind the coast to the right. */
vec3 sky(vec3 d, float blur) {
  vec2 way = normalize(d.xz + 1e-4);
  float to = dot(way, STORM);
  float up = d.y;
  float cloud = textureLod(uStone, d.xz / (max(up, 0.) + .22) * .16 + .3, 1. + blur * 4.).a;
  cloud = mix(cloud, .5, min(1., blur * 1.15));
  float gap = exp(-pow((up - .31) / (.2 + blur * .2), 2.)) * smoothstep(-.1, .95, to);
  float low = exp(-pow((up - .3) / .42, 2.));
  vec3 c = vec3(.002, .0032, .0042) + vec3(.020, .033, .041) * low * (.1 + cloud * 1.5);
  c += vec3(1.35, 2.0, 2.3) * gap * smoothstep(.36, .76, cloud + .04 + blur * .05);
  // The open sea behind the viewer gives a little.
  c += vec3(.044, .066, .076) * smoothstep(-.35, .95, dot(way, vec2(-.62, .78))) * low * (.3 + 1.2 * cloud);
  return c;
}
void main() {
  vec2 on = vec2(gl_FragCoord.x * uView.w, uView.y - gl_FragCoord.y * uView.w);
  vec4 mask = texture(uMask, on / uView.xy);
  vec3 look = normalize(vP - vec3(0., uCam.z, uCam.w));
  vec3 n = normalize(vN);
  float seed = vB.x;
  float depth = vA.z;
  // The light comes through torn clouds: it lies in patches, most of it towards the storm.
  float patch1 = smoothstep(.40, .58, texture(uStone, vP.xz / vec2(2300., 1700.) + vec2(.12, .4)).a + vP.x * .00016);
  float lit = vC.x * mix(.26, 1.12, patch1);
  vec2 tuv = vE / 185. + vec2(seed * 7.13, seed * 3.71);
  vec4 fine = texture(uStone, tuv);
  float flatness = smoothstep(.34, .74, n.y + (fine.b - .5) * .9);
  vec3 lamp = vec3(uLamp.x, uLamp.y, uLamp.z) - vP;
  float lampFar = dot(lamp, lamp);
  lamp /= sqrt(lampFar);
  float lampOn = uLamp.w / (1. + lampFar / 26000.);
  vec2 handAt = (vP.xz - uHand.xy) / uHand.w;
  float hand = uHand.z * exp(-dot(handAt, handAt) * 1.4);
  vec3 c = vec3(0.);
  if (flatness > .003) {
    vec4 wide = texture(uStone, tuv * .41 + .21);
    float r = vA.x;
    vec3 bump = normalize(n + vec3(fine.x - .5, 0., fine.y - .5) * 1.05 + vec3(wide.x - .5, 0., wide.y - .5) * .5);
    // Water stands where the top is hollow; its edge is as crooked as the stone.
    float shore = vB.y - r * .82 - (wide.a - .5) * 1.0 - (fine.b - .5) * .62 + vC.y * .1;
    float water = smoothstep(-.025, .035, shore);
    float far = length(vE + vec2(seed - .5, wide.b - .5) * 14.);
    float ring = far * .62 - uView.z * 9. + seed * 40.;
    vec2 out2 = vE / (length(vE) + 1.);
    vec3 calm = normalize(vec3(out2.x * cos(ring), 0., out2.y * cos(ring)) * vC.y * vC.y * .07 * smoothstep(26., 6., far) + vec3(fine.x - .5, 0., fine.y - .5) * .05 + vec3(0., 1., 0.));
    float rough = mix(.006, .040, fine.b * .7 + wide.a * .5) * (.8 + .4 * dice(vec3(seed * 91., 3., 1.)));
    vec3 stone = vec3(rough) * vec3(.97, 1., 1.02);
    float grown = smoothstep(.6, .72, wide.b * .5 + fine.a * .62 + vB.z * .34 - .1) * step(.02, vB.z);
    stone = mix(stone, vec3(.098, .10, .078) * (.4 + 1.1 * fine.b), grown * .8);
    float open = 1. - vD.z * smoothstep(.2, 1., r) * .82;
    vec3 day = (vec3(.040, .058, .066) + vec3(.32, .47, .55) * lit * max(0., dot(bump, normalize(vec3(.84, .42, -.54))))) * open;
    vec3 dry = stone * day * 2.1;
    float edgeOn = 1. - max(0., -dot(look, bump));
    float film = (.02 + .62 * pow(edgeOn, 4.)) * mix(.3, 1., smoothstep(.86, .99, n.y));
    vec3 back = reflect(look, bump);
    back.y = abs(back.y);
    vec3 wet = dry + sky(back, .55) * film * 1.35 * (.18 + .82 * lit) * open * (1. - grown * .7);
    vec3 mirror = reflect(look, calm) + vec3(fract(seed * 71.) - .5, fract(seed * 43.) * .16 - .08, 0.) * .3;
    mirror.y = abs(mirror.y);
    float fresnel = .025 + .975 * pow(1. - max(0., -dot(look, calm)), 5.);
    vec3 pool = dry * .22 + sky(mirror, .0) * fresnel * (.3 + .7 * lit) * mix(1., open, .7);
    pool *= .55 + .45 * smoothstep(.0, .12, shore);
    // The stone round it is soaked and darker, with a pale line where the water stood.
    wet *= 1. - .35 * smoothstep(-.16, 0., shore);
    vec3 top = mix(wet, pool, water);
    // The letters stand mirrored in the wet stone before their feet.
    float rise = vP.z * (uCam.z - vP.y) / (uCam.w - vP.z);
    vec2 inTitle = vec2((vP.x - uTitle.x + bump.x * 12.) / uTitle.y, uTitle.w - (rise + 1.) / uTitle.z);
    if (vP.z > 0. && rise < 60. && abs(inTitle.x - .5) < .5) {
      vec4 mirrored = textureLod(uLogo, inTitle, 1.2 + (1. - water) * 2.2 + rise * .04);
      top += pow(mirrored.rgb, vec3(2.2)) * vec3(.42, .51, .58) * (.08 + .4 * water) * smoothstep(60., 6., rise) * smoothstep(-20., -8., vP.y);
    }
    // Weight of the letters: dark where they touch.
    if (abs(vP.z) < 26. && abs(inTitle.x - .5) < .5) top *= 1. - .6 * textureLod(uLogo, vec2(inTitle.x, uTitle.w - .02), 3.).a * exp(-abs(vP.z + 2.) / 7.) * smoothstep(-20., -8., vP.y);
    top += lampOn * (vec3(.05, .19, .36) * max(0., dot(bump, lamp)) * stone * 16. + vec3(.10, .33, .54) * pow(max(0., dot(back, lamp)), 14.) * .9);
    top += hand * (vec3(.20, .28, .36) * (stone * 3.4 + film * .55) + sky(mirror, .3) * fresnel * water * 1.2) * open;
    // Worn rims catch the light.
    float rim = smoothstep(.86, .955, r) * (1. - smoothstep(.985, 1., r));
    top += vec3(.020, .027, .034) * rim * smoothstep(.5, .74, fine.b) * (.2 + lit) * open;
    c = top;
  }
  if (flatness < .997) {
    float side = vA.w + seed * 37.;
    float len = max(6., vB.w);
    float u = vA.y;
    vec2 fuv = vec2(u / 170. + side * .317, depth / 205. + seed * 5.);
    vec4 grit = texture(uStone, fuv);
    vec4 stain = texture(uStone, vec2(u / 260. + side * .73, depth / 520. + seed * 2.3));
    vec4 rib = texture(uStone, vec2(u / 520. + side * .23, depth / 84. + seed * 3.));
    float streak = texture(uStone, vec2(u / 60. + side * .41, depth / 1500. + seed)).a;
    // It cooled from the top: every metre a crack runs across, never quite level, and flakes off at the arrises.
    float step1 = mix(19., 46., fract(seed * 13.7));
    float across = u / len;
    float s = (depth + (grit.a - .5) * 7. + (grit.b - .5) * 2.4 + across * mix(-5., 5., fract(side * .713)) + across * across * mix(-9., 13., fract(side * .39))) / step1 + seed * 9.;
    float cell = floor(s);
    float die = dice(vec3(cell, floor(seed * 997.), 5.));
    float at = .2 + .6 * die;
    float gone = (s - cell - at) * step1;
    float real = step(.14, dice(vec3(cell, floor(seed * 997.), 11.))) * mix(.25, 1., dice(vec3(cell, floor(seed * 997.), floor(vA.w + .5) + 11.)));
    float flake = smoothstep(.3, .5, abs(across)) * dice(vec3(cell, floor(seed * 997.), floor(vA.w + .5) * 2. + step(0., across) + 23.));
    float wide1 = .25 + 1.1 * smoothstep(.3, .8, grit.b) * die + flake * flake * 5.;
    float crack = real * (1. - smoothstep(wide1 * .5, wide1 + .7, abs(gone)));
    float lip = real * smoothstep(wide1 + 2.4, wide1 + .6, gone) * step(0., gone);
    float drum = dice(vec3(cell + step(at, s - cell), floor(seed * 997.), floor(vA.w + .5) + 41.));
    vec3 tangent = normalize(vec3(n.z, 0., -n.x) + 1e-4);
    vec3 bump = normalize(n + tangent * ((grit.x - .5) * 1.25 + (stain.x - .5) * .9 + (drum - .5) * .13) + vec3(0., (.5 - grit.y) * 1.1 + (.5 - rib.y) * .9 + (drum - .5) * .1 + lip * .8, 0.));
    float rough = mix(.006, .040, grit.b * .62 + stain.a * .3 + rib.b * .3) * (.62 + .76 * drum);
    vec3 stone = vec3(rough) * vec3(.98, 1., 1.02);
    float grown = smoothstep(.62, .74, stain.b * .5 + grit.a * .62 + vB.z * .3 - .1) * step(.02, vB.z) * smoothstep(120., 10., depth);
    stone = mix(stone, vec3(.085, .088, .068) * (.4 + 1.1 * grit.b), grown * .75);
    // Light falls into the joint only from above.
    float free = -vC.w - depth;
    float open = smoothstep(-9., 1., free) * mix(.16, 1., smoothstep(-2., 58., free));
    float high = mix(.55, 1., smoothstep(170., 0., depth));
    vec3 day = vec3(.026, .038, .043) * (1. + bump.y) + vec3(.32, .47, .55) * lit * max(0., dot(bump, vec3(.80, .30, -.52))) * .8;
    day += vec3(.052, .074, .083) * max(0., dot(bump, normalize(vec3(-.35, .45, .82)))) * mix(.55, 1.2, patch1);
    vec3 wall = stone * day * 2.6;
    vec3 back = reflect(look, bump);
    float edgeOn = 1. - max(0., -dot(look, bump));
    float gloss = (.08 + .42 * pow(edgeOn, 3.)) * smoothstep(.30, .66, streak * .6 + stain.a * .25 + rib.b * .25);
    wall += sky(vec3(back.x, abs(back.y) + .05, back.z), .9) * gloss * (.4 + .6 * lit) * (1. - grown * .8);
    wall += vec3(.010, .0135, .017) * lip * (.4 + .6 * grit.b);
    wall *= 1. - crack * .9;
    wall += lampOn * (vec3(.05, .19, .36) * max(0., dot(bump, lamp)) * stone * 18. + vec3(.10, .33, .54) * pow(max(0., dot(back, lamp)), 9.) * (.15 + gloss) * 1.6);
    wall += hand * vec3(.20, .28, .36) * stone * 1.3;
    if (vC.z > .01) {
      // Water comes over the rim in ropes: first the heads of them, then a sheet, then only threads.
      float rope = texture(uStone, vec2(u / 74. + side * .29, .37)).a * .6 + texture(uStone, vec2(u / 21. + side * .17, depth / 700. - uView.z * .22)).a * .4;
      float head = vD.x * mix(.45, 1.3, rope);
      float tail = vD.y * mix(.3, 1.15, rope);
      float there = vC.z * smoothstep(head, head * .8 - 6., depth) * smoothstep(tail - 24., tail + 3., depth) * smoothstep(.44, .60, rope + vC.z * .10);
      float white = texture(uStone, vec2(u / 30. + side, depth / 120. - uView.z * 1.7)).b;
      float foam = smoothstep(head * .8 - 34., head * .8, depth) * .5 + smoothstep(.45, .85, white) * .55;
      wall = mix(wall, wall * .55 + (vec3(.022, .032, .037) + vec3(.13, .175, .195) * foam) * (.4 + .6 * lit), there * .85);
    }
    c = mix(wall * open * high, c, flatness);
  }
  // Night lies on the far rows; behind the words it stays dark and quiet.
  c *= mix(.10, 1., smoothstep(-390., -40., vP.z));
  c = mix(vec3(.0016, .0021, .0028), c, mask.r);
  // Black stays black: only what is wet comes out of it.
  c = c * c / (c + .011);
  c = 1. - exp(-c * 2.9);
  color = vec4(pow(c, vec3(.4545)), 1.) * mask.g;
}`;
