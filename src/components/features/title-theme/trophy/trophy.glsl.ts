import { litFragment } from "../kit";

/** Cup units: the black base stands on FLOOR, the lip is at LIP; WIDE = the handles' reach, BASE = the base's radius. */
export const FLOOR = -1;
export const LIP = 0.68;
export const WIDE = 0.785;
export const BASE = 0.41;

/**
 * A school's gold cup on its black base. Gold shows nothing but what stands around it, so the room is
 * here: a warm lamp high on the left, a cold strip of a door on the right, small party lights, the pool's
 * light from below. uSlide turns that room; uSweep = where a police light is and how bright; uFlash = a camera.
 */
export const TROPHY_FRAGMENT = litFragment(`
uniform float uSlide, uFlash, uWater; uniform vec2 uSweep;
int gId;                                                                                    // 0 gold, 1 the base, 2 the plate on it
float map(vec3 p){
  float y = p.y; vec3 dent = p - vec3(.33, .02, .27); float r = length(p.xz) + .034 * exp(-dot(dent, dent) * 75.) + .0035 * sin(atan(p.z, p.x) * 3. + 1.) * smoothstep(.3, .66, y), an = atan(p.z, p.x);
  // The bowl: half an egg with a flaring lip, fluted below.
  vec2 e = vec2(r, min(y - .20, 0.)), k = e / vec2(.44, .50); float k0 = length(k), bowl = k0 * (k0 - 1.) / length(k / vec2(.44, .50));
  float up = clamp((y - .30) / .36, 0., 1.); bowl -= .058 * up * up + .013 * (abs(sin(an * 13.)) - .5) * smoothstep(.13, .06, y) * smoothstep(-.28, -.14, y);
  float d = max(abs(bowl + .013) - .013, y - .66);
  d = min(d, length(vec2(r - .490, y - .662)) - .0185);
  d = min(d, length(vec2(r - .443, (y - .165) * .75)) - .0145 - .003 * cos(an * 60.));       // a corded band
  // Foot, knop and stem: one turned line.
  float R = .050 + .275 * exp(-(y + .70) * 10.) + .075 * exp(-(y + .415) * (y + .415) * 520.) + .055 * exp((y + .285) * 26.) + .022 * exp(-(y + .53) * (y + .53) * 4200.);
  d = min(d, max((r - R) * .52, abs(y + .485) - .215));
  d = min(d, length(vec2(r - .318, y + .688)) - .017);
  // The handles: a scroll, a leaf for the thumb, a curl where it comes home.
  vec3 h = vec3(abs(p.x), y, p.z); vec2 q = vec2(h.x - .485, y - .265), g = q / vec2(.272, .290); float g0 = length(g), loop = g0 * (g0 - 1.) / length(g / vec2(.272, .290));
  float hand = length(vec2(loop, h.z * 1.25)) - .0245 - .0075 * q.x / .27;
  hand = min(hand, length(vec2(length(h.xy - vec2(.505, -.075)) - .046, h.z * 1.2)) - .0165);
  hand = smin(hand, sdCone2(h, vec3(.655, .490, 0), vec3(.700, .535, 0), .031, .021), .030);
  d = min(d, max(hand, .425 - r));
  float s = min(sdRoundBox(vec3(r, y + .885, 0.), vec3(.405, .115, 1.), .014), sdRoundBox(vec3(r, y + .735, 0.), vec3(.355, .036, 1.), .010));
  float plate = max(abs(r - .407) - .006, sdRoundBox(vec3(an - 1.5708, y + .885, 0.), vec3(.42, .058, 1.), .012));
  float m = min(d, min(s, plate)); gId = m == d ? 0 : m == s ? 1 : 2; return m * .86;
}
float line(vec2 p, vec2 a, vec2 b){ vec2 q = p - a, e = b - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0., 1.)); }
// Our own arms, and they mean nothing: a snail over a chevron, two keys, laurel, a ribbon.
float crest(vec2 p){
  vec2 m = vec2(abs(p.x), p.y); float d = 9.;
  float side = m.y > .02 ? abs(m.x - .108) : abs(length(vec2(m.x + .092, m.y - .02)) - .200);
  d = min(d, m.y > -.158 && m.y < .125 ? side : 9.); d = min(d, line(m, vec2(0, .112), vec2(.108, .128)));
  d = min(d, line(m, vec2(0, .012), vec2(.100, -.040))); d = min(d, line(m, vec2(0, -.014), vec2(.092, -.062)));
  vec2 s = p - vec2(.012, .068); float r = length(s), t = atan(s.y, s.x); d = min(d, r < .036 ? abs(fract((r - t * .00207) / .013) - .5) * .013 : 9.);
  d = min(d, line(p, vec2(-.052, .034), vec2(.040, .034))); d = min(d, line(p, vec2(-.052, .034), vec2(-.064, .066)));
  d = min(d, line(m, vec2(.030, -.062), vec2(.012, -.128))); d = min(d, abs(length(m - vec2(.034, -.056)) - .011)); d = min(d, line(m, vec2(.014, -.120), vec2(.026, -.124)));
  float a = atan(m.x, -p.y), rr = length(p * vec2(1., .93)), i = floor(a / .26), at = (i + .5) * .26;             // laurel
  if (a > .5 && a < 2.55) { vec2 l = vec2((a - at) * .185, abs(rr - .185) - .015); l = rot2(.6) * l; d = min(d, abs(length(l / vec2(.021, .0095)) - 1.) * .0095); d = min(d, abs(rr - .185)); }
  float rib = p.y + .222 - .9 * p.x * p.x; d = min(d, abs(p.x) < .135 ? min(abs(rib - .020), abs(rib + .020)) : 9.); d = min(d, abs(rib) < .020 ? abs(abs(p.x) - .135) : 9.);
  return min(d, abs(rib) < .010 && abs(p.x) < .115 ? abs(fract(p.x * 52. + .3 * sin(p.x * 190.)) - .5) / 52. : 9.);
}
// One finger's print: where, which way, how big. x = how greasy, y = the ridges.
vec2 print(vec2 p, vec2 c, float a, float s){ vec2 q = rot2(a) * (p - c) / s; float l = length(q / vec2(.034, .046)), w = .5 + .5 * sin((length(q + vec2(.004, .020)) + .16 * q.x * q.x * 60. * abs(q.y)) * 1250.); return smoothstep(1., .72, l) * vec2(.65 + .35 * w, w); }
float soft(float x, float c, float half_, float w){ return smoothstep(half_ + w, half_ - w, abs(x - c)); }
vec3 party(vec3 d, float rough){
  float az = atan(d.x, d.z) + uSlide, el = d.y, w = .05 + 1.1 * rough; vec3 c = vec3(.007, .011, .018) * (1. + el);
  c += vec3(2.5, 2.15, 1.65) * soft(az, -.92, .26, w) * soft(el, .46, .26, w * .8);                     // the lamp
  c += vec3(.55, .42, .30) * soft(az, -.92, .75, .5) * soft(el, .35, .50, .4);
  c += vec3(.300, .235, .165) * soft(az, -.25, .55, .75) * soft(el, -.16, .30, .35);                       // its light on whoever stands before the cup
  c += vec3(1.05, 1.30, 1.60) * soft(az, 1.22, .060, w * .7) * soft(el, .15, .55, .16);                  // the door
  c += vec3(.12, .17, .24) * soft(az, 1.5, .55, .5) * soft(el, .1, .7, .3) + vec3(.05, .08, .12) * soft(abs(az), 2.7, .45, .4);
  vec2 b = vec2(az * 3.2, 0.); float n = floor(b.x), at = hash21(vec2(n, 3.)); float bulb = length(vec2(fract(b.x) - .2 - .6 * at, (el + .02 - .16 * hash21(vec2(n, 8.))) * 3.2));   // the party
  c += mix(vec3(1.5, .55, .20), at > .6 ? vec3(1.3, .10, .10) : vec3(.15, .55, .85), step(.35, at)) * smoothstep(.13 + w, .13 - w * .5, bulb) * .55 / (1. + 9. * rough);
  float wave = abs(sin(az * 7. + 2.4 * sin(el * 9. + uWater) + uWater * .7)) * abs(sin(el * 15. + 1.7 * sin(az * 5. - uWater)));   // the pool, from below
  c += vec3(.07, .22, .62) * smoothstep(-.34, -.62, el) * smoothstep(-.98, -.75, el) * (.18 + .95 * smoothstep(.42, .0, wave)) * (.35 + .65 * soft(az, -.6, .8, .7));
  c += vec3(.06, .22, 1.35) * uSweep.y * (2.6 * soft(az, uSweep.x, .16, .10 + w) * soft(el, .16, .40, .25) + .55 * soft(az, uSweep.x, .75, .6));
  c += vec3(1., .98, .94) * uFlash * (9. * smoothstep(.30 + w, .10, length(vec2(az - .30, el - .16))) + 1.1 * soft(az, .3, 1.2, .8));
  return c;
}
Mat material(vec3 p, vec3 n){
  vec3 wp = p * uRot, wn = n * uRot, v = normalize(wp - vec3(0, 0, uCam)); float an = atan(p.x, p.z), rough = .055, dirt = 0., g = fbm(p * 6.), fine = vnoise(p * 60.);
  vec3 tint = vec3(.94, .62, .235), haze = vec3(0);
  if (gId == 0) {
    vec2 u = vec2(an * .45, p.y - .415); float out_ = step(.40, length(p.xz)) * step(.17, p.y) * step(p.y, .64);
    if (out_ > .5 && abs(u.x) < .23) {                                                       // cut into the front with a burin: a dark line with one bright lip
      float c = crest(u), c2 = crest(u + vec2(.0045, -.0045)); float cut = smoothstep(.0062, .0022, c); dirt = cut * .92;
      wn = normalize(wn + vec3(-.55, .55, 0.) * (smoothstep(.0085, .0030, c2) - cut) * .8); rough = mix(rough, .30, cut);
    }
    // Somebody took it by the bowl.
    vec2 f = vec2(an * .45, p.y); vec2 k = 1.5 * (print(f, vec2(.262, .560), .95, 1.) + print(f, vec2(.300, .475), .75, 1.08) + print(f, vec2(.302, .385), .55, 1.04) + print(f, vec2(.272, .305), .35, .88)) + .6 * print(f, vec2(-.345, .400), -.6, 1.2);
    k *= step(.36, length(p.xz)); float smear = smoothstep(.50, .75, fbm(vec3(f * vec2(5., 14.), 2.))) * .35 * step(.36, length(p.xz));
    rough += .20 * k.x + .10 * smear + .035 * g; haze = vec3(.050, .045, .038) * (k.x * (.45 + .55 * k.y) + .5 * smear);
    // Years of polish: brown left in every corner.
    float low = smoothstep(.10, .02, p.y) * smoothstep(-.30, -.16, p.y) * smoothstep(.35, .05, abs(sin(atan(p.z, p.x) * 13.))), join = exp(-abs(p.y + .285) * 34.) + exp(-abs(p.y + .70) * 40.) + .7 * exp(-abs(p.y - .140) * 60.) + .6 * exp(-abs(p.y + .465) * 55.);
    dirt = max(dirt, clamp(.75 * low + join * (.35 + .7 * g), 0., .85)); dirt = max(dirt, .55 * smoothstep(.62, .80, g + .25 * fine));
    if (length(p.xz) < .425 && p.y > .1) dirt = max(dirt, .55);                               // nobody polishes the inside
    tint = mix(tint, vec3(.62, .30, .10), .35 * smoothstep(.4, .7, g));
  } else if (gId == 1) {
    float chip = smoothstep(.70, .78, .6 * vnoise(p * 17.) + .3 * g + .3 * smoothstep(.03, .0, min(abs(p.y + .772), abs(p.y + .995))));
    vec3 r = reflect(v, wn); float fr = .045 + .60 * pow(1. - max(dot(-v, wn), 0.), 5.); float ring_ = smoothstep(.5, .8, fbm(vec3(p.xy * vec2(3., 30.), 1.)));
    return Mat(mix(vec3(.0065, .0060, .0065), vec3(.070, .042, .022), chip), .42, 0., party(r, .10 + .10 * ring_) * fr * (1. - chip) + vec3(.0020, .0024, .0032));
  } else { rough = .16 + .10 * g; dirt = .25 + .4 * smoothstep(.4, .7, g); float row = abs(p.y + .885), tx = vnoise(vec3(an * 60., floor((p.y + .885) * 34.), 1.)); dirt = max(dirt, .85 * step(row, .040) * step(abs(an), .33) * step(.46, tx) * smoothstep(.34, .20, abs(fract((p.y + .885) * 34.) - .5))); }
  vec3 r = reflect(v, wn); float nv = max(dot(-v, wn), 0.), shut = 1.;
  for (int i = ZERO; i < 2; i++) { float t = .07 + .16 * float(i); shut = min(shut, clamp(map(p + (uRot * r) * t) / t * 1.6 + .10, 0., 1.)); }     // what the cup itself hides
  vec3 f = tint + (1. - tint) * pow(1. - nv, 5.) * .8; vec3 c = party(r, clamp(rough, .03, .6)) * f * mix(.35, 1., shut);
  c = mix(c, c * vec3(.16, .11, .07) + vec3(.0045, .0026, .0012), dirt) + haze * (.25 + 2.2 * soft(atan(wn.x, wn.z) + uSlide, -.7, .8, .6) + 5. * uFlash + vec3(.05, .15, 1.) * 1.6 * uSweep.y);
  return Mat(tint * .012, .5, 0., c);
}`);
