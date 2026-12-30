import { GLSL_COMMON } from "../kit";
import { VIEW } from "./cabin.glsl";

/**
 * The glass, solved exactly (one sphere, no marching), so it can be redrawn on every frame of a roll: what it mirrors stays put
 * (the jungle's light shafts, the headlamp on the right) while what is ON it turns with it: haze, scratches, mud, drops, the crack.
 * uBall = view to glass. uCrack = where it was hit (on the glass) and how far the crack has run; uCrackA = how much of it is left.
 * uSlide = a drop running down: x, y, tail, strength.
 */
export const GLASS_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform mat3 uBall; uniform vec4 uCrack, uSlide; uniform float uCrackA, uSpin, uLamp, uTime;
out vec4 outColor;
#define ZERO min(int(uTime),0)
${GLSL_COMMON}
vec3 env(vec3 d){
  float up = smoothstep(.05, .75, d.y), shaft = smoothstep(.38, .72, vnoise(vec3(d.x * 5.5 - d.y * 1.6, d.z * 1.5, 2.)));
  vec3 c = vec3(.010, .018, .020) + vec3(.60, .80, .84) * up * (.10 + 1.5 * shaft) * smoothstep(-.9, .5, d.x + .35);
  c += vec3(.10, .17, .19) * smoothstep(.1, .95, d.x) * smoothstep(-.5, .1, d.y);
  float h = max(dot(d, normalize(vec3(.90, -.10, .34))), 0.); c += vec3(.78, .92, 1.) * (2.6 * pow(h, 260.) + .42 * pow(h, 22.));
  return c + vec3(.16, .095, .04) * smoothstep(.55, 1., -d.x) * smoothstep(.5, 0., abs(d.y)); }
// Dirt on one wall of the ball: rgb is premultiplied, a covers.
vec4 dirt(vec3 q, float lit, float fine){
  float smear = fbm(q * 2.3 + 1.7), streak = fbm(q * vec3(11., 2.4, 7.)); float haze = smoothstep(.36, .74, smear) * (.35 + .9 * streak) * .36 * lit;
  float sc = max(scratches(q.xy * 1.9 + q.z * .7), scratches(q.zy * 1.6 + 3.)) * fine * smoothstep(.42, .60, vnoise(q * 4.2 + 8.)); float a = haze + sc * .34 * lit * lit; vec4 o = vec4(vec3(.62, .74, .76) * a, a * .55);
  float belt = smoothstep(.75, .15, abs(q.z)), mud = smoothstep(.60, .68, fbm(q * 9. + 5.)) * smoothstep(.42, .62, fbm(q * 2.1 + 9.)) * belt; mud = max(mud, .55 * belt * smoothstep(.70, .74, vnoise(q * 25.)));
  return mix(o, vec4(vec3(.050, .043, .026) * (.4 + lit), 1.) * .80, mud); }
void crack(vec3 q, inout vec3 add, inout float a, vec3 seen){
  vec3 c = uCrack.xyz, t = normalize(cross(c, abs(c.y) < .9 ? vec3(0, 1, 0) : vec3(1, 0, 0))), b = cross(c, t); float d = dot(q, c), R = uCrack.w; if (d < .12 || uCrackA <= 0.) return;
  vec2 g = vec2(dot(q, t), dot(q, b)) / d; float r = length(g); if (r > R * 1.3) return; float turn = atan(g.y, g.x) / 6.28318 + .5, line = 0., id0 = 0.;
  for (int k = ZERO; k < 2; k++) {                                                  // long rays, then the finer ones between them
    float N = k == 0 ? 9. : 31., x = turn * N + (vnoise(vec3(g * 5., float(k))) - .5) * .16 + (floor(r * 9. + 4. * hash21(vec2(floor(turn * N), 2.))) * .37 - floor(r * 9. * .37)) * .035, id = mod(floor(x), N), h = hash21(vec2(id, 3. + float(k))), far = R * (k == 0 ? .55 + .7 * h : .16 + .42 * h);
    float w = abs(fract(x) - .28 - .44 * hash21(vec2(id, 8.))) / N * 6.28318 * r; line = max(line, smoothstep(.0125, .003, w) * smoothstep(far, far * .8, r) * (k == 0 ? 1. : .6)); if (k == 0) id0 = id + step(.28 + .44 * hash21(vec2(id, 8.)), fract(x)); }
  float ring = 0.; for (int k = ZERO; k < 3; k++) { float f = float(k), h = hash21(vec2(id0, 20. + f)), rr = R * (.13 + .16 * f) * (.70 + .60 * h) * (1. + .22 * (fract(turn * 9.) - .5)); ring += step(rr, r); line = max(line, smoothstep(.0105, .002, abs(r - rr)) * step(.42 + .16 * f, hash21(vec2(id0, 50. + f))) * .7); }
  float shard = hash21(vec2(id0, ring + 40.)), core = smoothstep(.13, .03, r * (1. + .7 * (vnoise(q * 30.) - .5))) * min(1., R * 2.);
  float in0 = smoothstep(R * .75, R * .3, r); add += (vec3(.80, .93, .96) * line * (.30 + .75 * shard) + vec3(.75, .86, .88) * core * .75 + (seen * .8 + .035) * shard * in0 * .95) * uCrackA; a = max(a, max(line * .55, max(core * .7, shard * in0 * .10)) * uCrackA); }
void main(){
  vec2 p = (gl_FragCoord.xy / uRes - .5) * ${VIEW.toFixed(2)}; float px = ${VIEW.toFixed(2)} / uRes.x, r = length(p), cover = smoothstep(1. + px * .5, 1. - px, r); if (cover <= 0.) { outColor = vec4(0); return; }
  float z = sqrt(max(1. - r * r, 0.)); vec3 n = vec3(p, z), q = uBall * n, qb = uBall * vec3(p, -z); float fine = 1. - .85 * uSpin;
  vec3 R = vec3(2. * z * p, 2. * z * z - 1.), Rb = vec3(-2. * z * p, 2. * z * z - 1.); float F = .085 + .80 * pow(1. - z, 2.6);
  // Drops beaded on it: each a tiny lens, dark above and light below, with one glint.
  vec3 g = q * 11.5, i0 = floor(g), f = fract(g), near = vec3(9.); float best = 9., size = 0.;
  for (int k = ZERO; k < 27; k++) { vec3 o = vec3(float(k % 3), float((k / 3) % 3), float(k / 9)) - 1., s = i0 + o; float h = hash31(s); if (h > .50) continue; vec3 at = o + .25 + .5 * vec3(hash31(s + 7.), hash31(s + 13.), hash31(s + 29.)) - f; float rad = .10 + .30 * h * h * 4., e = length(at) / rad; if (e < best) { best = e; near = -at / rad; size = rad; } }
  float bead = smoothstep(1., .75, best) * step(length(g), 99.); vec3 dn = transpose(uBall) * near;
  vec3 seen = env(R); vec3 add = seen * F * 1.7 + env(Rb) * (.05 + .35 * F) * .55; float a = .05 + .30 * F;
  float lit = .30 + .55 * max(dot(n, normalize(vec3(.62, .66, .42))), 0.) + .22 * uLamp;
  vec4 back = dirt(qb, lit * .55, fine); add = add * (1. - back.a * .4) + back.rgb * .55; a = max(a, back.a * .5);
  vec4 front = dirt(q, lit, fine); add = add * (1. - front.a) + front.rgb; a = a + front.a * (1. - a);
  crack(q, add, a, seen);
  add += bead * fine * (vec3(.36, .48, .52) * smoothstep(.0, -.9, dn.y) * (.25 + lit) + vec3(.9, 1., 1.) * smoothstep(.42, .10, length(dn.xy - vec2(.30, .38))) * .9); a = max(a, bead * .30 * fine);
  // The wall's thickness, seen edge on: a dark line inside a bright one, brightest toward the light.
  float side = .25 + .75 * smoothstep(-.35, .85, dot(p / max(r, .01), vec2(.62, .72))); float rim = smoothstep(.040, .0, abs(r - .982)), gap = smoothstep(.030, .0, abs(r - .938)); add *= 1. - .5 * gap; a = max(a, .38 * gap); add += vec3(.50, .66, .72) * rim * side * .85; a = max(a, rim * .55);
  // One drop running down, and the wet path behind it.
  vec2 s = p - uSlide.xy; float head = length(s * vec2(1., .82)) / .036, tail = smoothstep(.022, .006, abs(s.x + .012 * sin(p.y * 24.))) * step(0., s.y) * smoothstep(uSlide.z, 0., s.y); add += uSlide.w * (smoothstep(1., .6, head) * (vec3(.30, .40, .43) * smoothstep(.3, -.8, s.y / .036) + smoothstep(.45, .15, length(s / .036 - vec2(.3, .35)))) + tail * vec3(.09, .12, .13)); a = max(a, uSlide.w * max(smoothstep(1., .6, head) * .4, tail * .14));
  add = 1. - exp(-add * 1.25); outColor = vec4(add, clamp(max(a, max(add.r, max(add.g, add.b)) * .75), 0., 1.)) * cover;
}`;
